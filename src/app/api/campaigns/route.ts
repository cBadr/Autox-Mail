import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const items = await prisma.campaign.findMany({
    orderBy: { createdAt: "desc" },
    include: { message: { select: { name: true, subject: true } } },
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json();
  const {
    name, messageId, strategy, singleAccountId, accountIds,
    delayMinMs, delayMaxMs, batchEnabled, batchSize, batchIntervalMs, abEnabled,
    recipients, // { source: "all_contacts" | "account" | "external" | "ids"; accountId?; contactIds?; list?: [{email,name}] }
  } = body;
  if (!name || !messageId || !recipients) return NextResponse.json({ error: "missing fields" }, { status: 400 });

  const campaign = await prisma.campaign.create({
    data: {
      name, messageId: Number(messageId),
      strategy: strategy || "ROUND_ROBIN",
      singleAccountId: singleAccountId ? Number(singleAccountId) : null,
      accountIds: Array.isArray(accountIds) ? accountIds : undefined,
      delayMinMs: delayMinMs ?? 3000,
      delayMaxMs: delayMaxMs ?? 12000,
      batchEnabled: !!batchEnabled,
      batchSize: batchSize ?? 50,
      batchIntervalMs: batchIntervalMs ?? 3600000,
      abEnabled: !!abEnabled,
      status: "DRAFT",
    },
  });

  // build recipients
  let contacts: Array<{ email: string; name?: string | null; contactId?: number | null }> = [];
  if (recipients.source === "all_contacts") {
    const all = await prisma.contact.findMany({ select: { id: true, email: true, name: true }, take: 500000 });
    contacts = all.map((c) => ({ email: c.email, name: c.name, contactId: c.id }));
  } else if (recipients.source === "account") {
    const all = await prisma.contact.findMany({
      where: { sources: { some: { accountId: Number(recipients.accountId) } } },
      select: { id: true, email: true, name: true }, take: 500000,
    });
    contacts = all.map((c) => ({ email: c.email, name: c.name, contactId: c.id }));
  } else if (recipients.source === "ids") {
    const all = await prisma.contact.findMany({
      where: { id: { in: (recipients.contactIds || []).map(Number) } },
      select: { id: true, email: true, name: true },
    });
    contacts = all.map((c) => ({ email: c.email, name: c.name, contactId: c.id }));
  } else if (recipients.source === "external") {
    contacts = (recipients.list || []).filter((r: any) => r.email).map((r: any) => ({ email: String(r.email).toLowerCase(), name: r.name || null }));
  }

  if (contacts.length) {
    const CHUNK = 1000;
    for (let i = 0; i < contacts.length; i += CHUNK) {
      const chunk = contacts.slice(i, i + CHUNK);
      await prisma.campaignRecipient.createMany({
        data: chunk.map((c) => ({ campaignId: campaign.id, email: c.email, name: c.name || null, contactId: c.contactId ?? null })),
        skipDuplicates: true,
      });
    }
    await prisma.campaign.update({ where: { id: campaign.id }, data: { totalRecipients: contacts.length } });
  }
  await audit({ userId: s.userId, action: "campaign_create", entity: "Campaign", entityId: campaign.id, details: { total: contacts.length } });
  return NextResponse.json({ campaign });
}
