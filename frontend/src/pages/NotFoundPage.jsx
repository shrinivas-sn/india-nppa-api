import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container page-stack not-found">
      <h1>Page not found</h1>
      <p className="hero-lead">
        This portal route does not exist. Use the Schedule Lookup, API Playground, or Documentation to query NPPA ceiling prices.
      </p>
      <div className="hero-actions">
        <Link to="/" className="btn btn-primary">
          Go to Schedule Lookup
        </Link>
        <Link to="/docs" className="btn btn-secondary">
          View API Docs
        </Link>
      </div>
    </div>
  );
}
