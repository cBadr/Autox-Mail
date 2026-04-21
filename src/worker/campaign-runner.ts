import type { Server } from "socket.io";
import { prisma } from "../lib/db";
import { makeTransport } from "../lib/smtp";
import { canSend, incrementCounter } from "../lib/rate-limit";
import { randomBetween, sleep } from "../lib/utils";
import { renderMessage } from "../lib/dynamic-message";
import { audit } from "../lib/audit";
import path from "node:path";
import fs from "node:fs";

let io: Server | null = null;
export function setIoInstance(s: Server) { io = s; }

type RunState = { running: boolean; cancel: boolean; paused: boolean };

export class CampaignRunner {
  queue: number[] = [];
  state = new Map<number, RunState>();
  shutdownFlag = false;

  enqueue(campaignId: number) {
    if (!this.queue.includes(campaignId)) this.queue.push(campaignId);
    const st = this.state.get(campaignId);
    if (st) st.paused = false;
  }

  pause(campaignId: number) {
    const st = this.state.get(campaignId);
    if (st) st.paused = true;
  }

  cancel(campaignId: number) {
    const st = this.state.get(campaignId);
    if (st) st.cancel = true;
  }

  shutdown() { this.shutdownFlag = true; }

  async start() {
    setInterval(async () => {
      if (this.shutdownFlag) return;
      const next = this.queue.shift();
      if (next) this.run(next).catch((e) => console.error(`[campaign ${next}] error:`, e));
    }, 2000);

    // recover interrupted campaigns on boot
    const running = await prisma.campaign.findMany({ where: { status: { in: ["RUNNING", "QUEUED"] } } });
    for (const c of running) this.enqueue(c.id);
  }

  async run(campaignId: number) {
    if (this.state.get(campaignId)?.running) return;
    const state: RunState = { running: true, cancel: false, paused: false };
    this.state.set(campaignId, state);

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { message: { include: { attachments: { include: { attachment: true } } } } },
    });
    if (!campaign) return;

    await prisma.campaign.update({ where: { id: campaignId }, data: { status: "RUNNING", startedAt: campaign.startedAt ?? new Date() } });
    io?.emit("campaign:status", { campaignId, status: "RUNNING" });

    const accounts = await this.selectAccounts(campaign);
    if (accounts.length === 0) {
      await prisma.campaign.update({ where: { id: campaignId }, data: { status: "FAILED" } });
      io?.emit("campaign:status", { campaignId, status: "FAILED", reason: "No usable accounts" });
      state.running = false;
      return;
    }

    let rrIndex = 0;
    const sentInBatch = { n: 0 };

    while (!state.cancel && !this.shutdownFlag) {
      if (state.paused) {
        await prisma.campaign.update({ where: { id: campaignId }, data: { status: "PAUSED" } });
        io?.emit("campaign:status", { campaignId, status: "PAUSED" });
        state.running = false;
        return;
      }

      const recipient = await prisma.campaignRecipient.findFirst({
        where: { campaignId, status: "PENDING" },
        orderBy: { id: "asc" },
      });
      if (!recipient) break;

      await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: "SENDING" } });

      let chosen: typeof accounts[number] | null = null;
      for (let i = 0; i < accounts.length; i++) {
        const idx = campaign.strategy === "RANDOM" ? Math.floor(Math.random() * accounts.length) : (rrIndex + i) % accounts.length;
        const acc = accounts[idx];
        const cap = await canSend(acc.id, acc);
        if (cap.ok) { chosen = acc; rrIndex = idx + 1; break; }
      }

      if (!chosen) {
        await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: "PENDING" } });
        io?.emit("campaign:wait", { campaignId, reason: "rate limit" });
        await sleep(60000);
        continue;
      }

      try {
        const rendered = renderMessage(campaign.message, {
          email: recipient.email,
          name: recipient.name || undefined,
        });
        const transport = makeTransport(chosen);
        const attachments = (campaign.message.attachments || []).map((ma) => {
          const p = ma.attachment.path;
          if (!fs.existsSync(p)) return null;
          return { filename: ma.attachment.filename, path: p, contentType: ma.attachment.mimeType };
        }).filter(Boolean) as any[];

        const info = await transport.sendMail({
          from: { name: chosen.label || chosen.email, address: chosen.email },
          to: recipient.name ? { name: recipient.name, address: recipient.email } : recipient.email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          attachments,
          headers: rendered.headers,
          messageId: rendered.messageId,
        });
        transport.close();

        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: { status: "SENT", sentAt: new Date(), accountId: chosen.id, messageId: info.messageId },
        });
        await prisma.sendLog.create({
          data: { accountId: chosen.id, toEmail: recipient.email, subject: rendered.subject, success: true, messageId: info.messageId, campaignId },
        });
        await incrementCounter(chosen.id);
        await prisma.campaign.update({ where: { id: campaignId }, data: { sentCount: { increment: 1 } } });
        io?.emit("campaign:send", { campaignId, to: recipient.email, account: chosen.email, success: true });
      } catch (e: any) {
        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: { status: "FAILED", error: e.message, accountId: chosen.id },
        });
        await prisma.sendLog.create({
          data: { accountId: chosen.id, toEmail: recipient.email, subject: "(failed)", success: false, error: e.message, campaignId },
        });
        await prisma.campaign.update({ where: { id: campaignId }, data: { failedCount: { increment: 1 } } });
        io?.emit("campaign:send", { campaignId, to: recipient.email, account: chosen.email, success: false, error: e.message });
      }

      sentInBatch.n++;
      if (campaign.batchEnabled && sentInBatch.n >= campaign.batchSize) {
        io?.emit("campaign:batch", { campaignId, pauseMs: campaign.batchIntervalMs });
        await sleep(campaign.batchIntervalMs);
        sentInBatch.n = 0;
      } else {
        const delay = randomBetween(campaign.delayMinMs, campaign.delayMaxMs);
        await sleep(delay);
      }
    }

    const finalStatus = state.cancel ? "CANCELED" : "COMPLETED";
    await prisma.campaign.update({ where: { id: campaignId }, data: { status: finalStatus, finishedAt: new Date() } });
    io?.emit("campaign:status", { campaignId, status: finalStatus });
    await audit({ action: `campaign_${finalStatus.toLowerCase()}`, entity: "Campaign", entityId: campaignId });
    state.running = false;
  }

  async selectAccounts(campaign: any) {
    if (campaign.strategy === "SINGLE" && campaign.singleAccountId) {
      const a = await prisma.emailAccount.findUnique({ where: { id: campaign.singleAccountId } });
      return a && a.status === "ACTIVE" ? [a] : [];
    }
    const ids: number[] | null = campaign.accountIds && Array.isArray(campaign.accountIds) ? campaign.accountIds : null;
    const where: any = { status: "ACTIVE" };
    if (ids) where.id = { in: ids };
    return prisma.emailAccount.findMany({ where });
  }
}
