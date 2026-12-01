import React, { useEffect, useRef, useState } from 'react';
import CodeSnippet from '../components/CodeSnippet.jsx';
import CustomSelect from '../components/CustomSelect.jsx';
import JsonViewer from '../components/JsonViewer.jsx';
import { useOrigin } from '../lib/site.jsx';

const ENDPOINT_PRESETS = [
  { value: '/v1/formulations/cardio-005', label: 'GET /v1/formulations/:id (cardio-005 Adenosine)' },
  { value: '/v1/formulations?q=amlodipine', label: 'GET /v1/formulations?q=amlodipine' },
  { value: '/v1/formulations?category=anti-cancer&limit=10', label: 'GET /v1/formulations?category=anti-cancer' },
  { value: '/v1/formulations?form=Injection&limit=10', label: 'GET /v1/formulations?form=Injection' },
  { value: '/v1/formulations?priced=false', label: 'GET /v1/formulations?priced=false (Missing prices)' },
  { value: '/v1/categories', label: 'GET /v1/categories (5 therapeutic lists)' },
  { value: '/v1/categories/cardio', label: 'GET /v1/categories/cardio' },
  { value: '/v1/sources', label: 'GET /v1/sources (PDF SHA-256 manifests)' },
  { value: '/v1/meta', label: 'GET /v1/meta (Scope & provenance)' },
  { value: '/health', label: 'GET /health' },
];

function sanitizeRelativePath(raw) {
  return `/${String(raw || '').trim().replace(/^\/+/, '')}`;
}

export default function PlaygroundPage() {
  const origin = useOrigin();
  const [selectedPreset, setSelectedPreset] = useState(ENDPOINT_PRESETS[0].value);
  const [pathInput, setPathInput] = useState(ENDPOINT_PRESETS[0].value);
  const [loading, setLoading] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);
  const reqCtrlRef = useRef(null);

  const runRequest = async (targetPath) => {
    const cleanPath = sanitizeRelativePath(targetPath);
    if (reqCtrlRef.current) reqCtrlRef.current.abort();
    const ctrl = new AbortController();
    reqCtrlRef.current = ctrl;

    setLoading(true);
    setErrorMsg('');
    const t0 = performance.now();
    try {
      const res = await fetch(cleanPath, { signal: ctrl.signal });
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      setStatusLine(`HTTP ${res.status} • ${elapsed} ms`);
      try {
        setPayload(JSON.parse(text));
      } catch {
        setPayload({
          non_json_response: true,
          status: res.status,
          content_type: res.headers.get('content-type'),
          body_preview: text.slice(0, 500),
        });
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorMsg(err.message || 'Request failed.');
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    runRequest(pathInput);
    return () => {
      if (reqCtrlRef.current) reqCtrlRef.current.abort();
    };
  }, []);

  const handlePresetChange = (val) => {
    setSelectedPreset(val);
    setPathInput(val);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = sanitizeRelativePath(pathInput);
    setPathInput(clean);
    runRequest(clean);
  };

  const fullUrl = `${origin}${sanitizeRelativePath(pathInput)}`;

  return (
    <div className="container page-stack">
      <div className="page-intro">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Execute live keyless GET requests against the NPPA Ceiling Prices API and inspect the exact JSON envelope.
        </p>
      </div>

      <form className="playground-form" onSubmit={handleSubmit}>
        <CustomSelect
          id="pg-preset"
          label="Endpoint Preset"
          value={selectedPreset}
          onChange={handlePresetChange}
          options={ENDPOINT_PRESETS}
          allowEmpty={false}
          ariaLabel="Endpoint preset"
        />
        <div className="input-wrap grow">
          <label className="field-label" htmlFor="pg-path">
            Request Path
          </label>
          <input
            id="pg-path"
            type="text"
            className="text-input mono-input"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
          />
        </div>
        <div className="pg-btn-wrap">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Running…' : 'Send Request'}
          </button>
        </div>
      </form>

      {statusLine ? <p className="mono-status">{statusLine}</p> : null}
      {errorMsg ? (
        <div className="alert-banner alert-warn" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <div className="playground-outputs">
        <CodeSnippet code={`curl "${fullUrl}"`} language="curl" label="cURL" />
        <JsonViewer data={payload ?? { info: 'Run a request to view the JSON response.' }} title="Response Payload" />
      </div>
    </div>
  );
}
