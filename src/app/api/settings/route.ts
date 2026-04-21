import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const items = await prisma.setting.findMany();
  const obj: Record<string, string> = {};
  for (const i of items) obj[i.key] = i.value;
  return NextResponse.json({ settings: obj });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const body = await req.json();
  for (const [k, v] of Object.entries(body)) {
    await prisma.setting.upsert({ where: { key: k }, create: { key: k, value: String(v ?? "") }, update: { value: String(v ?? "") } });
  }
  return NextResponse.json({ ok: true });
}
