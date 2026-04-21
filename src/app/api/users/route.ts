import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";

async function admin() {
  const s = await getSession();
  if (!s) return { err: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
  if (s.role !== "ADMIN") return { err: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }) };
  return { s };
}

export async function GET() {
  const a = await admin(); if (a.err) return a.err;
  const users = await prisma.user.findMany({ select: { id: true, username: true, role: true, active: true, createdAt: true } });
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const a = await admin(); if (a.err) return a.err;
  const { username, password, role } = await req.json();
  if (!username || !password) return NextResponse.json({ error: "username, password required" }, { status: 400 });
  const hash = await hashPassword(password);
  const u = await prisma.user.create({ data: { username, passwordHash: hash, role: role || "OPERATOR" } });
  await audit({ userId: a.s!.userId, action: "user_create", entity: "User", entityId: u.id });
  return NextResponse.json({ user: { id: u.id, username: u.username, role: u.role } });
}
