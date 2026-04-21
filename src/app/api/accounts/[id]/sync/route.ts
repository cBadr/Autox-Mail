import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { notifyWorker } from "@/lib/worker-client";
import { audit } from "@/lib/audit";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const id = Number(params.id);
  await notifyWorker({ type: "account:sync-now", accountId: id });
  await audit({ userId: s.userId, action: "account_sync_now", entity: "EmailAccount", entityId: id });
  return NextResponse.json({ ok: true });
}
