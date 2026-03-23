/**
 * Lightweight API client.
 * All requests go to /api (same origin), so no base URL config needed.
 */

const BASE = '/api';

async function request(method, path, body) {
  const init = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) init.body = JSON.stringify(body);

  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    const msg  = (() => { try { return JSON.parse(text).error || text; } catch { return text; } })();
    throw new Error(`${method} ${path} → ${res.status}: ${msg}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Health ────────────────────────────────────────────────────────────────────
export const fetchHealth = () => request('GET', '/health');

// ── Metadata ──────────────────────────────────────────────────────────────────
export const fetchMetadata     = (page = 1, limit = 20) => request('GET', `/metadata?page=${page}&limit=${limit}`);
export const createMetadata    = (payload) => request('POST', '/metadata', payload);
export const updateMetadata    = (id, payload) => request('PUT', `/metadata/${id}`, payload);
export const deleteMetadata    = (id) => request('DELETE', `/metadata/${id}`);

// ── Files ─────────────────────────────────────────────────────────────────────
export async function uploadFile(file, title = '') {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);

  let res;
  try {
    res = await fetch(`${BASE}/upload-file`, { method: 'POST', body: formData });
  } catch (err) {
    throw new Error('Upload aborted by server. The file might be too large or an invalid type.');
  }

  if (!res.ok) {
    // Friendly messages for well-known HTTP errors (nginx may return HTML).
    if (res.status === 429) throw new Error('Too many upload attempts — please wait a moment and try again.');
    if (res.status === 413) throw new Error('File exceeds the maximum allowed size (25 MB).');

    // For all other errors, try to parse a JSON { error: "..." } body from the
    // backend; fall back to the raw text if it is not JSON (e.g. nginx HTML page).
    const text = await res.text().catch(() => 'Unknown error');
    const msg  = (() => { try { return JSON.parse(text).error || text; } catch { return text; } })();
    throw new Error(`Upload failed (${res.status}): ${msg}`);
  }
  return res.json();
}
