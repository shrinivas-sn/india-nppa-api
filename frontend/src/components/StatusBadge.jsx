import React from 'react';

export default function StatusBadge({ status = 'operational', label }) {
  const normalized = status === 'operational' || status === 'ok' ? 'operational' : status === 'checking' ? 'checking' : 'degraded';
  const text = label || (normalized === 'operational' ? 'Operational' : normalized === 'checking' ? 'Checking...' : 'Degraded');
  return (
    <span className={`status-badge status-${normalized}`}>
      <span className="status-dot" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
