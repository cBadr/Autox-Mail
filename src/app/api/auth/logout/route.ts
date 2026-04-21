import { NextResponse } from "next/server";
import { getSession, signOut } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function POST() {
  const s = await getSession();
  await signOut();
  if (s) await audit({ userId: s.userId, action: "logout" });
  return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"));
}
