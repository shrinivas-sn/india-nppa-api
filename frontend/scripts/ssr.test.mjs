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
    { route: '/', expected: 'NPPA Drug Ceiling Price API (DPCO 2013)' },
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

test('writes llms.txt with name, every api route, and licence', async () => {
  const { buildLlmsTxt, buildLlmsFullTxt, stripHtml } = await import('./geo.mjs');
  const manifest = JSON.parse(fs.readFileSync(path.resolve(projectDir, '..', 'api.json'), 'utf8'));
  const guidesMod = await vite.ssrLoadModule('/src/content/guidesData.js');
  const txt = buildLlmsTxt({ manifest, guides: guidesMod.GUIDES, portalUrl: manifest.deploy.portal_url });
  assert.ok(txt.startsWith(`# ${manifest.name}\n`), 'starts with # name');
  assert.ok(txt.includes(`> ${manifest.one_liner}`), 'includes one_liner');
  assert.ok(txt.includes(manifest.source.license), 'includes licence');
  assert.ok(txt.includes('/openapi.json'), 'links openapi.json');
  for (const r of manifest.routes.filter((x) => x.kind === 'api')) {
    assert.ok(txt.includes(r.path), `missing route ${r.path}`);
  }
  const full = buildLlmsFullTxt({
    manifest,
    guides: guidesMod.GUIDES,
    portalUrl: manifest.deploy.portal_url,
    docsBody: stripHtml('<h1>API Documentation</h1><p>Details</p>'),
    guideBodies: guidesMod.GUIDES.map((g) => ({ id: g.id, title: g.title, text: g.summary })),
  });
  assert.ok(full.includes('API Documentation') && full.includes(guidesMod.GUIDES[0].title));
});

test('openapi.json lists every api.json route path', async () => {
  const { buildOpenApiSpec } = await import('./geo.mjs');
  const manifest = JSON.parse(fs.readFileSync(path.resolve(projectDir, '..', 'api.json'), 'utf8'));
  const spec = buildOpenApiSpec({ manifest });
  assert.equal(spec.openapi, '3.1.0');
  assert.equal(spec.info.title, manifest.name);
  assert.equal(spec.info.description, manifest.one_liner);
  assert.equal(spec.servers[0].url, manifest.deploy.api_base_url);
  for (const r of manifest.routes.filter((x) => x.kind === 'api')) {
    const cleanPath = r.path.split('?')[0];
    assert.ok(spec.paths[cleanPath]?.get, `missing GET ${cleanPath}`);
  }
});

test('guide pages include TechArticle JSON-LD', async () => {
  const { buildTechArticleJsonLd, buildBreadcrumbListJsonLd } = await import('./geo.mjs');
  const guidesMod = await vite.ssrLoadModule('/src/content/guidesData.js');
  const siteMod = await vite.ssrLoadModule('/src/content/site.js');
  const g = guidesMod.GUIDES[0];
  const ld = buildTechArticleJsonLd({ guide: g, siteName: siteMod.SITE_NAME, siteUrl: 'https://example.org', buildDate: '2026-12-01' });
  assert.equal(ld['@type'], 'TechArticle');
  assert.equal(ld.headline, g.title);
  assert.equal(ld.datePublished, g.date);
  assert.equal(ld.dateModified, '2026-12-01');
  assert.equal(ld.author['@type'], 'Organization');
  assert.equal(ld.publisher['@type'], 'Organization');
  const bc = buildBreadcrumbListJsonLd({ route: '/docs', label: 'API Documentation', siteUrl: 'https://example.org' });
  assert.equal(bc['@type'], 'BreadcrumbList');
  assert.equal(bc.itemListElement.length, 2);
});

test('SSR renders /about with required sections, mailto links, and footer byline on /', () => {
  const identity = JSON.parse(fs.readFileSync(path.join(projectDir, 'src', 'content', 'identity.json'), 'utf8'));
  const aboutHtml = renderRoute('/about');
  assert.equal((aboutHtml.match(/<h1\b/gi) || []).length, 1, '/about expected 1 h1');
  for (const heading of [
    'Why this API exists',
    'Who it is for',
    'How the data is made',
    'What it does not cover',
    'Who built it',
    'Contact and feedback',
  ]) {
    assert.ok(aboutHtml.includes(heading), `/about missing heading "${heading}"`);
  }
  assert.ok(aboutHtml.includes('id="contact"'), '/about missing id="contact"');
  for (const cat of identity.contact.categories) {
    assert.ok(aboutHtml.includes(cat.label), `/about missing topic "${cat.label}"`);
  }
  const mailtos = [...aboutHtml.matchAll(/href="mailto:([^"?]+)/gi)].map((m) => m[1]);
  assert.equal(mailtos.filter((e) => e === identity.contact.primaryEmail).length, 1);
  assert.equal(mailtos.filter((e) => e === identity.contact.secondaryEmail).length, 1);
  assert.ok(aboutHtml.includes(identity.project.repo), '/about missing repo URL');

  const homeHtml = renderRoute('/');
  const headerMatch = homeHtml.match(/<header[\s\S]*?<\/header>/i);
  assert.ok(headerMatch && headerMatch[0].includes('href="/about"'), 'header navbar missing /about link');
  const footerMatch = homeHtml.match(/<footer[\s\S]*?<\/footer>/i);
  assert.ok(footerMatch, 'missing <footer> on /');
  const footerHtml = footerMatch[0];
  assert.ok(footerHtml.includes('aria-label="Footer navigation"'), 'footer missing nav landmark');
  assert.ok(footerHtml.includes(identity.person.url), 'footer on / missing person.url');
  assert.ok(footerHtml.includes('href="/about"'), 'footer on / missing /about link');
  assert.equal(footerHtml.split(identity.project.repo).length - 1, 1, 'footer should link repo once');
});

test('SSR renders /nppa-price-list page with H1', () => {
  const html = renderRoute('/nppa-price-list');
  assert.ok(html.includes('NPPA ceiling price list (five therapeutic categories)'), '/nppa-price-list missing H1');
});