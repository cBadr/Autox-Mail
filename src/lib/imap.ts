import { ImapFlow } from "imapflow";
import type { EmailAccount } from "@prisma/client";

export function makeImapClient(acc: Pick<EmailAccount, "imapHost" | "imapPort" | "imapSecure" | "email" | "password">) {
  return new ImapFlow({
    host: acc.imapHost,
    port: acc.imapPort,
    secure: acc.imapSecure,
    auth: { user: acc.email, pass: acc.password },
    logger: false,
    tls: { rejectUnauthorized: false },
    emitLogs: false,
  });
}

export async function verifyImap(acc: Parameters<typeof makeImapClient>[0]) {
  const c = makeImapClient(acc);
  try {
    await c.connect();
    await c.logout();
    return { ok: true };
  } catch (e: any) {
    try { await c.close(); } catch {}
    return { ok: false, error: e.message };
  }
}
