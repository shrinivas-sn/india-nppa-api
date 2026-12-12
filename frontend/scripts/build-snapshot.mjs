import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(frontendDir, '..', 'data', 'nppa');
const outPath = path.join(frontendDir, 'src', 'generated', 'snapshot.json');

const [meta, categories, sources, formulations] = await Promise.all([
  fs.readFile(path.join(dataDir, 'meta.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'categories.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'sources.json'), 'utf8').then(JSON.parse),
  fs.readFile(path.join(dataDir, 'formulations.json'), 'utf8').then(JSON.parse),
]);

const pinnedIds = new Set([
  'anti-cancer-001',
  'anti-cancer-002',
  'anti-cancer-003',
  'cardio-001',
  'cardio-005',
  'cardio-006',
  'cardio-010',
  'anti-diabetes-001',
  'anti-hiv-001',
  'anti-tb-001',
]);

const selected = new Map();
for (const cat of categories) {
  let count = 0;
  for (const item of formulations) {
    if (item.category === cat.slug && count < 8) {
      selected.set(item.id, item);
      count += 1;
    }
  }
}

for (const item of formulations) {
  if (pinnedIds.has(item.id) || item.price_excl_gst_inr === null) {
    selected.set(item.id, item);
  }
}

const featuredFormulations = [...selected.values()];
const sampleDetail = formulations.find((item) => item.id === 'cardio-005') || featuredFormulations[0] || null;

const snapshot = {
  meta,
  categories,
  sources,
  featured_formulations: featuredFormulations,
  sample_detail: sampleDetail,
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);

const fullList = {
  meta: {
    listing_updated_on: meta.listing_updated_on,
    attribution: meta.attribution,
    price_unit: meta.price_unit,
    fetched_at: meta.fetched_at,
    counts: meta.counts,
  },
  categories: categories.map((c) => ({
    slug: c.slug,
    label: c.label,
    formulation_count: c.formulation_count,
    as_on: c.as_on,
  })),
  formulations: formulations.map((f) => ({
    id: f.id,
    serial_no: f.serial_no,
    category: f.category,
    category_label: f.category_label,
    formulation: f.formulation,
    strength_dosage_form: f.strength_dosage_form,
    dosage_form: f.dosage_form,
    unit: f.unit,
    price_excl_gst_inr: f.price_excl_gst_inr,
    price_status: f.price_status,
    as_on: f.as_on,
  })),
};

await fs.writeFile(
  path.join(frontendDir, 'src', 'generated', 'nppa-price-list.json'),
  `${JSON.stringify(fullList, null, 2)}\n`,
);
console.log(
  `[snapshot] Wrote ${categories.length} categories, ${sources.length} sources, ${featuredFormulations.length} featured formulations (${meta.counts.formulations} total).`,
);
