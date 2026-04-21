import crypto from "node:crypto";

export type RenderContext = {
  email: string;
  name?: string;
  [k: string]: any;
};

export type MessageInput = {
  subject: string;
  html: string;
  text?: string | null;
  subjectVariants?: any;
  spintax?: boolean;
  htmlNoise?: boolean;
  variables?: any;
};

const SPINTAX_RE = /\{([^{}]+)\}/g;

export function resolveSpintax(input: string): string {
  let prev: string;
  let out = input;
  do {
    prev = out;
    out = out.replace(SPINTAX_RE, (_m, body: string) => {
      const parts = body.split("|");
      if (parts.length < 2) return `{${body}}__KEEP__`;
      return parts[Math.floor(Math.random() * parts.length)];
    });
  } while (out !== prev && SPINTAX_RE.test(out));
  return out.replace(/__KEEP__/g, "");
}

export function substituteVars(input: string, ctx: RenderContext, defaults?: Record<string, string>): string {
  return input.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_m, key) => {
    const val = (ctx as any)[key] ?? defaults?.[key];
    if (val !== undefined && val !== null) return String(val);
    if (key === "name" && ctx.email) return ctx.email.split("@")[0];
    return "";
  });
}

function randomId(n = 10) {
  return crypto.randomBytes(n).toString("hex");
}

function injectHtmlNoise(html: string): string {
  const zwsp = "​";
  const zwnj = "‌";
  const pool = [zwsp, zwnj, "⁠"];
  const noise = Array.from({ length: 6 }, () => pool[Math.floor(Math.random() * pool.length)]).join("");
  const hiddenSpan = `<span style="display:none;color:transparent;font-size:0;mso-hide:all" aria-hidden="true">${randomId(8)}${noise}</span>`;
  const bodyMatch = /<body[^>]*>/i.exec(html);
  if (bodyMatch) {
    return html.slice(0, bodyMatch.index + bodyMatch[0].length) + hiddenSpan + html.slice(bodyMatch.index + bodyMatch[0].length);
  }
  return hiddenSpan + html;
}

function pickSubjectVariant(base: string, variants?: any): string {
  if (!variants || !Array.isArray(variants) || variants.length === 0) return base;
  const all = [base, ...variants.filter((v: any) => typeof v === "string" && v.trim())];
  return all[Math.floor(Math.random() * all.length)];
}

export function generateMessageId(fromEmail: string): string {
  const domain = fromEmail.split("@")[1] || "localhost";
  return `<${randomId(12)}.${Date.now()}@${domain}>`;
}

export function renderMessage(msg: MessageInput, ctx: RenderContext) {
  let subject = pickSubjectVariant(msg.subject, msg.subjectVariants);
  let html = msg.html;
  let text = msg.text || "";

  if (msg.spintax ?? true) {
    subject = resolveSpintax(subject);
    html = resolveSpintax(html);
    text = resolveSpintax(text);
  }

  const defaults = (msg.variables && typeof msg.variables === "object") ? msg.variables : {};
  subject = substituteVars(subject, ctx, defaults);
  html = substituteVars(html, ctx, defaults);
  text = substituteVars(text, ctx, defaults);

  if (msg.htmlNoise ?? true) {
    html = injectHtmlNoise(html);
  }

  const messageId = generateMessageId(ctx.email);
  return {
    subject,
    html,
    text: text || undefined,
    messageId,
    headers: {
      "X-Mailer": `Autox-Mail/${randomId(4)}`,
      "X-Tracking-Id": randomId(10),
    },
  };
}

// Simple heuristic anti-spam scoring (SpamAssassin-inspired)
export function scoreSpam(subject: string, html: string, text?: string) {
  const blob = `${subject}\n${html}\n${text || ""}`.toLowerCase();
  const reasons: string[] = [];
  let score = 0;

  const capRatio = (subject.match(/[A-Z]/g)?.length || 0) / Math.max(1, subject.length);
  if (capRatio > 0.5 && subject.length > 8) { score += 1.5; reasons.push("Excessive caps in subject"); }

  const exclam = (subject.match(/!/g) || []).length;
  if (exclam >= 2) { score += 1.0; reasons.push("Multiple exclamations in subject"); }

  const spamWords = ["free", "winner", "cash", "urgent", "viagra", "lottery", "prize", "click here", "100% free", "risk free", "act now", "limited time", "make money"];
  for (const w of spamWords) if (blob.includes(w)) { score += 0.7; reasons.push(`Spam word: "${w}"`); }

  if (!text && html.length > 200) { score += 0.5; reasons.push("HTML without plain-text alternative"); }

  const linkCount = (html.match(/<a\s+[^>]*href=/gi) || []).length;
  if (linkCount > 20) { score += 1.0; reasons.push(`Many links (${linkCount})`); }

  const imgCount = (html.match(/<img\s+/gi) || []).length;
  const wordCount = (text || html.replace(/<[^>]+>/g, " ")).split(/\s+/).filter(Boolean).length;
  if (imgCount > 0 && wordCount < 20) { score += 1.2; reasons.push("Heavy images vs. little text"); }

  if (/<script|<iframe|<object|<embed/i.test(html)) { score += 3; reasons.push("Contains script/iframe/object"); }

  const hiddenStyle = /visibility:\s*hidden|display:\s*none/gi;
  const hiddenHits = (html.match(hiddenStyle) || []).length;
  if (hiddenHits > 3) { score += 1; reasons.push("Excess hidden content"); }

  return { score: Math.round(score * 10) / 10, reasons };
}
