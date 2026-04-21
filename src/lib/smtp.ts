import nodemailer from "nodemailer";
import type { EmailAccount } from "@prisma/client";

export function makeTransport(acc: Pick<EmailAccount, "smtpHost" | "smtpPort" | "smtpSecure" | "email" | "password">) {
  return nodemailer.createTransport({
    host: acc.smtpHost,
    port: acc.smtpPort,
    secure: acc.smtpSecure,
    auth: { user: acc.email, pass: acc.password },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

export async function verifySmtp(acc: Parameters<typeof makeTransport>[0]) {
  const t = makeTransport(acc);
  try {
    await t.verify();
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message };
  } finally {
    t.close();
  }
}
