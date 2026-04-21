import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyWorker } from "@/lib/worker-client";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  const body = await req.json();
  const updated = await prisma.emailAccount.update({
    where: { id: Number(id) },
    data: {
      label: body.label,
      hourlyCap: body.hourlyCap,
      dailyCap: body.dailyCap,
      warmupEnabled: body.warmupEnabled,
      status: body.status,
      skipFolders: body.skipFolders ? JSON.stringify(body.skipFolders) : undefined,
    },
  });
  await audit({ userId: s.userId, action: "account_update", entity: "EmailAccount", entityId: id, details: body });
  notifyWorker({ type: "account:updated", accountId: Number(id) }).catch(() => {});
  return NextResponse.json({ account: updated });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = params;
  await prisma.emailAccount.delete({ where: { id: Number(id) } });
  await audit({ userId: s.userId, action: "account_delete", entity: "EmailAccount", entityId: id });
  notifyWorker({ type: "account:removed", accountId: Number(id) }).catch(() => {});
  return NextResponse.json({ ok: true });
}
