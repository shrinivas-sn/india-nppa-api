import Credit from './components/Credit';
import RelatedApis from './components/RelatedApis';
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Footer from './components/Footer.jsx';
import Navbar from './components/Navbar.jsx';
import DocsPage from './pages/DocsPage.jsx';
import NppaPriceListPage from './pages/NppaPriceListPage.jsx';
import GuidesPage from './pages/GuidesPage.jsx';
import HomePage from './pages/HomePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlaygroundPage from './pages/PlaygroundPage.jsx';
import StatusPage from './pages/StatusPage.jsx';
import AboutPage from './pages/AboutPage.jsx';

export function AppContent() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/health', { signal: ctrl.signal })
      .then((res) => setIsOnline(res.ok))
      .catch(() => {
        if (!ctrl.signal.aborted) setIsOnline(false);
      });
    return () => ctrl.abort();
  }, []);

  return (
    <div className="app-shell">
      <Navbar isOnline={isOnline} />
      <main className="app-main">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/nppa-price-list" element={<NppaPriceListPage />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="/guides" element={<GuidesPage />} />
            <Route path="/guides/:id" element={<GuidesPage />} />
            <Route path="/status" element={<StatusPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <Credit />
      <RelatedApis />
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
