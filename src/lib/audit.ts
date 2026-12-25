import { getDb, execSql } from './db';

export async function logActivity(params: {
  actorUserId?: number | null;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const db = await getDb();
    execSql(
      db,
      `INSERT INTO activity_logs (actor_user_id, actor_label, action, entity_type, entity_id, metadata, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        params.actorUserId ?? null,
        params.actorLabel,
        params.action,
        params.entityType,
        params.entityId != null ? String(params.entityId) : null,
        JSON.stringify(params.metadata ?? {}),
        params.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error('[AuditLog] Failed to record activity:', err);
  }
}
