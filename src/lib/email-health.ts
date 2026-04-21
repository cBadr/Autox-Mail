import dns from "node:dns/promises";

export type HealthResult = {
  score: number;
  details: {
    mx: { ok: boolean; records?: string[] };
    spf: { ok: boolean; record?: string };
    dkim: { ok: boolean; note?: string };
    dmarc: { ok: boolean; record?: string };
    blacklist: { ok: boolean; hits: string[] };
  };
};

const DNSBL_ZONES = ["zen.spamhaus.org", "b.barracudacentral.org", "bl.spamcop.net"];

async function checkMx(domain: string) {
  try {
    const mx = await dns.resolveMx(domain);
    return { ok: mx.length > 0, records: mx.map((m) => m.exchange) };
  } catch {
    return { ok: false };
  }
}

async function checkTxt(domain: string, prefix?: string) {
  try {
    const recs = await dns.resolveTxt(domain);
    const flat = recs.map((r) => r.join(""));
    const match = prefix ? flat.find((t) => t.toLowerCase().startsWith(prefix.toLowerCase())) : flat[0];
    return match || null;
  } catch {
    return null;
  }
}

async function dnsblCheck(ip: string) {
  const reversed = ip.split(".").reverse().join(".");
  const hits: string[] = [];
  await Promise.all(
    DNSBL_ZONES.map(async (zone) => {
      try {
        const res = await dns.resolve4(`${reversed}.${zone}`);
        if (res.length) hits.push(zone);
      } catch {}
    })
  );
  return hits;
}

export async function runHealthCheck(email: string): Promise<HealthResult> {
  const domain = email.split("@")[1]?.toLowerCase();
  const result: HealthResult = {
    score: 100,
    details: {
      mx: { ok: false },
      spf: { ok: false },
      dkim: { ok: false, note: "Skipped (selector unknown)" },
      dmarc: { ok: false },
      blacklist: { ok: true, hits: [] },
    },
  };
  if (!domain) return result;
  const [mx, spf, dmarc] = await Promise.all([
    checkMx(domain),
    checkTxt(domain, "v=spf1"),
    checkTxt(`_dmarc.${domain}`, "v=DMARC1"),
  ]);
  result.details.mx = mx;
  if (!mx.ok) result.score -= 40;
  if (spf) result.details.spf = { ok: true, record: spf };
  else result.score -= 15;
  if (dmarc) result.details.dmarc = { ok: true, record: dmarc };
  else result.score -= 10;
  if (mx.ok && mx.records?.[0]) {
    try {
      const ips = await dns.resolve4(mx.records[0]);
      if (ips[0]) {
        const hits = await dnsblCheck(ips[0]);
        result.details.blacklist = { ok: hits.length === 0, hits };
        result.score -= hits.length * 10;
      }
    } catch {}
  }
  result.score = Math.max(0, result.score);
  return result;
}
