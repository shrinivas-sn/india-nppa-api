import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDataset,
  checkSerialContinuity,
  normalizeAsOn,
  normalizeDosageForm,
  parseCeilingPrice,
  parseListingHtml,
} from '../lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = path.join(rootDir, 'data', 'nppa');

describe('NPPA normalization & safety helpers', () => {
  it('normalizes as_on footnote strings cleanly', () => {
    assert.equal(normalizeAsOn('*As on March, 2026'), 'March 2026');
    assert.equal(normalizeAsOn('As on March 2026'), 'March 2026');
    assert.equal(normalizeAsOn(''), null);
  });

  it('normalizes dosage forms accurately across all PDF variants', () => {
    assert.equal(normalizeDosageForm('Powder for Injection 0.5mg'), 'Powder for Injection');
    assert.equal(normalizeDosageForm('Powder for I.V. Injection 20 mg (5 mg/ml)'), 'Powder for Injection');
    assert.equal(normalizeDosageForm('PowderforInjection 1000mg'), 'Powder for Injection');
    assert.equal(normalizeDosageForm('Solution for injection 20mg/mL'), 'Solution');
    assert.equal(normalizeDosageForm('Oral liquid 100mg/5mL(p)'), 'Oral Liquid');
    assert.equal(normalizeDosageForm('Enteric coated Tablet 75 mg'), 'Tablet');
    assert.equal(normalizeDosageForm('Conventional/Effervescent/Dispersible/ Enteric coatedTablet 150 mg'), 'Tablet');
    assert.equal(normalizeDosageForm('Tablet1500mg'), 'Tablet');
    assert.equal(normalizeDosageForm('Modified Release Capsule 180mg'), 'Capsule');
    assert.equal(normalizeDosageForm('Capsule250mg'), 'Capsule');
    assert.equal(normalizeDosageForm('Injection2mg/mL'), 'Injection');
    assert.equal(normalizeDosageForm('Granules (As licensed)'), 'Other');
  });

  it('parses valid prices and NEVER returns 0 for blank, unparsed, or zero-string prices', () => {
    assert.deepEqual(parseCeilingPrice('95.09'), {
      price_excl_gst_inr: 95.09,
      price_status: 'published',
      price_raw: '95.09',
    });
    assert.deepEqual(parseCeilingPrice('250'), {
      price_excl_gst_inr: 250,
      price_status: 'published',
      price_raw: '250',
    });
    assert.deepEqual(parseCeilingPrice(null), {
      price_excl_gst_inr: null,
      price_status: 'missing_in_source',
      price_raw: null,
    });
    assert.deepEqual(parseCeilingPrice('   '), {
      price_excl_gst_inr: null,
      price_status: 'missing_in_source',
      price_raw: null,
    });
    assert.deepEqual(parseCeilingPrice('-'), {
      price_excl_gst_inr: null,
      price_status: 'missing_in_source',
      price_raw: '-',
    });
    assert.deepEqual(parseCeilingPrice('0'), {
      price_excl_gst_inr: null,
      price_status: 'missing_in_source',
      price_raw: '0',
    });
    assert.deepEqual(parseCeilingPrice('0.00'), {
      price_excl_gst_inr: null,
      price_status: 'missing_in_source',
      price_raw: '0.00',
    });
  });

  it('detects serial continuity, gaps, and duplicates', () => {
    assert.deepEqual(checkSerialContinuity([1, 2, 3]), {
      serial_min: 1,
      serial_max: 3,
      serial_contiguous: true,
      missing_serials: [],
      duplicate_serials: [],
    });
    assert.deepEqual(checkSerialContinuity([1, 2, 4, 4]), {
      serial_min: 1,
      serial_max: 4,
      serial_contiguous: false,
      missing_serials: [3],
      duplicate_serials: [4],
    });
  });

  it('parses NPPA listing HTML table rows and Last Updated date', () => {
    const html = `
      <div>Last Updated On: 26 Nov 2026</div>
      <table><tbody>
        <tr><td>1</td><td>131 Anti-Cancer Formulations</td><td><a href="https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-anti-cancer-e3f335bfae6294a35741b326d91a26a5.pdf">PDF</a></td></tr>
        <tr><td>5</td><td>66 Cardio-Vascular Formulations</td><td><a href="https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-cardio-ea1e3eda2076b6367cf9a9685da62f95.pdf">PDF</a></td></tr>
      </tbody></table>
    `;
    const parsed = parseListingHtml(html);
    assert.equal(parsed.listingUpdatedOn, '26 Nov 2026');
    assert.equal(parsed.discovered.get('anti-cancer')?.listedCount, 131);
    assert.equal(parsed.discovered.get('cardio')?.listedCount, 66);
  });

  it('assembles dataset preserving null prices on synthetic missing-price row', () => {
    const mkPayload = (slug, rows) => ({
      listedCount: rows.length,
      source: { url: `https://nppa.gov.in/${slug}.pdf`, sha256: 'a'.repeat(64), bytes: 1000, lastModified: null, etag: null },
      raw: { pages: 2, pdf_created_at: null, as_on_raw: '*As on March, 2026', footnotes: ['*As on March, 2026'], rows },
    });
    const ds = buildDataset({
      listingUpdatedOn: '26 Nov 2026',
      fetchedAt: '2026-12-01T00:00:00.000Z',
      categoryPayloads: {
        'anti-cancer': mkPayload('anti-cancer', [{ page: 2, serial_no: 1, formulation: '5-Fluorouracil', strength_dosage_form: 'Injection 250 mg/5 ml', unit: '1 ml', price_raw: '2.09' }]),
        cardio: mkPayload('cardio', [{ page: 2, serial_no: 1, formulation: 'TestDrug', strength_dosage_form: 'Tablet 5mg', unit: '1 Tablet', price_raw: null }]),
        'anti-diabetes': mkPayload('anti-diabetes', [{ page: 2, serial_no: 1, formulation: 'Glimepiride', strength_dosage_form: 'Tablet 2mg', unit: '1 Tablet', price_raw: '5.94' }]),
        'anti-hiv': mkPayload('anti-hiv', [{ page: 2, serial_no: 1, formulation: 'Azithromycin', strength_dosage_form: 'Tablet 1000mg', unit: '1 Tablet', price_raw: '59.17' }]),
        'anti-tb': mkPayload('anti-tb', [{ page: 2, serial_no: 1, formulation: 'Pyrazinamide', strength_dosage_form: 'Tablet1500mg', unit: '1 Tablet', price_raw: '12.10' }]),
      },
    });
    const missingRow = ds.formulations.find((f) => f.id === 'cardio-001');
    assert.equal(missingRow.price_excl_gst_inr, null);
    assert.equal(missingRow.price_status, 'missing_in_source');
    assert.equal(ds.meta.counts.priced_formulations, 4);
    assert.equal(ds.meta.counts.missing_price_formulations, 1);
  });
});

