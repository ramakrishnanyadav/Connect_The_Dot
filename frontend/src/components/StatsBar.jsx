export default function StatsBar({ metadataCount }) {
  // Hardcode session API calls or calculate based on load;
  // For this challenge we display the metadata count piped up from MetadataPanel
  return (
    <div className="stats-bar">
      <div className="stat-item">
        <span className="stat-value">{metadataCount}</span>
        <span className="stat-label">Total Records</span>
      </div>
      <div className="stat-item" style={{ marginLeft: 'auto', borderLeft: '1px solid var(--border)', paddingLeft: 'var(--space-6)' }}>
        <span className="stat-value" style={{ color: 'var(--accent-green)' }}>ACTIVE</span>
        <span className="stat-label">Environment</span>
      </div>
    </div>
  );
}
