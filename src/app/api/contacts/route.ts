import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const domain = url.searchParams.get("domain")?.trim();
  const accountId = url.searchParams.get("accountId");
  const direction = url.searchParams.get("direction"); // IN / OUT
  const dateFrom = url.searchParams.get("dateFrom");
  const dateTo = url.searchParams.get("dateTo");
  const hasReplied = url.searchParams.get("hasReplied");
  const minCount = url.searchParams.get("minCount");
  const page = Math.max(1, Number(url.searchParams.get("page") || "1"));
  const pageSize = Math.min(500, Math.max(10, Number(url.searchParams.get("pageSize") || "50")));

  const where: any = {};
  if (q) where.OR = [{ email: { contains: q } }, { name: { contains: q } }];
  if (domain) where.domain = domain;
  if (hasReplied === "true") where.hasReplied = true;
  if (minCount) where.totalCount = { gte: Number(minCount) };
  if (dateFrom || dateTo) {
    where.lastContact = {};
    if (dateFrom) where.lastContact.gte = new Date(dateFrom);
    if (dateTo) where.lastContact.lte = new Date(dateTo);
  }
  if (accountId) {
    where.sources = { some: { accountId: Number(accountId), ...(direction ? { direction } : {}) } };
  } else if (direction) {
    where.sources = { some: { direction } };
  }

  const [total, items] = await Promise.all([
    prisma.contact.count({ where }),
    prisma.contact.findMany({
      where,
      orderBy: { lastContact: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { sources: { include: { account: { select: { email: true, label: true } } } } },
    }),
  ]);

  return NextResponse.json({ total, page, pageSize, items });
}

export async function DELETE(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { ids } = await req.json();
  if (!Array.isArray(ids) || !ids.length) return NextResponse.json({ error: "ids required" }, { status: 400 });
  await prisma.contact.deleteMany({ where: { id: { in: ids.map(Number) } } });
  return NextResponse.json({ ok: true });
}
