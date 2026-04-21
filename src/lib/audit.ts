import { prisma } from "./db";

export async function audit(opts: {
  userId?: number | null;
  action: string;
  entity?: string;
  entityId?: string | number;
  details?: any;
  ip?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: opts.userId ?? null,
        action: opts.action,
        entity: opts.entity,
        entityId: opts.entityId ? String(opts.entityId) : null,
        details: opts.details ? (opts.details as any) : undefined,
        ip: opts.ip,
      },
    });
  } catch (e) {
    console.error("audit log failed", e);
  }
}
