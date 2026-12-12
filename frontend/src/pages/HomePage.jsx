import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CustomSelect from '../components/CustomSelect.jsx';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const counts = snapshot.meta.counts;
const categories = snapshot.categories || [];
const dosageForms = snapshot.meta.dosage_forms || [];

const CATEGORY_MAP = new Map(categories.map((c) => [c.slug, c]));

function formatInr(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return null;
  }
  return `₹${Number(value).toFixed(2)}`;
}

export default function HomePage() {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formFilter, setFormFilter] = useState('');
  const [pricedFilter, setPricedFilter] = useState('');

  const [rows, setRows] = useState(() => snapshot.featured_formulations);
  const [selectedId, setSelectedId] = useState(() => snapshot.sample_detail?.id || 'cardio-005');
  const [detail, setDetail] = useState(() => snapshot.sample_detail || snapshot.featured_formulations[0] || null);
  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (!debouncedQ && !categoryFilter && !formFilter && !pricedFilter) {
      setRows(snapshot.featured_formulations);
      setListError('');
      setListLoading(false);
      return;
    }

    const ctrl = new AbortController();
    const params = new URLSearchParams({ limit: '50' });
    if (debouncedQ) params.set('q', debouncedQ);
    if (categoryFilter) params.set('category', categoryFilter);
    if (formFilter) params.set('form', formFilter);
    if (pricedFilter) params.set('priced', pricedFilter);

    setListLoading(true);
    setListError('');
    fetch(`/v1/formulations?${params.toString()}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setRows(json.data);
        if (json.data.length > 0 && !json.data.some((item) => item.id === selectedId)) {
          setSelectedId(json.data[0].id);
          setDetail(json.data[0]);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setListError(err.message || 'Failed to query /v1/formulations.');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setListLoading(false);
      });

    return () => ctrl.abort();
  }, [debouncedQ, categoryFilter, formFilter, pricedFilter]);

  useEffect(() => {
    if (!selectedId) return;
    const cached =
      rows.find((item) => item.id === selectedId) ||
      snapshot.featured_formulations.find((item) => item.id === selectedId);
    if (cached) {
      setDetail(cached);
      setDetailError('');
      setDetailLoading(false);
      return;
    }

    const ctrl = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    fetch(`/v1/formulations/${encodeURIComponent(selectedId)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json?.error?.message || `HTTP ${res.status}`);
        setDetail(json.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setDetailError(err.message || 'Failed to load formulation dossier.');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDetailLoading(false);
      });

    return () => ctrl.abort();
  }, [selectedId, rows]);

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setCategoryFilter('');
    setFormFilter('');
    setPricedFilter('');
    setRows(snapshot.featured_formulations);
    setSelectedId(snapshot.sample_detail?.id || 'cardio-005');
    setDetail(snapshot.sample_detail || snapshot.featured_formulations[0] || null);
    setListError('');
  };

  const detailCategory = detail ? CATEGORY_MAP.get(detail.category) : null;
  const formattedPrice = detail ? formatInr(detail.price_excl_gst_inr) : null;

  return (
    <div className="container page-stack">
      <section className="gazette-masthead">
        <div className="masthead-copy">
          <h1>NPPA Drug Ceiling Price API (DPCO 2013)</h1>
          <p className="hero-lead">
            Keyless JSON lookup for statutory DPCO 2013 ceiling prices (INR excluding GST) across India&apos;s five
            published NPPA therapeutic category lists: Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, and Anti-TB.
          </p>
          <div className="hero-actions">
            <Link to="/nppa-price-list" className="btn btn-primary">
              NPPA ceiling price list (five therapeutic categories)
            </Link>
            <Link to="/playground" className="btn btn-secondary">
              Open API Playground
            </Link>
            <Link to="/docs" className="btn btn-secondary">
              Read Endpoint Docs
            </Link>
          </div>
        </div>
        <div className="gazette-metrics" aria-label="Dataset coverage">
          <div className="metric-cell">
            <span className="metric-num">{counts.formulations}</span>
            <span className="metric-label">Scheduled Formulations</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{counts.categories}</span>
            <span className="metric-label">Therapeutic Lists</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">
              {counts.priced_formulations} / {counts.missing_price_formulations}
            </span>
            <span className="metric-label">Priced / Missing</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">March 2026</span>
            <span className="metric-label">Official As-On Edition</span>
          </div>
        </div>
      </section>

      <section className="schedule-workbench" aria-label="NPPA ceiling price schedule lookup">
        <div className="workbench-head">
          <div>
            <h2>NPPA Ceiling Price Schedule Lookup</h2>
            <p className="muted-text">
              Search generic formulations, filter by therapeutic category or dosage form, and inspect verified PDF provenance.
            </p>
          </div>
          <div className="workbench-meta">
            <span className="pill pill-teal">All prices INR excl. GST</span>
          </div>
        </div>

        <div className="filter-bar">
          <div className="input-wrap">
            <label className="field-label" htmlFor="formulation-search">
              Search Molecule or Strength
            </label>
            <input
              id="formulation-search"
              type="search"
              className="text-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. adenosine, amlodipine, 5-fluorouracil, tablet 5mg"
            />
          </div>
          <CustomSelect
            id="category-select"
            label="Therapeutic Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categories.map((c) => ({ value: c.slug, label: `${c.label} (${c.formulation_count})` }))}
            placeholder="All 5 categories"
          />
          <CustomSelect
            id="dosage-select"
            label="Dosage Form"
            value={formFilter}
            onChange={setFormFilter}
            options={dosageForms}
            placeholder="All forms"
          />
          <CustomSelect
            id="priced-select"
            label="Price Status"
            value={pricedFilter}
            onChange={setPricedFilter}
            options={[
              { value: 'true', label: 'Published price only' },
              { value: 'false', label: 'Unavailable in source' },
            ]}
            placeholder="Any status"
          />
        </div>

        {listError ? (
          <div className="alert-banner alert-warn" role="alert">
            {listError}
          </div>
        ) : null}

        <div className="ledger-grid">
          <div className="ledger-left">
            {listLoading ? <p className="muted-text">Querying /v1/formulations…</p> : null}
            {rows.length === 0 && !listLoading ? (
              <div className="empty-box">
                <p>No scheduled formulations matched those filters.</p>
                <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Formulation &amp; Strength</th>
                      <th>Unit</th>
                      <th className="num-col">Ceiling Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => {
                      const priceStr = formatInr(item.price_excl_gst_inr);
                      return (
                        <tr
                          key={item.id}
                          tabIndex={0}
                          className={selectedId === item.id ? 'selected-row' : ''}
                          onClick={() => {
                            setSelectedId(item.id);
                            setDetail(item);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedId(item.id);
                              setDetail(item);
                            }
                          }}
                        >
                          <td className="mono-cell">{item.id}</td>
                          <td>
                            <span className="row-title">{item.formulation}</span>
                            <span className="row-sub">{item.strength_dosage_form}</span>
                          </td>
                          <td className="mono-cell">{item.unit}</td>
                          <td className="mono-cell num-col">
                            {priceStr ? (
                              priceStr
                            ) : (
                              <span className="pill pill-caution">Unavailable in source</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="ledger-right">
            {detailLoading ? <p className="muted-text">Loading formulation {selectedId}…</p> : null}
            {detailError ? (
              <div className="alert-banner alert-warn" role="alert">
                {detailError}
              </div>
            ) : null}
            {detail ? (
              <div className="detail-card">
                <div className="detail-head">
                  <div>
                    <span className="code-badge">{detail.id}</span>
                    <h3>{detail.formulation}</h3>
                    <p className="muted-text">{detail.strength_dosage_form}</p>
                  </div>
                  <span className="pill pill-claret">{detail.category_label}</span>
                </div>

                {formattedPrice ? (
                  <div className="price-callout">
                    <div>
                      <span className="price-figure">{formattedPrice}</span>
                      <span className="price-unit">per {detail.unit} (excl. GST)</span>
                    </div>
                    <span className="pill pill-teal">DPCO 2013 Ceiling</span>
                  </div>
                ) : (
                  <p className="notice-line notice-caution">
                    Unavailable in source — missing or blank price in the official NPPA PDF; stored as null and never coerced to ₹0.00.
                  </p>
                )}

                <dl className="kv-list">
                  <div>
                    <dt>Serial No.</dt>
                    <dd className="mono-cell">#{detail.serial_no}</dd>
                  </div>
                  <div>
                    <dt>Dosage Form</dt>
                    <dd>{detail.dosage_form}</dd>
                  </div>
                  <div>
                    <dt>Pricing Unit</dt>
                    <dd className="mono-cell">{detail.unit}</dd>
                  </div>
                  <div>
                    <dt>As On</dt>
                    <dd className="mono-cell">{detail.as_on}</dd>
                  </div>
                  <div>
                    <dt>PDF Page</dt>
                    <dd className="mono-cell">Page {detail.page}</dd>
                  </div>
                  <div>
                    <dt>API Resource</dt>
                    <dd className="mono-cell">/v1/formulations/{detail.id}</dd>
                  </div>
                  <div>
                    <dt>Source SHA-256</dt>
                    <dd className="mono-cell break-all">{detail.source_sha256}</dd>
                  </div>
                </dl>

                <div className="dossier-links">
                  <a href={detail.source_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                    Open Official NPPA PDF
                  </a>
                </div>

                {detailCategory?.footnotes?.length ? (
                  <div className="notes-box">
                    <h4>NPPA Schedule Footnotes</h4>
                    <ul>
                      {detailCategory.footnotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="categories-overview" aria-label="NPPA therapeutic categories">
        <div className="section-head">
          <h2>Five Published NPPA Therapeutic Categories</h2>
          <p className="muted-text">
            Select a category to filter the ceiling price schedule above. Every category passes 1..N serial continuity.
          </p>
        </div>
        <div className="category-grid">
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              className={`category-tile${categoryFilter === cat.slug ? ' active-tile' : ''}`}
              onClick={() => setCategoryFilter(categoryFilter === cat.slug ? '' : cat.slug)}
            >
              <span className="mono-cell tile-code">{cat.slug}</span>
              <span className="tile-name">{cat.label}</span>
              <span className="tile-meta">
                {cat.formulation_count} formulations • {cat.pdf_pages} PDF pages
              </span>
              <span className="tile-proof">
                Serials {cat.serial_min}..{cat.serial_max} {cat.serial_contiguous ? 'contiguous' : 'gap'}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="scope-banner" aria-label="Statutory scope and disclaimer">
        <h3>Statutory Scope &amp; Legal Notice</h3>
        <p>{snapshot.meta.scope}</p>
        <p className="muted-text">{snapshot.meta.disclaimer}</p>
      </section>
    </div>
  );
}
