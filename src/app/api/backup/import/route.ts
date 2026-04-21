import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const maxDuration = 300;

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const form = await req.formData();
  const file = form.get("file") as File | null;
  const wipe = form.get("wipe") === "true";
  if (!file) return NextResponse.json({ error: "file required" }, { status: 400 });
  const txt = await file.text();
  const data = JSON.parse(txt);
  if (!data.version) return NextResponse.json({ error: "invalid backup" }, { status: 400 });

  if (wipe) {
    await prisma.$transaction([
      prisma.sendLog.deleteMany(), prisma.campaignRecipient.deleteMany(), prisma.campaign.deleteMany(),
      prisma.messageAttachment.deleteMany(), prisma.message.deleteMany(), prisma.attachment.deleteMany(),
      prisma.contactSource.deleteMany(), prisma.contact.deleteMany(),
      prisma.hourCounter.deleteMany(), prisma.emailAccount.deleteMany(),
      prisma.auditLog.deleteMany(), prisma.setting.deleteMany(),
    ]);
  }

  async function bulk<T>(rows: T[] | undefined, model: any) {
    if (!rows || !rows.length) return;
    await model.createMany({ data: rows, skipDuplicates: true });
  }

  await bulk(data.accounts, prisma.emailAccount);
  await bulk(data.contacts, prisma.contact);
  await bulk(data.sources, prisma.contactSource);
  await bulk(data.attachments, prisma.attachment);
  await bulk(data.messages, prisma.message);
  await bulk(data.messageAttachments, prisma.messageAttachment);
  await bulk(data.campaigns, prisma.campaign);
  await bulk(data.recipients, prisma.campaignRecipient);
  await bulk(data.sendLogs, prisma.sendLog);
  await bulk(data.settings, prisma.setting);

  await audit({ userId: s.userId, action: "backup_import", details: { wipe } });
  return NextResponse.json({ ok: true });
}
