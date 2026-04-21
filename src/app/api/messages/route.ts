import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { scoreSpam } from "@/lib/dynamic-message";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const items = await prisma.message.findMany({
    orderBy: { updatedAt: "desc" },
    include: { attachments: { include: { attachment: true } } },
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json();
  const { name, subject, html, text, spintax, htmlNoise, subjectVariants, variables, attachmentIds } = body;
  if (!name || !subject || !html) return NextResponse.json({ error: "name, subject, html required" }, { status: 400 });
  const sr = scoreSpam(subject, html, text);
  const created = await prisma.message.create({
    data: {
      name, subject, html, text, spintax: spintax ?? true, htmlNoise: htmlNoise ?? true,
      subjectVariants: subjectVariants ?? undefined,
      variables: variables ?? undefined,
      spamScore: sr.score,
      spamReport: sr.reasons as any,
      attachments: attachmentIds && Array.isArray(attachmentIds) ? {
        create: attachmentIds.map((id: number) => ({ attachmentId: Number(id) })),
      } : undefined,
    },
  });
  await audit({ userId: s.userId, action: "message_create", entity: "Message", entityId: created.id });
  return NextResponse.json({ message: created });
}
