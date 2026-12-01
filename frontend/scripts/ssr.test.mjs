import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const projectDir = path.resolve(scriptsDir, '..');
const h = React.createElement;

let vite;
let mod;
let snap;

before(async () => {
  execFileSync(process.execPath, ['build-snapshot.mjs'], { cwd: scriptsDir, stdio: 'pipe' });
  snap = JSON.parse(fs.readFileSync(path.join(projectDir, 'src', 'generated', 'snapshot.json'), 'utf8'));
  vite = await createServer({
    root: projectDir,
    server: { middlewareMode: true },
    appType: 'custom',
    mode: 'test',
    logLevel: 'error',
  });
  mod = {
    App: await vite.ssrLoadModule('/src/App.jsx'),
    site: await vite.ssrLoadModule('/src/lib/site.jsx'),
    errorBoundary: await vite.ssrLoadModule('/src/components/ErrorBoundary.jsx'),
  };
});

after(async () => {
  await vite?.close();
});

function quietly(fn) {
  const original = console.error;
  console.error = (...args) => {
    if (!String(args[0]).includes('useLayoutEffect')) original(...args);
  };
  try {
    return fn();
  } finally {
    console.error = original;
  }
}

const renderRoute = (route) =>
  quietly(() =>
    renderToString(
      h(
        mod.site.OriginProvider,
        { value: 'https://india-nppa-api.vercel.app' },
        h(MemoryRouter, { initialEntries: [route] }, h(mod.App.AppContent)),
      ),
    ),
  );

const plain = (html) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ');

test('SSR renders every primary route cleanly with exactly one h1 and real snapshot counts', () => {
  const checks = [
    { route: '/', expected: 'India Drug Ceiling Prices (NPPA) API' },
    { route: '/docs', expected: 'API Documentation' },
    { route: '/playground', expected: 'Interactive API Playground' },
    { route: '/guides', expected: String(snap.meta.counts.formulations) },
    { route: '/guides/nppa-ceiling-prices-and-gst-exclusion', expected: 'Adenosine' },
    { route: '/guides/five-therapeutic-categories-and-serial-continuity', expected: 'Anti-Cancer' },
    { route: '/guides/null-safe-missing-price-handling', expected: 'missing_in_source' },
    { route: '/status', expected: snap.sources[0].sha256 },
    { route: '/does-not-exist', expected: 'Page not found' },
    { route: '/guides/non-existent-guide', expected: 'Page not found' },
  ];

  for (const { route, expected } of checks) {
    const html = renderRoute(route);
    const text = plain(html);
    assert.ok(text.includes(expected), `${route} missing "${expected}"`);
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    assert.equal(h1Count, 1, `${route} expected 1 h1, got ${h1Count}`);
    assert.ok(!/localhost/i.test(html), `${route} leaked localhost`);
  }
});

test('ErrorBoundary wraps cleanly when no child throws', () => {
  const html = renderToString(h(mod.errorBoundary.default, null, h('p', null, 'Safe child')));
  assert.ok(html.includes('Safe child'));
});
