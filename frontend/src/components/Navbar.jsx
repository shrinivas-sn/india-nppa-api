import React from 'react';
import { NavLink } from 'react-router-dom';
import { SITE_NAME } from '../content/site.js';

export default function Navbar({ isOnline }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <NavLink to="/" className="brand-link">
          <span className="brand-mark" aria-hidden="true">DPCO</span>
          <span className="brand-title">{SITE_NAME}</span>
        </NavLink>
        <nav className="primary-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            Schedule Lookup
          </NavLink>
          <NavLink to="/playground" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            Playground
          </NavLink>
          <NavLink to="/docs" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            Docs
          </NavLink>
          <NavLink to="/guides" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            Guides
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            About
          </NavLink>
          <NavLink to="/status" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            Status
            <span
              className={`nav-dot ${isOnline ? 'online' : 'offline'}`}
              title={isOnline ? 'API Operational' : 'API Unreachable'}
              aria-hidden="true"
            />
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
