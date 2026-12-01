import { prisma } from '@/lib/db/prisma';

export interface AuditParams {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: any;
}

export async function logAuditEvent(params: AuditParams) {
  try {
    await prisma.auditLog.create({
      data: {
        user_id: params.userId || null,
        action: params.action,
        entity_type: params.entityType,
        entity_id: params.entityId,
        metadata_json: params.metadata ? JSON.stringify(params.metadata) : null,
      },
    });
  } catch (e) {
    console.error('Failed to log audit event:', e);
  }
}
