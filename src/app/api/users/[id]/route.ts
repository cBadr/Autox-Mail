import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { id } = params;
  const body = await req.json();
  const data: any = { role: body.role, active: body.active };
  if (body.password) data.passwordHash = await hashPassword(body.password);
  const u = await prisma.user.update({ where: { id: Number(id) }, data });
  await audit({ userId: s.userId, action: "user_update", entity: "User", entityId: id });
  return NextResponse.json({ user: { id: u.id, username: u.username, role: u.role, active: u.active } });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { id } = params;
  if (Number(id) === s.userId) return NextResponse.json({ error: "cannot delete self" }, { status: 400 });
  await prisma.user.delete({ where: { id: Number(id) } });
  await audit({ userId: s.userId, action: "user_delete", entity: "User", entityId: id });
  return NextResponse.json({ ok: true });
}
