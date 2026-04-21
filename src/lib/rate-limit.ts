import { prisma } from "./db";
import { currentDayBucket, currentHourBucket } from "./utils";

export async function canSend(accountId: number, account: { hourlyCap: number; dailyCap: number; warmupEnabled: boolean; warmupStart: number; warmupIncrement: number; createdAt: Date }) {
  const [hourCount, dayCount] = await Promise.all([
    prisma.hourCounter.findUnique({ where: { accountId_bucket: { accountId, bucket: currentHourBucket() } } }),
    prisma.hourCounter.findUnique({ where: { accountId_bucket: { accountId, bucket: `D:${currentDayBucket()}` } } }),
  ]);
  const h = hourCount?.count ?? 0;
  const d = dayCount?.count ?? 0;
  let hourCap = account.hourlyCap;
  let dayCap = account.dailyCap;
  if (account.warmupEnabled) {
    const ageDays = Math.max(0, Math.floor((Date.now() - new Date(account.createdAt).getTime()) / (24 * 3600 * 1000)));
    const warmup = account.warmupStart + account.warmupIncrement * ageDays;
    dayCap = Math.min(dayCap, warmup);
    hourCap = Math.min(hourCap, Math.ceil(warmup / 4));
  }
  return { ok: h < hourCap && d < dayCap, hour: h, day: d, hourCap, dayCap };
}

export async function incrementCounter(accountId: number) {
  const hour = currentHourBucket();
  const day = `D:${currentDayBucket()}`;
  await prisma.$transaction([
    prisma.hourCounter.upsert({
      where: { accountId_bucket: { accountId, bucket: hour } },
      create: { accountId, bucket: hour, count: 1 },
      update: { count: { increment: 1 } },
    }),
    prisma.hourCounter.upsert({
      where: { accountId_bucket: { accountId, bucket: day } },
      create: { accountId, bucket: day, count: 1 },
      update: { count: { increment: 1 } },
    }),
  ]);
}
