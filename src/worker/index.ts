import "dotenv/config";
import http from "node:http";
import { Server as SocketServer } from "socket.io";
import { prisma } from "../lib/db";
import { ImapWatcher, setIoInstance as setImapIo } from "./imap-watcher";
import { CampaignRunner, setIoInstance as setCampIo } from "./campaign-runner";

const WORKER_PORT = Number(process.env.WORKER_PORT || 4001);
const SOCKET_PORT = Number(process.env.SOCKET_PORT || 4002);

const watchers = new Map<number, ImapWatcher>();
const campaignRunner = new CampaignRunner();

async function startForAccount(accountId: number) {
  if (watchers.has(accountId)) return;
  const acc = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  if (!acc || acc.status === "PAUSED") return;
  const w = new ImapWatcher(acc);
  watchers.set(accountId, w);
  w.start().catch((e) => console.error(`[watcher ${acc.email}] failed:`, e.message));
}

async function stopForAccount(accountId: number) {
  const w = watchers.get(accountId);
  if (w) {
    await w.stop().catch(() => {});
    watchers.delete(accountId);
  }
}

async function restartForAccount(accountId: number) {
  await stopForAccount(accountId);
  await startForAccount(accountId);
}

async function bootstrapAllAccounts() {
  const accounts = await prisma.emailAccount.findMany({ where: { status: { in: ["ACTIVE", "WARMING_UP"] } } });
  console.log(`[worker] bootstrapping ${accounts.length} account(s)`);
  for (const a of accounts) startForAccount(a.id);
}

const httpServer = http.createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.method === "POST" && req.url === "/event") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const msg = JSON.parse(body);
        switch (msg.type) {
          case "account:added":
            await startForAccount(msg.accountId);
            break;
          case "account:updated":
            await restartForAccount(msg.accountId);
            break;
          case "account:removed":
            await stopForAccount(msg.accountId);
            break;
          case "campaign:start":
            campaignRunner.enqueue(msg.campaignId);
            break;
          case "campaign:pause":
            campaignRunner.pause(msg.campaignId);
            break;
          case "campaign:resume":
            campaignRunner.enqueue(msg.campaignId);
            break;
          case "campaign:cancel":
            campaignRunner.cancel(msg.campaignId);
            break;
          case "account:sync-now":
            await watchers.get(msg.accountId)?.triggerSync().catch(() => {});
            break;
        }
        res.end(JSON.stringify({ ok: true }));
      } catch (e: any) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }
  if (req.url === "/health") {
    res.end(JSON.stringify({ ok: true, watchers: watchers.size }));
    return;
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "not found" }));
});

httpServer.listen(WORKER_PORT, () => console.log(`[worker] http on :${WORKER_PORT}`));

const ioServer = http.createServer();
const io = new SocketServer(ioServer, { cors: { origin: "*" } });
io.on("connection", (s) => {
  console.log(`[socket] client connected ${s.id}`);
  s.emit("hello", { time: new Date().toISOString() });
});
ioServer.listen(SOCKET_PORT, () => console.log(`[socket] on :${SOCKET_PORT}`));

setImapIo(io);
setCampIo(io);
campaignRunner.start();

bootstrapAllAccounts();

process.on("SIGINT", async () => {
  console.log("[worker] shutting down...");
  for (const w of watchers.values()) await w.stop().catch(() => {});
  campaignRunner.shutdown();
  process.exit(0);
});
