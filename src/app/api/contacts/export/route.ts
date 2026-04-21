import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import ExcelJS from "exceljs";

function escapeCsv(v: any) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const ALL_COLUMNS = [
  "name", "email", "domain", "lastContact", "firstSeen",
  "totalCount", "hasReplied", "hasBounced", "sourceAccount", "tags",
];

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json();
  const format: "csv" | "txt" | "xlsx" = body.format || "csv";
  const columns: string[] = Array.isArray(body.columns) && body.columns.length ? body.columns : ["name", "email", "lastContact", "sourceAccount"];
  const filters = body.filters || {};

  const where: any = {};
  if (filters.q) where.OR = [{ email: { contains: filters.q } }, { name: { contains: filters.q } }];
  if (filters.domain) where.domain = filters.domain;
  if (filters.minCount) where.totalCount = { gte: Number(filters.minCount) };
  if (filters.hasReplied === "true") where.hasReplied = true;
  if (filters.dateFrom || filters.dateTo) {
    where.lastContact = {};
    if (filters.dateFrom) where.lastContact.gte = new Date(filters.dateFrom);
    if (filters.dateTo) where.lastContact.lte = new Date(filters.dateTo);
  }
  if (filters.accountId) {
    where.sources = { some: { accountId: Number(filters.accountId), ...(filters.direction ? { direction: filters.direction } : {}) } };
  } else if (filters.direction) {
    where.sources = { some: { direction: filters.direction } };
  }

  const items = await prisma.contact.findMany({
    where,
    orderBy: { lastContact: "desc" },
    include: { sources: { include: { account: { select: { email: true, label: true } } } } },
    take: 100000,
  });

  const rows = items.map((c) => ({
    name: c.name || "",
    email: c.email,
    domain: c.domain || "",
    lastContact: c.lastContact ? c.lastContact.toISOString().replace("T", " ").slice(0, 19) : "",
    firstSeen: c.firstSeen ? c.firstSeen.toISOString().replace("T", " ").slice(0, 19) : "",
    totalCount: c.totalCount,
    hasReplied: c.hasReplied ? "yes" : "no",
    hasBounced: c.hasBounced ? "yes" : "no",
    sourceAccount: [...new Set(c.sources.map((s) => s.account?.email).filter(Boolean))].join("; "),
    tags: c.tags || "",
  }));

  const safeColumns = columns.filter((c) => ALL_COLUMNS.includes(c));
  const cols = safeColumns.length ? safeColumns : ["email"];

  const stamp = new Date().toISOString().slice(0, 10);
  const encodedCount = rows.length;

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Contacts");
    ws.addRow(cols);
    for (const r of rows) ws.addRow(cols.map((k) => (r as any)[k] ?? ""));
    ws.getRow(1).font = { bold: true };
    ws.columns.forEach((col) => { col.width = 22; });
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="contacts-${stamp}-${encodedCount}.xlsx"`,
      },
    });
  }

  if (format === "txt") {
    const payload = rows.map((r) => r.email).join("\r\n");
    return new NextResponse(payload, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": `attachment; filename="contacts-${stamp}-${encodedCount}.txt"`,
      },
    });
  }

  const header = cols.join(",");
  const csv = [header, ...rows.map((r) => cols.map((k) => escapeCsv((r as any)[k])).join(","))].join("\r\n");
  const bom = "﻿";
  return new NextResponse(bom + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="contacts-${stamp}-${encodedCount}.csv"`,
    },
  });
}
