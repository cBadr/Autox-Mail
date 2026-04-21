import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const [users, accounts, contacts, sources, messages, attachments, messageAttachments, campaigns, recipients, sendLogs, audit, settings] = await Promise.all([
    prisma.user.findMany(),
    prisma.emailAccount.findMany(),
    prisma.contact.findMany(),
    prisma.contactSource.findMany(),
    prisma.message.findMany(),
    prisma.attachment.findMany(),
    prisma.messageAttachment.findMany(),
    prisma.campaign.findMany(),
    prisma.campaignRecipient.findMany(),
    prisma.sendLog.findMany(),
    prisma.auditLog.findMany(),
    prisma.setting.findMany(),
  ]);
  const dump = {
    version: 1, exportedAt: new Date().toISOString(),
    users, accounts, contacts, sources, messages, attachments, messageAttachments,
    campaigns, recipients, sendLogs, audit, settings,
  };
  return new NextResponse(JSON.stringify(dump, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="autox-backup-${Date.now()}.json"` },
  });
}
