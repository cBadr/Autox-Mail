import { ImapFlow } from "imapflow";
import type { EmailAccount } from "@prisma/client";
import type { Server } from "socket.io";
import { prisma } from "../lib/db";
import { makeImapClient } from "../lib/imap";
import { sleep } from "../lib/utils";

let io: Server | null = null;
export function setIoInstance(s: Server) { io = s; }

function parseSkipFolders(raw: string): string[] {
  try { return JSON.parse(raw); } catch { return ["Spam", "Junk", "Trash"]; }
}

function normalizeEmail(e?: string | null) {
  return (e || "").trim().toLowerCase();
}

/**
 * Scheduled IMAP syncer: lighter than IDLE — opens a connection on demand,
 * does an incremental scan (SEARCH SINCE lastSyncedAt), writes new contacts,
 * then closes. Runs on an interval (default 6h, configurable via Setting.syncIntervalHours).
 */
export class ImapWatcher {
  account: EmailAccount;
  stopped = false;
  timer: NodeJS.Timeout | null = null;
  running = false;

  constructor(acc: EmailAccount) {
    this.account = acc;
  }

  async start() {
    // first sync shortly after boot so UI shows progress
    setTimeout(() => this.triggerSync().catch(() => {}), 5000);
    this.scheduleNext();
  }

  async scheduleNext() {
    if (this.stopped) return;
    const hours = await this.getIntervalHours();
    const ms = Math.max(5, hours) * 60 * 60 * 1000;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.triggerSync().finally(() => this.scheduleNext());
    }, ms);
  }

  async getIntervalHours() {
    const s = await prisma.setting.findUnique({ where: { key: "syncIntervalHours" } }).catch(() => null);
    const v = s?.value ? Number(s.value) : 6;
    return isNaN(v) || v <= 0 ? 6 : v;
  }

  async triggerSync() {
    if (this.running || this.stopped) return;
    this.running = true;
    const acc = await prisma.emailAccount.findUnique({ where: { id: this.account.id } });
    if (!acc || acc.status === "PAUSED") { this.running = false; return; }
    this.account = acc;

    const c = makeImapClient(acc);
    try {
      await c.connect();
      io?.emit("account:sync-start", { accountId: acc.id, email: acc.email });
      await prisma.emailAccount.update({
        where: { id: acc.id },
        data: { status: "ACTIVE", lastError: null, lastCheckedAt: new Date() },
      }).catch(() => {});

      const skip = parseSkipFolders(acc.skipFolders);
      const list = await c.list();
      const folders = list.filter((f) => {
        const name = f.name.toLowerCase();
        return !skip.some((s) => name.includes(s.toLowerCase()));
      });

      const since = acc.lastSyncedAt ?? new Date(Date.now() - 365 * 24 * 3600 * 1000);
      let newContacts = 0;

      for (const f of folders) {
        if (this.stopped) break;
        try {
          const added = await this.syncFolder(c, f.path, since);
          newContacts += added;
        } catch (e: any) {
          console.error(`[sync ${acc.email} ${f.path}]`, e.message);
        }
      }

      const total = await prisma.contactSource.count({ where: { accountId: acc.id } });
      await prisma.emailAccount.update({
        where: { id: acc.id },
        data: { lastSyncedAt: new Date(), totalContacts: total },
      });
      io?.emit("account:sync-done", { accountId: acc.id, email: acc.email, newContacts, total });

      await c.logout();
    } catch (e: any) {
      console.error(`[sync ${acc.email}] error:`, e.message);
      await prisma.emailAccount.update({
        where: { id: acc.id },
        data: { status: "ERROR", lastError: e.message, lastCheckedAt: new Date() },
      }).catch(() => {});
      io?.emit("account:status", { accountId: acc.id, status: "ERROR", error: e.message });
      try { await c.close(); } catch {}
    } finally {
      this.running = false;
    }
  }

  async syncFolder(c: ImapFlow, path: string, since: Date): Promise<number> {
    const lock = await c.getMailboxLock(path);
    let added = 0;
    try {
      const status = await c.status(path, { messages: true });
      if (!status.messages) return 0;

      let seqRange: string | null = null;
      try {
        const uids = await c.search({ since }, { uid: true });
        if (uids && uids.length) seqRange = uids.join(",");
      } catch {
        const total = status.messages || 0;
        const start = Math.max(1, total - 1000);
        seqRange = `${start}:${total}`;
      }
      if (!seqRange) return 0;

      for await (const msg of c.fetch(seqRange, { envelope: true, uid: true }, { uid: true })) {
        if (this.stopped) break;
        const created = await this.saveFromEnvelope(msg, path);
        added += created;
      }
    } finally {
      lock.release();
    }
    return added;
  }

  async saveFromEnvelope(msg: any, folder: string): Promise<number> {
    const env = msg.envelope;
    if (!env) return 0;
    const from = (env.from || []).map((a: any) => ({ email: normalizeEmail(a.address), name: a.name }));
    const to = (env.to || []).map((a: any) => ({ email: normalizeEmail(a.address), name: a.name }));
    const cc = (env.cc || []).map((a: any) => ({ email: normalizeEmail(a.address), name: a.name }));
    const when = env.date ? new Date(env.date) : new Date();
    let newCount = 0;
    for (const a of [...from, ...to, ...cc]) {
      if (!a.email) continue;
      const direction = to.some((x: any) => x.email === a.email) ? "OUT" : "IN";
      const isNew = await this.upsertContact(a.email, a.name, folder, direction, when);
      if (isNew) newCount++;
    }
    return newCount;
  }

  async upsertContact(email: string, name: string | undefined, folder: string, direction: "IN" | "OUT", when = new Date()): Promise<boolean> {
    if (!email || !email.includes("@")) return false;
    if (email === this.account.email.toLowerCase()) return false;
    const domain = email.split("@")[1] || null;
    try {
      const existing = await prisma.contact.findUnique({ where: { email }, select: { id: true } });
      const contact = await prisma.contact.upsert({
        where: { email },
        update: {
          name: name || undefined,
          lastContact: when,
          totalCount: { increment: 1 },
          domain,
        },
        create: { email, name, domain, lastContact: when, totalCount: 1 },
      });
      await prisma.contactSource.upsert({
        where: {
          contactId_accountId_folder_direction: {
            contactId: contact.id, accountId: this.account.id, folder, direction,
          },
        } as any,
        update: { count: { increment: 1 }, lastSeen: when },
        create: { contactId: contact.id, accountId: this.account.id, folder, direction, count: 1, lastSeen: when },
      });
      return !existing;
    } catch {
      return false;
    }
  }

  async stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
