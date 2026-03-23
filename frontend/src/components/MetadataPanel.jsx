import { useState, useCallback, useEffect } from 'react';
import { usePolling } from '../hooks/usePolling';
import { fetchMetadata, createMetadata, deleteMetadata } from '../utils/api';

export default function MetadataPanel({ onStatsChange }) {
  const [page, setPage]   = useState(1);
  const [form, setForm]   = useState({ title: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  const fetcher = useCallback(() => fetchMetadata(page, 20), [page]);
  const { data, error, loading, refresh } = usePolling(fetcher, 15_000);

  const items = data?.data ?? [];
  const meta  = data?.meta ?? { total: 0, pages: 1 };

  // Bubble total count up to App (wrapped in startTransition on the App side)
  useEffect(() => {
    if (onStatsChange) onStatsChange('metadataCount', meta.total);
  }, [meta.total, onStatsChange]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.title.trim()) { setFormErr('Title is required'); return; }
    setSaving(true); setFormErr('');
    try {
      await createMetadata({ title: form.title.trim(), description: form.description.trim() });
      setForm({ title: '', description: '' });
      refresh();
    } catch (err) {
      setFormErr(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteMetadata(id);
      refresh();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Metadata Records</span>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{meta.total} total</span>
      </div>

      {/* Create form */}
      <form onSubmit={handleCreate} style={{ marginBottom: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div className="grid-two" style={{ gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="meta-title">Title *</label>
            <input id="meta-title" className="input" placeholder="Record title" value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="meta-desc">Description</label>
            <input id="meta-desc" className="input" placeholder="Optional description" value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
        </div>
        {formErr && <div className="error-banner">{formErr}</div>}
        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : '+ Add Record'}
          </button>
        </div>
      </form>

      {/* Table */}
      {loading ? (
        <div className="empty-state"><span className="spinner" /></div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : items.length === 0 ? (
        <div className="empty-state">No metadata records yet. Add one above.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Title</th><th>Description</th><th>Created</th><th></th></tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item._id}>
                  <td>{item.title}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{item.description || '—'}</td>
                  <td><span className="mono">{new Date(item.createdAt).toLocaleDateString()}</span></td>
                  <td>
                    <button className="btn btn-danger" style={{ padding: '2px 8px', fontSize: '0.78rem' }}
                      onClick={() => handleDelete(item._id)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {meta.pages > 1 && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-4)', justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Page {page} / {meta.pages}
          </span>
          <button className="btn btn-ghost" disabled={page >= meta.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
