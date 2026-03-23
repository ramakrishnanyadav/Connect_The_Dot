import { useState, useRef } from 'react';
import { uploadFile } from '../utils/api';

const ALLOWED_MIME = null; // null = all types; set to e.g. ['image/png'] to restrict

export default function FilePanel({ onUpload }) {
  const [uploads,   setUploads]   = useState([]);
  const [dragging,  setDragging]  = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error,     setError]     = useState('');
  const fileRef = useRef(null);

  async function handleFiles(files) {
    if (!files || files.length === 0) return;
    const file = files[0]; // process one at a time for now
    setUploading(true); setError('');
    try {
      const result = await uploadFile(file, file.name);
      const entry = {
        id:       Date.now(),
        name:     result.data?.title ?? file.name,
        url:      result.data?.url,
        uploaded: new Date().toISOString(),
      };
      setUploads(prev => [entry, ...prev]);
      if (onUpload) onUpload(entry);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function onInputChange(e) { handleFiles(e.target.files); e.target.value = ''; }

  function onDrop(e) {
    e.preventDefault(); setDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">File Upload</span>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{uploads.length} uploaded this session</span>
      </div>

      {/* Drop zone */}
      <div
        className={`upload-zone ${dragging ? 'drag-over' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <svg className="upload-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <h3>{uploading ? 'Uploading...' : 'Click or drag file to upload'}</h3>
        <p>Supports PDF, PNG, JPEG, SVG up to 25 MB</p>
      </div>
      <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={onInputChange} />

      {error && <div className="error-banner" style={{ marginTop: 'var(--space-3)' }}>{error}</div>}

      {/* Recent uploads in this session */}
      {uploads.length > 0 && (
        <div className="table-wrap" style={{ marginTop: 'var(--space-5)' }}>
          <table>
            <thead><tr><th>Name</th><th>Uploaded</th><th>Link</th></tr></thead>
            <tbody>
              {uploads.map(u => (
                <tr key={u.id}>
                  <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</td>
                  <td><span className="mono">{new Date(u.uploaded).toLocaleTimeString()}</span></td>
                  <td>
                    {u.url
                      ? <a href={u.url} target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ padding: '2px 8px', fontSize: '0.78rem' }}>Open ↗</a>
                      : <span style={{ color: 'var(--text-muted)' }}>—</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
