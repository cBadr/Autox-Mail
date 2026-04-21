import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { renderMessage, scoreSpam } from "@/lib/dynamic-message";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json();
  const { subject, html, text, spintax, htmlNoise, subjectVariants, variables, sample } = body;
  const ctx = sample || { email: "sample@example.com", name: "Sample" };
  const rendered = renderMessage({ subject, html, text, spintax, htmlNoise, subjectVariants, variables }, ctx);
  const spam = scoreSpam(rendered.subject, rendered.html, rendered.text);
  return NextResponse.json({ rendered, spam });
}
