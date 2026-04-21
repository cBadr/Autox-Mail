import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { scoreSpam } from "@/lib/dynamic-message";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  const msg = await prisma.message.findUnique({
    where: { id: Number(id) },
    include: { attachments: { include: { attachment: true } } },
  });
  return NextResponse.json({ message: msg });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  const body = await req.json();
  const sr = body.subject && body.html ? scoreSpam(body.subject, body.html, body.text) : null;
  const data: any = {
    name: body.name, subject: body.subject, html: body.html, text: body.text,
    spintax: body.spintax, htmlNoise: body.htmlNoise,
    subjectVariants: body.subjectVariants, variables: body.variables,
  };
  if (sr) { data.spamScore = sr.score; data.spamReport = sr.reasons; }
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.message.update({ where: { id: Number(id) }, data });
    if (Array.isArray(body.attachmentIds)) {
      await tx.messageAttachment.deleteMany({ where: { messageId: Number(id) } });
      if (body.attachmentIds.length) {
        await tx.messageAttachment.createMany({
          data: body.attachmentIds.map((aid: number) => ({ messageId: Number(id), attachmentId: Number(aid) })),
        });
      }
    }
    return u;
  });
  await audit({ userId: s.userId, action: "message_update", entity: "Message", entityId: id });
  return NextResponse.json({ message: updated });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  await prisma.message.delete({ where: { id: Number(id) } });
  await audit({ userId: s.userId, action: "message_delete", entity: "Message", entityId: id });
  return NextResponse.json({ ok: true });
}
