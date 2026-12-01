import React from 'react';
import { Link } from 'react-router-dom';
import { NPPA_COPYRIGHT_URL, NPPA_LISTING_URL, REGULATION_LABEL, REPO_URL, SCOPE_NOTE } from '../content/site.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-copy">
          <p className="footer-attribution">
            Source:{' '}
            <a href={NPPA_LISTING_URL} target="_blank" rel="noopener noreferrer">
              National Pharmaceutical Pricing Authority (NPPA), Government of India
            </a>{' '}
            — {REGULATION_LABEL} (
            <a href={NPPA_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">
              NPPA Copyright Policy
            </a>
            ).
          </p>
          <p className="footer-disclaimer">{SCOPE_NOTE}</p>
        </div>
        <div className="footer-links">
          <Link to="/docs">API Docs</Link>
          <Link to="/guides">Guides</Link>
          <Link to="/status">Provenance</Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
