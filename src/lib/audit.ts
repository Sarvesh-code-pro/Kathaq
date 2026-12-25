import { getSupabaseAdminClient } from './supabase/server';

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
    const sb = getSupabaseAdminClient();
    await sb.from('activity_logs').insert({
      actor_user_id: params.actorUserId ?? null,
      actor_label: params.actorLabel,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId != null ? String(params.entityId) : null,
      metadata: params.metadata ?? {},
      ip_address: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record activity:', err);
  }
}