describe('Ingested NPPA dataset integrity (data/nppa)', () => {
  it('contains all 4 valid JSON artifacts with 100% serial continuity and zero-price protection', () => {
    for (const file of ['formulations.json', 'categories.json', 'sources.json', 'meta.json']) {
      assert.ok(fs.existsSync(path.join(dataDir, file)), `${file} must exist`);
    }

    const formulations = JSON.parse(fs.readFileSync(path.join(dataDir, 'formulations.json'), 'utf8'));
    const categories = JSON.parse(fs.readFileSync(path.join(dataDir, 'categories.json'), 'utf8'));
    const sources = JSON.parse(fs.readFileSync(path.join(dataDir, 'sources.json'), 'utf8'));
    const meta = JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8'));

    assert.equal(categories.length, 5);
    assert.equal(sources.length, 5);
    assert.equal(formulations.length, 267);
    assert.equal(meta.counts.formulations, 267);
    assert.equal(meta.counts.priced_formulations, 267);
    assert.equal(meta.counts.missing_price_formulations, 0);

    const expectedCounts = {
      'anti-cancer': 131,
      cardio: 66,
      'anti-diabetes': 11,
      'anti-hiv': 29,
      'anti-tb': 30,
    };

    for (const cat of categories) {
      assert.equal(cat.formulation_count, expectedCounts[cat.slug], `${cat.slug} count`);
      assert.equal(cat.listed_count_on_page, expectedCounts[cat.slug], `${cat.slug} listed count match`);
      assert.equal(cat.serial_contiguous, true, `${cat.slug} must have contiguous serials`);
      assert.equal(cat.serial_min, 1);
      assert.equal(cat.serial_max, expectedCounts[cat.slug]);
      assert.deepEqual(cat.missing_serials, []);
      assert.deepEqual(cat.duplicate_serials, []);
      assert.match(cat.source_sha256, /^[0-9a-f]{64}$/);
      assert.ok(cat.source_url.startsWith('https://nppa.gov.in/'));
      assert.equal(cat.as_on, 'March 2026');
    }

    const seenIds = new Set();
    for (const f of formulations) {
      assert.ok(!seenIds.has(f.id), `duplicate id ${f.id}`);
      seenIds.add(f.id);
      assert.equal(f.id, `${f.category}-${String(f.serial_no).padStart(3, '0')}`);
      assert.ok(f.formulation.length > 0);
      assert.ok(f.strength_dosage_form.length > 0);
      assert.ok(f.unit.length > 0);
      assert.notEqual(f.price_excl_gst_inr, 0, `${f.id} price must never be 0`);
      assert.ok(typeof f.price_excl_gst_inr === 'number' && f.price_excl_gst_inr > 0);
      assert.equal(f.price_status, 'published');
      assert.match(f.source_sha256, /^[0-9a-f]{64}$/);
      assert.equal(f.as_on, 'March 2026');
      assert.ok(f.page >= 2);
    }

    // Real PDF spot-checks including previous parser-gap rows
    const byId = new Map(formulations.map((f) => [f.id, f]));
    assert.equal(byId.get('anti-cancer-001').formulation, '5-Fluorouracil');
    assert.equal(byId.get('anti-cancer-001').price_excl_gst_inr, 2.09);
    assert.equal(byId.get('anti-cancer-002').price_excl_gst_inr, 5.38);
    assert.equal(byId.get('anti-cancer-003').price_excl_gst_inr, 338.98);
    assert.equal(byId.get('anti-cancer-131').formulation, 'Vinblastine');
    assert.equal(byId.get('anti-cancer-131').price_excl_gst_inr, 26.15);

    assert.equal(byId.get('cardio-001').formulation, 'Acetylsalicylic acid');
    assert.equal(byId.get('cardio-001').price_excl_gst_inr, 0.36);
    assert.equal(byId.get('cardio-005').formulation, 'Adenosine');
    assert.equal(byId.get('cardio-005').price_excl_gst_inr, 95.09);
    assert.equal(byId.get('cardio-006').price_excl_gst_inr, 11.79);
    assert.equal(byId.get('cardio-010').price_excl_gst_inr, 2.56);

    // Previously failing rows solved by rectangle-based PyMuPDF parser
    assert.equal(byId.get('anti-diabetes-010').formulation, 'Metformin');
    assert.equal(byId.get('anti-diabetes-010').strength_dosage_form, 'Modified release Tablet 1000mg');
    assert.equal(byId.get('anti-diabetes-010').price_excl_gst_inr, 4.15);

    assert.equal(byId.get('anti-hiv-015').formulation, 'Efavirenz');
    assert.equal(byId.get('anti-hiv-015').price_excl_gst_inr, 72.29);
    assert.equal(
      byId.get('anti-hiv-017').formulation,
      'TenofovirDisproxilFumarate (A) +Lamivudine(B)+Efavirenz(C)',
    );
    assert.equal(byId.get('anti-hiv-017').price_excl_gst_inr, 105.32);
    assert.equal(byId.get('anti-hiv-024').price_excl_gst_inr, 57.03);
    assert.equal(byId.get('anti-hiv-025').price_excl_gst_inr, 25.61);
    assert.equal(byId.get('anti-hiv-026').price_excl_gst_inr, 29.98);
    assert.equal(byId.get('anti-hiv-028').price_excl_gst_inr, 35.98);

    assert.equal(byId.get('anti-tb-003').formulation, 'Amikacin');
    assert.equal(byId.get('anti-tb-003').price_excl_gst_inr, 55.47);
    assert.equal(byId.get('anti-tb-027').dosage_form, 'Other');
    assert.equal(byId.get('anti-tb-027').price_excl_gst_inr, 3.62);

    assert.ok(meta.disclaimer.includes('excluding GST'));
    assert.ok(meta.scope.includes('935'));
    assert.equal(meta.copyright_policy_url, 'https://nppa.gov.in/en/copyrightpolicy');
  });
});
