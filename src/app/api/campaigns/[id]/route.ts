import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyWorker } from "@/lib/worker-client";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  const c = await prisma.campaign.findUnique({
    where: { id: Number(id) },
    include: { message: { select: { name: true, subject: true } }, _count: { select: { recipients: true } } },
  });
  const stats = await prisma.campaignRecipient.groupBy({
    by: ["status"], where: { campaignId: Number(id) }, _count: true,
  });
  return NextResponse.json({ campaign: c, stats });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  const { action } = await req.json();
  const campaignId = Number(id);
  if (action === "start") {
    await prisma.campaign.update({ where: { id: campaignId }, data: { status: "QUEUED" } });
    await notifyWorker({ type: "campaign:start", campaignId });
  } else if (action === "pause") {
    await notifyWorker({ type: "campaign:pause", campaignId });
  } else if (action === "resume") {
    await prisma.campaign.update({ where: { id: campaignId }, data: { status: "QUEUED" } });
    await notifyWorker({ type: "campaign:resume", campaignId });
  } else if (action === "cancel") {
    await notifyWorker({ type: "campaign:cancel", campaignId });
  }
  await audit({ userId: s.userId, action: `campaign_${action}`, entity: "Campaign", entityId: id });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  await prisma.campaign.delete({ where: { id: Number(id) } });
  return NextResponse.json({ ok: true });
}
