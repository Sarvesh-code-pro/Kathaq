'use client';

import React, { useEffect, useState } from 'react';
import type { ActivityLogRecord } from '@/lib/types';

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);

  useEffect(() => {
    fetch('/api/admin/audit')
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="border-b border-stone pb-6">
        <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Security & Governance</p>
        <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Audit Logs</h1>
      </div>

      <div className="overflow-x-auto border border-stone bg-surface">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-stone bg-ivory text-[10px] uppercase tracking-[0.18em] text-olive">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone/60">
            {logs.map((log) => (
              <tr key={log.id}>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{log.created_at}</td>
                <td className="px-4 py-3 font-medium">{log.actor_label}</td>
                <td className="px-4 py-3"><code className="bg-ivory px-1.5 py-0.5">{log.action}</code></td>
                <td className="px-4 py-3 text-muted">{log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''}</td>
                <td className="max-w-xs truncate px-4 py-3 text-muted">{JSON.stringify(log.metadata)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
