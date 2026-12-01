import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const snapshotPath = path.resolve(scriptsDir, '..', 'src', 'generated', 'snapshot.json');

test('build-snapshot generates verified NPPA counts and featured formulations', () => {
  execFileSync(process.execPath, ['build-snapshot.mjs'], { cwd: scriptsDir, stdio: 'pipe' });
  const snap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  assert.equal(snap.categories.length, 5);
  assert.equal(snap.sources.length, 5);
  assert.equal(snap.meta.counts.formulations, 267);
  assert.ok(snap.featured_formulations.some((f) => f.id === 'cardio-005' && f.price_excl_gst_inr === 95.09));
  assert.ok(snap.featured_formulations.some((f) => f.id === 'anti-cancer-001' && f.price_excl_gst_inr === 2.09));
  for (const item of snap.featured_formulations) {
    assert.notEqual(item.price_excl_gst_inr, 0, `${item.id} must never coerce missing price to 0`);
  }
});
