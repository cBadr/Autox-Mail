import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

export const runtime = "nodejs";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./storage/uploads";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const items = await prisma.attachment.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "file required" }, { status: 400 });
  const MAX = 100 * 1024 * 1024;
  if (file.size > MAX) return NextResponse.json({ error: "File exceeds 100MB" }, { status: 400 });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const stored = `${crypto.randomBytes(8).toString("hex")}_${safeName}`;
  const full = path.join(UPLOAD_DIR, stored);
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(full, buf);
  const att = await prisma.attachment.create({
    data: { filename: file.name, mimeType: file.type || "application/octet-stream", size: file.size, path: full },
  });
  return NextResponse.json({ attachment: att });
}

export async function DELETE(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await req.json();
  const att = await prisma.attachment.findUnique({ where: { id: Number(id) } });
  if (att) {
    try { fs.unlinkSync(att.path); } catch {}
    await prisma.attachment.delete({ where: { id: Number(id) } });
  }
  return NextResponse.json({ ok: true });
}
