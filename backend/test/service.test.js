import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { NppaService, ApiError } from '../src/nppa-service.js';

const fixtureDir = fileURLToPath(new URL('./fixtures/nppa', import.meta.url));

describe('NppaService unit & safety invariants (fixture)', () => {
  const svc = new NppaService({ dataDir: fixtureDir });

  it('preserves null price_excl_gst_inr and never coerces to 0', () => {
    const aspirin = svc.getFormulation('cardio-015');
    assert.equal(aspirin.price_excl_gst_inr, null);
    assert.equal(aspirin.price_status, 'missing_in_source');
    assert.equal(aspirin.as_on, 'March 2026');
    assert.ok(aspirin.source_url.startsWith('https://'));
    assert.equal(aspirin.source_sha256.length, 64);
    assert.ok(aspirin.disclaimer.includes('INR excluding GST'));

    const unpriced = svc.queryFormulations({ priced: 'false' });
    assert.equal(unpriced.items.length, 1);
    assert.equal(unpriced.items[0].id, 'cardio-015');
    assert.equal(unpriced.items[0].price_excl_gst_inr, null);

    // min_price=0 must NEVER match null-priced formulations
    const rangeFromZero = svc.queryFormulations({ min_price: '0', max_price: '100' });
    assert.ok(rangeFromZero.items.every((f) => f.price_excl_gst_inr !== null));
    assert.ok(!rangeFromZero.items.some((f) => f.id === 'cardio-015'));
  });

  it('validates query parameters strictly (400 INVALID_PARAM, 404 UNKNOWN_*)', () => {
    assert.throws(() => svc.queryFormulations({ limit: '0' }), (err) => err instanceof ApiError && err.status === 400 && err.code === 'INVALID_PARAM');
    assert.throws(() => svc.queryFormulations({ limit: ['1', '2'] }), (err) => err instanceof ApiError && err.status === 400);
    assert.throws(() => svc.queryFormulations({ priced: 'maybe' }), (err) => err instanceof ApiError && err.status === 400);
    assert.throws(() => svc.queryFormulations({ min_price: '-1' }), (err) => err instanceof ApiError && err.status === 400);
    assert.throws(() => svc.queryFormulations({ min_price: 'abc' }), (err) => err instanceof ApiError && err.status === 400);
    assert.throws(() => svc.queryFormulations({ min_price: '50', max_price: '10' }), (err) => err instanceof ApiError && err.status === 400);

    assert.throws(
      () => svc.queryFormulations({ category: 'unknown-cat' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_CATEGORY' && err.message.includes('cardio'),
    );
    assert.throws(
      () => svc.queryFormulations({ form: 'Suppository' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_DOSAGE_FORM' && err.message.includes('Tablet'),
    );
    assert.throws(
      () => svc.getCategory('invalid'),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_CATEGORY' && err.message.includes('anti-cancer'),
    );
    assert.throws(
      () => svc.getSources({ category: 'invalid' }),
      (err) => err instanceof ApiError && err.status === 404 && err.code === 'UNKNOWN_CATEGORY',
    );
  });
});

describe('HTTP API envelopes, headers, rate limit, and JSON 404s (fixture)', () => {
  let server;
  let baseUrl;

  before(async () => {
    const { app } = createApp({ dataDir: fixtureDir, rateLimitMax: 3, quiet: true });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('serves /health with no-store, CORS *, nosniff, and enforces rate limit 429', async () => {
    const r1 = await fetch(`${baseUrl}/health`);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('access-control-allow-origin'), '*');
    assert.equal(r1.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r1.headers.get('cache-control'), 'no-store');
    const b1 = await r1.json();
    assert.equal(b1.success, true);
    assert.equal(b1.data.status, 'operational');
    assert.ok(b1.meta.disclaimer.includes('INR excluding GST'));

    const r2 = await fetch(`${baseUrl}/v1/formulations/cardio-015`);
    assert.equal(r2.status, 200);
    const b2 = await r2.json();
    assert.strictEqual(b2.data.price_excl_gst_inr, null);
    assert.equal(b2.data.price_status, 'missing_in_source');

    // Unknown /v1 route always returns JSON 404 even when Accept: text/html
    const r3 = await fetch(`${baseUrl}/v1/nope`, { headers: { Accept: 'text/html' } });
    assert.equal(r3.status, 404);
    assert.match(r3.headers.get('content-type'), /application\/json/);
    const b3 = await r3.json();
    assert.equal(b3.success, false);
    assert.equal(b3.error.code, 'NOT_FOUND');

    // 4th request hits rateLimitMax: 3
    const r4 = await fetch(`${baseUrl}/v1/meta`);
    assert.equal(r4.status, 429);
    assert.equal(r4.headers.get('cache-control'), 'no-store');
    const b4 = await r4.json();
    assert.equal(b4.success, false);
    assert.equal(b4.error.code, 'RATE_LIMITED');
  });

  it('supports CORS preflight OPTIONS, pagination, case-insensitive filters, and 500 error envelope', async () => {
    const { app: openApp } = createApp({ dataDir: fixtureDir, rateLimit: false, quiet: true });
    const openServer = http.createServer(openApp);
    await new Promise((resolve) => openServer.listen(0, '127.0.0.1', resolve));
    const openUrl = `http://127.0.0.1:${openServer.address().port}`;

    try {
      const optRes = await fetch(`${openUrl}/v1/formulations`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://example.invalid', 'Access-Control-Request-Method': 'GET' },
      });
      assert.equal(optRes.status, 204);
      assert.equal(optRes.headers.get('access-control-allow-origin'), '*');

      const pageRes = await fetch(`${openUrl}/v1/formulations?priced=true&form=tablet&limit=1&offset=0`);
      assert.equal(pageRes.status, 200);
      const pageBody = await pageRes.json();
      assert.equal(pageBody.data.length, 1);
      assert.equal(pageBody.data[0].id, 'cardio-010');
      assert.equal(pageBody.meta.total_matched, 1);
      assert.equal(pageBody.meta.form, 'Tablet');

      const catsQ = await fetch(`${openUrl}/v1/categories?q=cardio`);
      assert.equal(catsQ.status, 200);
      const catsBody = await catsQ.json();
      assert.equal(catsBody.data.length, 1);
      assert.equal(catsBody.data[0].slug, 'cardio');

      const missingFormulation = await fetch(`${openUrl}/v1/formulations/cardio-999`);
      assert.equal(missingFormulation.status, 404);
      const missingFormulationBody = await missingFormulation.json();
      assert.equal(missingFormulationBody.success, false);
      assert.equal(missingFormulationBody.error.code, 'NOT_FOUND');

      const missingCat = await fetch(`${openUrl}/v1/categories/unknown`);
      assert.equal(missingCat.status, 404);
      const missingCatBody = await missingCat.json();
      assert.equal(missingCatBody.error.code, 'UNKNOWN_CATEGORY');
    } finally {
      await new Promise((resolve) => openServer.close(resolve));
    }

    // Unexpected internal error returns 500 JSON with Cache-Control: no-store
    const brokenService = {
      meta: { fetched_at: '2026-12-01T00:00:00Z', attribution: 'NPPA', disclaimer: 'INR excluding GST' },
      coverage: () => ({}),
      provenance: () => ({}),
      queryFormulations: () => {
        throw new Error('boom');
      },
    };
    const { app: brokenApp } = createApp({ nppaService: brokenService, rateLimit: false, quiet: true });
    const brokenServer = http.createServer(brokenApp);
    await new Promise((resolve) => brokenServer.listen(0, '127.0.0.1', resolve));
    const brokenUrl = `http://127.0.0.1:${brokenServer.address().port}`;
    try {
      const errRes = await fetch(`${brokenUrl}/v1/formulations`);
      assert.equal(errRes.status, 500);
      assert.equal(errRes.headers.get('cache-control'), 'no-store');
      const errBody = await errRes.json();
      assert.equal(errBody.success, false);
      assert.equal(errBody.error.code, 'INTERNAL_ERROR');
    } finally {
      await new Promise((resolve) => brokenServer.close(resolve));
    }
  });
});
