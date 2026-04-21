import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { detectProvider } from "@/lib/providers";
import { verifyImap } from "@/lib/imap";
import { verifySmtp } from "@/lib/smtp";
import { runHealthCheck } from "@/lib/email-health";
import { notifyWorker } from "@/lib/worker-client";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const accounts = await prisma.emailAccount.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, label: true, email: true, imapHost: true, imapPort: true, imapSecure: true,
      smtpHost: true, smtpPort: true, smtpSecure: true, hourlyCap: true, dailyCap: true,
      warmupEnabled: true, status: true, lastError: true, lastCheckedAt: true, healthScore: true,
      healthDetails: true, createdAt: true,
    },
  });
  return NextResponse.json({ accounts });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json();
  const { email, password, label, hourlyCap, dailyCap, warmupEnabled } = body;
  if (!email || !password) return NextResponse.json({ error: "email and password required" }, { status: 400 });

  const preset = detectProvider(email);
  const cfg = {
    imapHost: body.imapHost || preset?.imapHost,
    imapPort: body.imapPort || preset?.imapPort || 993,
    imapSecure: body.imapSecure ?? preset?.imapSecure ?? true,
    smtpHost: body.smtpHost || preset?.smtpHost,
    smtpPort: body.smtpPort || preset?.smtpPort || 465,
    smtpSecure: body.smtpSecure ?? preset?.smtpSecure ?? true,
  };
  if (!cfg.imapHost || !cfg.smtpHost) return NextResponse.json({ error: "Provider not detected, specify IMAP/SMTP hosts" }, { status: 400 });

  const [imapOk, smtpOk] = await Promise.all([
    verifyImap({ email, password, ...cfg }),
    verifySmtp({ email, password, ...cfg }),
  ]);
  if (!imapOk.ok || !smtpOk.ok) {
    return NextResponse.json({ error: `Verify failed: IMAP=${imapOk.ok ? "ok" : imapOk.error}; SMTP=${smtpOk.ok ? "ok" : smtpOk.error}` }, { status: 400 });
  }

  const health = await runHealthCheck(email).catch(() => null);

  const created = await prisma.emailAccount.create({
    data: {
      email, password, label: label || null, ...cfg,
      hourlyCap: hourlyCap ?? 30,
      dailyCap: dailyCap ?? 300,
      warmupEnabled: !!warmupEnabled,
      status: "ACTIVE",
      lastCheckedAt: new Date(),
      healthScore: health?.score ?? 100,
      healthDetails: health?.details as any,
    },
  });
  await audit({ userId: s.userId, action: "account_create", entity: "EmailAccount", entityId: created.id, details: { email } });
  notifyWorker({ type: "account:added", accountId: created.id }).catch(() => {});
  return NextResponse.json({ account: created });
}
