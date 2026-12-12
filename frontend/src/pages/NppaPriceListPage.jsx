import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import nppaData from '../generated/nppa-price-list.json';

export default function NppaPriceListPage() {
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return nppaData.formulations.filter((f) => {
      if (selectedCategory !== 'ALL' && f.category !== selectedCategory) return false;
      if (q && !`${f.formulation} ${f.strength_dosage_form} ${f.dosage_form} ${f.category_label}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [selectedCategory, queryText]);

  return (
    <div className="container page-stack">
      <section className="gazette-masthead">
        <div className="masthead-copy">
          <h1>NPPA ceiling price list (five therapeutic categories)</h1>
          <p className="hero-lead">
            These are the five therapeutic-category lists published by NPPA (Anti-Cancer, Cardio, Anti-Diabetes,
            Anti-HIV, and Anti-TB), last updated on {nppaData.meta.listing_updated_on} ({nppaData.meta.price_unit}).
            These {nppaData.meta.counts.formulations} formulations are a subset published in NPPA category PDFs, not the
            complete set of all scheduled DPCO 2013 formulations.
          </p>

          <div className="hero-actions" role="tablist" aria-label="NPPA therapeutic categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'ALL'}
              className={selectedCategory === 'ALL' ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setSelectedCategory('ALL')}
            >
              All ({nppaData.meta.counts.formulations})
            </button>
            {nppaData.categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.slug}
                className={selectedCategory === cat.slug ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setSelectedCategory(cat.slug)}
              >
                {cat.label} ({cat.formulation_count})
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <label>
            <span>Search molecule or strength</span>
            <input
              type="search"
              className="text-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. amlodipine, insulin, paclitaxel"
            />
          </label>
        </div>

        <p className="muted-text">
          Showing {filtered.length} of {nppaData.formulations.length} formulations · {nppaData.meta.price_unit}.
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Generic Formulation</th>
                <th>Strength &amp; Dosage Form</th>
                <th>Unit</th>
                <th>Ceiling Price (INR excl. GST)</th>
                <th>As On</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>{item.category_label}</td>
                  <td>{item.formulation}</td>
                  <td>{item.strength_dosage_form}</td>
                  <td>{item.unit}</td>
                  <td>
                    {item.price_excl_gst_inr != null ? `₹${Number(item.price_excl_gst_inr).toFixed(2)}` : 'Missing'}
                  </td>
                  <td>{item.as_on}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Use this as an API</h2>
        <p>Filter formulations by therapeutic category, dosage form, or molecule name over keyless JSON.</p>
        <pre>
          <code>curl &quot;https://india-nppa-api.vercel.app/v1/formulations?category=cardio&amp;limit=25&quot;</code>
        </pre>
        <p>
          <Link to="/docs">Read /v1/formulations &amp; /v1/categories documentation</Link>
        </p>
      </section>
    </div>
  );
}
