import React from 'react';
import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import { NPPA_COPYRIGHT_URL, NPPA_LISTING_URL, REGULATION_LABEL, SCOPE_NOTE } from '../content/site.js';

export default function Footer() {
  const { person, project } = identity;
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-meta">
            <p className="footer-builder">
              Built and maintained by <a href={person.url}>{person.name}</a>
            </p>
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

          <nav className="footer-nav" aria-label="Footer navigation">
            <p className="footer-nav-heading">Resources</p>
            <ul className="footer-nav-list">
              <li>
                <Link to="/about">About &amp; contact</Link>
              </li>
              <li>
                <Link to="/docs">API Docs</Link>
              </li>
              <li>
                <Link to="/guides">Guides</Link>
              </li>
              <li>
                <Link to="/status">Status &amp; provenance</Link>
              </li>
              <li>
                <a href={project.repo} target="_blank" rel="noopener noreferrer">
                  Source on GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
