import React from 'react';
import { Link, useParams } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet.jsx';
import { GUIDES } from '../content/guidesData.js';
import { useOrigin } from '../lib/site.jsx';
import NotFoundPage from './NotFoundPage.jsx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function GuidesPage() {
  const { id } = useParams();
  const origin = useOrigin();

  if (id && !GUIDES.some((g) => g.id === id)) {
    return <NotFoundPage />;
  }

  const selectedGuide = id ? GUIDES.find((g) => g.id === id) : GUIDES[0];

  return (
    <div className="container page-stack">
      <div className="guides-layout">
        <aside className="guides-sidebar" aria-label="Guide articles">
          <h2 className="sidebar-title">Technical Guides</h2>
          {GUIDES.map((guide) => (
            <Link
              key={guide.id}
              to={`/guides/${guide.id}`}
              className={`guide-nav-card${selectedGuide.id === guide.id ? ' active' : ''}`}
            >
              <span className="pill pill-claret">{guide.category}</span>
              <span className="guide-nav-title">{guide.title}</span>
              <span className="muted-text">{guide.readTime}</span>
            </Link>
          ))}
        </aside>

        <article className="guide-article">
          <header className="guide-header">
            <div className="guide-meta-row">
              <span className="pill pill-claret">{selectedGuide.category}</span>
              <span className="muted-text">
                {selectedGuide.date} • {selectedGuide.readTime}
              </span>
            </div>
            <h1>{selectedGuide.title}</h1>
          <p style={{ fontSize: '0.88rem', opacity: 0.78, margin: '4px 0 8px' }}>{`Last updated: ${formatDisplayDate(selectedGuide.date)}`}</p>
            <p className="hero-lead">{selectedGuide.summary}</p>
          </header>

          {selectedGuide.sections.map((sec) => {
            const rewrittenCode = sec.code
              ? sec.code.replace('https://india-nppa-api.vercel.app', origin)
              : null;
            return (
              <section key={sec.heading} className="guide-section">
                <h2>{sec.heading}</h2>
                <p>{sec.content}</p>
                {rewrittenCode ? <CodeSnippet code={rewrittenCode} language="bash" label="Example Request" /> : null}
              </section>
            );
          })}
        </article>
      </div>
    </div>
  );
}
