import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    const session = await signIn(username, password);
    if (!session) {
      await audit({ action: "login_failed", details: { username } });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
    await audit({ userId: session.userId, action: "login_success" });
    return NextResponse.json({ ok: true, user: session });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Login failed" }, { status: 500 });
  }
}
