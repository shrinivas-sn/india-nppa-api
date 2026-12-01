import React, { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge.jsx';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function StatusPage() {
  const [healthState, setHealthState] = useState('operational');
  const [meta, setMeta] = useState(snapshot.meta);
  const [sources, setSources] = useState(snapshot.sources);
  const [probeError, setProbeError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    setHealthState('checking');
    Promise.all([
      fetch('/health', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /health returned ${r.status}`);
        return r.json();
      }),
      fetch('/v1/meta', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /v1/meta returned ${r.status}`);
        return r.json();
      }),
      fetch('/v1/sources', { signal: ctrl.signal }).then(async (r) => {
        if (!r.ok) throw new Error(`GET /v1/sources returned ${r.status}`);
        return r.json();
      }),
    ])
      .then(([hJson, mJson, sJson]) => {
        setHealthState(hJson?.data?.status === 'operational' ? 'operational' : 'degraded');
        if (mJson?.data) setMeta(mJson.data);
        if (Array.isArray(sJson?.data)) setSources(sJson.data);
        setProbeError('');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setHealthState('degraded');
          setProbeError(err.message || 'Health probe failed.');
        }
      });
    return () => ctrl.abort();
  }, []);

  const c = meta.counts;

  return (
    <div className="container page-stack">
      <div className="status-top">
        <div>
          <h1>Service Status &amp; Provenance</h1>
          <p className="hero-lead">
            Live /health, /v1/meta, and /v1/sources verification against the five NPPA therapeutic PDFs.
          </p>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '4px 0 0' }}>{`Last updated: ${formatDisplayDate(meta.fetched_at)}`}</p>
        </div>
        <StatusBadge status={healthState} />
      </div>

      {probeError ? (
        <div className="alert-banner alert-warn" role="alert">
          {probeError}
        </div>
      ) : null}

      <div className="provenance-grid">
        <div className="detail-card">
          <h2>Dataset Coverage &amp; Scope</h2>
          <dl className="kv-list">
            <div>
              <dt>Authority</dt>
              <dd>National Pharmaceutical Pricing Authority (NPPA)</dd>
            </div>
            <div>
              <dt>Listing Updated On</dt>
              <dd className="mono-cell">{meta.listing_updated_on}</dd>
            </div>
            <div>
              <dt>Price Unit</dt>
              <dd className="mono-cell">{meta.price_unit}</dd>
            </div>
            <div>
              <dt>Therapeutic Categories</dt>
              <dd className="mono-cell">{c.categories}</dd>
            </div>
            <div>
              <dt>Total Formulations</dt>
              <dd className="mono-cell">{c.formulations}</dd>
            </div>
            <div>
              <dt>Priced / Missing in Source</dt>
              <dd className="mono-cell">
                {c.priced_formulations} / {c.missing_price_formulations}
              </dd>
            </div>
            <div>
              <dt>Last Fetched</dt>
              <dd className="mono-cell">{meta.fetched_at}</dd>
            </div>
          </dl>
        </div>

        <div className="detail-card">
          <h2>Statutory Scope &amp; Legal Notice</h2>
          <p>{meta.scope}</p>
          <p className="muted-text">{meta.disclaimer}</p>
          <p className="muted-text">{meta.attribution}</p>
        </div>
      </div>

      <section className="doc-section">
        <h2>NPPA Source PDF Manifests ({sources.length})</h2>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Category</th>
                <th>As On</th>
                <th>Pages</th>
                <th>Bytes</th>
                <th>SHA-256 Digest</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id}>
                  <td className="mono-cell">{src.category}</td>
                  <td className="mono-cell">{src.as_on}</td>
                  <td className="mono-cell">{src.pages}</td>
                  <td className="mono-cell">{src.bytes.toLocaleString('en-IN')}</td>
                  <td className="mono-cell break-all">{src.sha256}</td>
                  <td>
                    <a href={src.url} target="_blank" rel="noopener noreferrer">
                      PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
