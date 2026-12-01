import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

async function getJson(pathname, headers = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    headers: { Origin: 'https://example.invalid', Accept: 'application/json', ...headers },
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

before(async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

describe('NPPA Drug Ceiling Prices REST API (real data)', () => {
  it('returns 200 JSON API info on / and /health with CORS * and no-store on /health', async () => {
    for (const route of ['/', '/health']) {
      const { status, headers, body } = await getJson(route);
      assert.equal(status, 200);
      assert.equal(headers.get('access-control-allow-origin'), '*');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.equal(body.success, true);
      assert.equal(body.data.status, 'operational');
      assert.equal(body.data.counts.categories, 5);
      assert.ok(body.data.counts.formulations >= 260);
      assert.ok(body.meta.attribution.includes('NPPA'));
      assert.ok(body.meta.disclaimer.includes('INR excluding GST'));
      if (route === '/health') {
        assert.equal(headers.get('cache-control'), 'no-store');
      }
    }
  });

  it('lists all 5 therapeutic categories with serial-continuity & provenance', async () => {
    const res = await getJson('/v1/categories');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 5);
    assert.deepEqual(
      res.body.data.map((c) => c.slug),
      ['anti-cancer', 'cardio', 'anti-diabetes', 'anti-hiv', 'anti-tb'],
    );
    for (const cat of res.body.data) {
      assert.equal(cat.serial_contiguous, true, `${cat.slug} must have contiguous serials`);
      assert.ok(cat.as_on);
      assert.ok(cat.source_url.startsWith('https://'));
      assert.match(cat.source_sha256, /^[a-f0-9]{64}$/);
    }

    const cardio = await getJson('/v1/categories/cardio');
    assert.equal(cardio.status, 200);
    assert.equal(cardio.body.data.slug, 'cardio');

    const badCat = await getJson('/v1/categories/nonexistent');
    assert.equal(badCat.status, 404);
    assert.equal(badCat.body.success, false);
    assert.equal(badCat.body.error.code, 'UNKNOWN_CATEGORY');
    assert.ok(badCat.body.error.message.includes('anti-cancer'));
  });

  it('searches and filters /v1/formulations and preserves null prices without 0 coercion', async () => {
    const res = await getJson('/v1/formulations?q=Adenosine');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.some((f) => f.formulation.includes('Adenosine') && f.price_excl_gst_inr === 95.09));

    const catRes = await getJson('/v1/formulations?category=anti-cancer&limit=10');
    assert.equal(catRes.status, 200);
    assert.equal(catRes.body.data.length, 10);
    assert.ok(catRes.body.data.every((f) => f.category === 'anti-cancer'));

    const allRes = await getJson('/v1/formulations?limit=500');
    assert.equal(allRes.status, 200);
    for (const f of allRes.body.data) {
      assert.ok(f.as_on);
      assert.ok(f.source_url);
      assert.match(f.source_sha256, /^[a-f0-9]{64}$/);
      if (f.price_excl_gst_inr === null) {
        assert.equal(f.price_status, 'missing_in_source');
      } else {
        assert.ok(typeof f.price_excl_gst_inr === 'number' && f.price_excl_gst_inr > 0);
        assert.equal(f.price_status, 'published');
      }
    }

    const badLimit = await getJson('/v1/formulations?limit=999');
    assert.equal(badLimit.status, 400);
    assert.equal(badLimit.body.error.code, 'INVALID_PARAM');

    const badRange = await getJson('/v1/formulations?min_price=100&max_price=10');
    assert.equal(badRange.status, 400);

    const badCat = await getJson('/v1/formulations?category=neurology');
    assert.equal(badCat.status, 404);
    assert.ok(badCat.body.error.message.includes('cardio'));

    const badForm = await getJson('/v1/formulations?form=NoSuchForm');
    assert.equal(badForm.status, 404);
    assert.ok(badForm.body.error.message.includes('Tablet'));
  });

  it('looks up individual formulations by id with provenance and 404s on unknown id', async () => {
    const f = await getJson('/v1/formulations/cardio-005');
    assert.equal(f.status, 200);
    assert.equal(f.body.data.id, 'cardio-005');
    assert.ok(f.body.data.as_on);
    assert.ok(f.body.data.source_url);
    assert.match(f.body.data.source_sha256, /^[a-f0-9]{64}$/);
    assert.ok(f.body.data.disclaimer.includes('INR excluding GST'));
    assert.ok(f.body.data.category_provenance);

    const missing = await getJson('/v1/formulations/cardio-99999');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
  });

  it('serves /v1/sources, /v1/meta, and returns JSON 404 on unknown /v1 routes', async () => {
    const sources = await getJson('/v1/sources');
    assert.equal(sources.status, 200);
    assert.equal(sources.body.data.length, 5);
    for (const s of sources.body.data) {
      assert.match(s.sha256, /^[a-f0-9]{64}$/);
      assert.ok(s.as_on);
      assert.ok(s.copyright_policy_url.includes('nppa.gov.in'));
    }

    const filteredSources = await getJson('/v1/sources?category=anti-tb');
    assert.equal(filteredSources.status, 200);
    assert.equal(filteredSources.body.data.length, 1);
    assert.equal(filteredSources.body.data[0].category, 'anti-tb');

    const badSourceCat = await getJson('/v1/sources?category=unknown');
    assert.equal(badSourceCat.status, 404);

    const meta = await getJson('/v1/meta');
    assert.equal(meta.status, 200);
    assert.equal(meta.body.data.dataset, 'india-nppa-ceiling-prices');
    assert.equal(meta.body.data.price_unit, 'INR excluding GST');
    assert.ok(meta.body.data.scope.includes('5'));
    assert.ok(meta.body.data.disclaimer.includes('INR excluding GST'));

    for (const path of ['/v1', '/v1/does-not-exist']) {
      const notFound = await getJson(path, { Accept: 'text/html' });
      assert.equal(notFound.status, 404);
      assert.equal(notFound.body.success, false);
      assert.equal(notFound.body.error.code, 'NOT_FOUND');
    }
  });
});
