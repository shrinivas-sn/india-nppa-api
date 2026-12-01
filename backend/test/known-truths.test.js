import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function getJson(server, path) {
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return { status: res.status, json: await res.json() };
}

describe('known-truths (independent secondary sources)', () => {
  let server;

  before(async () => {
    const { app } = createApp({ rateLimit: false, quiet: true });
    server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
  });

  after(async () => {
    await new Promise((r) => server.close(r));
  });

  // Source: https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist
  // Quote: "<td>131 Anti-Cancer Formulations</td>"
  it('anti-cancer category has 131 formulations', async () => {
    const { status, json } = await getJson(server, '/v1/categories/anti-cancer');
    assert.equal(status, 200);
    assert.equal(json.data.formulation_count, 131);
  });

  // Source: https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist
  // Quote: "<td>11 Anti-Diabetes Formulations</td>"
  it('anti-diabetes category has 11 formulations', async () => {
    const { status, json } = await getJson(server, '/v1/categories/anti-diabetes');
    assert.equal(status, 200);
    assert.equal(json.data.formulation_count, 11);
  });

  // Source: https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist
  // Quote: "<td>29 Anti-HIV Formulations</td>"
  it('anti-hiv category has 29 formulations', async () => {
    const { status, json } = await getJson(server, '/v1/categories/anti-hiv');
    assert.equal(status, 200);
    assert.equal(json.data.formulation_count, 29);
  });

  // Source: https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist
  // Quote: "<td>30 Anti-TB Formulations</td>"
  it('anti-tb category has 30 formulations', async () => {
    const { status, json } = await getJson(server, '/v1/categories/anti-tb');
    assert.equal(status, 200);
    assert.equal(json.data.formulation_count, 30);
  });

  // Source: https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist
  // Quote: "<td>66 Cardio-Vascular Formulations</td>"
  it('cardio category has 66 formulations', async () => {
    const { status, json } = await getJson(server, '/v1/categories/cardio');
    assert.equal(status, 200);
    assert.equal(json.data.formulation_count, 66);
  });
});
