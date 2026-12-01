import React from 'react';
import CodeSnippet from '../components/CodeSnippet.jsx';
import { NPPA_COPYRIGHT_URL, NPPA_LISTING_URL, REGULATION_LABEL } from '../content/site.js';
import { useOrigin } from '../lib/site.jsx';

const ROUTES = [
  {
    method: 'GET',
    path: '/health',
    summary: 'Service status, dataset counts, scope summary, endpoint list, and NPPA attribution. Mirrored at GET /.',
    params: 'None',
  },
  {
    method: 'GET',
    path: '/v1/formulations',
    summary: 'Search and filter DPCO 2013 scheduled formulations across the 5 NPPA therapeutic lists.',
    params:
      'q (text), category (slug), form (dosage form), priced (true|false), min_price, max_price, limit (1-500, default 50), offset',
  },
  {
    method: 'GET',
    path: '/v1/formulations/:id',
    summary: 'Single formulation record (e.g. cardio-005) with ceiling price excl. GST, as_on, source_url, and source_sha256.',
    params: ':id (e.g. cardio-005, anti-cancer-001)',
  },
  {
    method: 'GET',
    path: '/v1/categories',
    summary: 'All 5 therapeutic categories (anti-cancer, cardio, anti-diabetes, anti-hiv, anti-tb) with serial continuity proof.',
    params: 'q (optional text filter)',
  },
  {
    method: 'GET',
    path: '/v1/categories/:slug',
    summary: 'Single therapeutic category metadata, dosage forms, footnotes, and PDF provenance.',
    params: ':slug (anti-cancer | cardio | anti-diabetes | anti-hiv | anti-tb)',
  },
  {
    method: 'GET',
    path: '/v1/sources',
    summary: 'Official NPPA PDF source manifests including SHA-256 digests, Last-Modified headers, and page counts.',
    params: 'category (optional slug filter)',
  },
  {
    method: 'GET',
    path: '/v1/meta',
    summary: 'Dataset coverage, v1 scope boundary, disclaimer, dosage forms, and latest_fetched_at timestamp.',
    params: 'None',
  },
];

export default function DocsPage() {
  const origin = useOrigin();

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>API Documentation</h1>
        <p className="hero-lead">
          Free, keyless, CORS-enabled REST JSON endpoints for India&apos;s NPPA Therapeutic Category Wise Ceiling Price Lists.
          No API key or authentication header is required.
        </p>
      </div>

      <section className="doc-section">
        <h2>Endpoints</h2>
        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Query / Path Parameters</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map((r) => (
                <tr key={r.path}>
                  <td className="mono-cell">{r.method}</td>
                  <td className="mono-cell">{r.path}</td>
                  <td>{r.params}</td>
                  <td>{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-section">
        <h2>Quickstart Examples</h2>
        <div className="snippets-stack">
          <CodeSnippet label="cURL — Adenosine Injection (cardio-005)" code={`curl "${origin}/v1/formulations/cardio-005"`} />
          <CodeSnippet
            label="JavaScript (fetch) — Search Cardio Formulations"
            code={`const res = await fetch('${origin}/v1/formulations?category=cardio&q=amlodipine');\nconst { data, meta } = await res.json();\nconsole.log(data[0].price_excl_gst_inr, meta.attribution);`}
          />
          <CodeSnippet
            label="Python (requests) — List Categories & Provenance"
            code={`import requests\nr = requests.get("${origin}/v1/categories")\nfor cat in r.json()["data"]:\n    print(cat["slug"], cat["formulation_count"], cat["serial_contiguous"])`}
          />
        </div>
      </section>

      <section className="doc-section">
        <h2>Response Envelope, Errors &amp; Rate Limit</h2>
        <ul className="plain-list">
          <li>
            <strong>Success (200):</strong>{' '}
            <code>{`{ "success": true, "data": ..., "meta": { "attribution": "...", "disclaimer": "...", "latest_fetched_at": "..." } }`}</code>
          </li>
          <li>
            <strong>Error (400 / 404 / 429):</strong>{' '}
            <code>{`{ "success": false, "error": { "code": "...", "message": "..." } }`}</code>
          </li>
          <li>
            <strong>Validation:</strong> Invalid numeric, boolean, or array query parameters return <code>400 INVALID_PARAM</code>.
            Unknown formulation IDs or unknown category/dosage-form values return <code>404</code> listing valid values.
          </li>
          <li>
            <strong>Rate limit:</strong> 100 requests per 15 minutes per IP address on each server instance (HTTP 429{' '}
            <code>RATE_LIMITED</code>).
          </li>
          <li>
            <strong>Missing prices:</strong> When a price cell is missing or unparsed in an NPPA PDF,{' '}
            <code>price_excl_gst_inr</code> is <code>null</code> with <code>price_status: &quot;missing_in_source&quot;</code> — never{' '}
            <code>0</code>.
          </li>
        </ul>
      </section>

      <section className="doc-section">
        <h2>Scope Boundaries &amp; Attribution</h2>
        <ul className="plain-list">
          <li>
            <strong>v1 Coverage:</strong> Covers the five published NPPA Therapeutic Category Wise Ceiling Price PDFs
            (Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, Anti-TB) — not all ~935 DPCO 2013 scheduled formulations scattered
            across Gazette S.O. notifications.
          </li>
          <li>
            <strong>Excluded Data:</strong> Private brand-level MRP data from Pharma Sahi Daam (<code>nppaipdms.gov.in</code>),
            clinical dosing, prescribing guidance, and GST-inclusive retail billing calculations are not included.
          </li>
          <li>
            <strong>Attribution:</strong> Reproduced from{' '}
            <a href={NPPA_LISTING_URL} target="_blank" rel="noopener noreferrer">
              National Pharmaceutical Pricing Authority (NPPA)
            </a>{' '}
            ({REGULATION_LABEL}) under the{' '}
            <a href={NPPA_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">
              NPPA Copyright Policy
            </a>
            . Always carry <code>as_on</code>, source PDF attribution, and GST/medical disclaimers.
          </li>
        </ul>
      </section>
      <section className="panel">
        <h2>Machine-Readable Specifications</h2>
        <p>
          Download the <a href="/openapi.json">OpenAPI 3.1 specification</a> (<code>/openapi.json</code>) or the{' '}
          <a href="/llms.txt">LLMs index</a> (<code>/llms.txt</code>).
        </p>
      </section>
    </div>
  );
}
