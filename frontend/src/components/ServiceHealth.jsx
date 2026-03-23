import { useCallback } from 'react';
import { usePolling } from '../hooks/usePolling';
import { fetchHealth } from '../utils/api';

export default function ServiceHealth() {
  const fetcher = useCallback(fetchHealth, []);
  const { data, error, loading } = usePolling(fetcher, 10_000);

  if (loading) {
    return (
      <div className="card">
        <div className="card-header"><span className="card-title">Service Health</span></div>
        <div className="empty-state"><span className="spinner" /></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="card-header"><span className="card-title">Service Health</span></div>
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  const services = data?.services ?? {};
  const overall  = data?.status ?? 'unknown';

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Service Health</span>
        <StatusBadge status={overall} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {Object.entries(services).map(([name, status]) => (
          <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.875rem' }}>{name}</span>
            <StatusBadge status={status} />
          </div>
        ))}
        <div style={{ marginTop: 'var(--space-3)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--border)', display: 'flex', gap: 'var(--space-6)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          <span>Uptime: <strong style={{ color: 'var(--text-primary)' }}>{formatUptime(data?.uptime)}</strong></span>
          <span>Memory: <strong style={{ color: 'var(--text-primary)' }}>{data?.memoryMB} MB</strong></span>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === 'ok')       return <span className="badge badge-green"><span className="dot" />{status}</span>;
  if (status === 'degraded') return <span className="badge badge-yellow"><span className="dot" />{status}</span>;
  return <span className="badge badge-red"><span className="dot" />{status}</span>;
}

function formatUptime(seconds = 0) {
  if (seconds < 60)   return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
