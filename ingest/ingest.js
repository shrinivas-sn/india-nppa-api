import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORY_SPECS,
  LISTING_URL,
  buildDataset,
  parseListingHtml,
} from './lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USER_AGENT = 'india-nppa-api-ingest/1.0';

function findPython() {
  if (process.env.PYTHON_BIN && fs.existsSync(process.env.PYTHON_BIN)) return process.env.PYTHON_BIN;
  const candidates = [
    path.join(rootDir, 'ingest', '.venv', 'Scripts', 'python.exe'),
    path.join(rootDir, 'ingest', '.venv', 'bin', 'python'),
    'C:\\Users\\Dell\\.gemini\\antigravity-cli\\brain\\397fadae-8158-4db9-861f-adcb0a1a5c48\\scratch\\.venv\\Scripts\\python.exe',
    'python',
    'python3',
  ];
  for (const c of candidates) {
    if (c.includes(path.sep) ? fs.existsSync(c) : true) {
      try {
        execFileSync(c, ['-c', 'import pymupdf'], { stdio: 'pipe' });
        return c;
      } catch {
        // try next
      }
    }
  }
  throw new Error('No Python interpreter with pymupdf installed found. Set PYTHON_BIN or install ingest/requirements.txt.');
}

function parseArgs(argv) {
  const out = { rawDir: null, outDir: path.join(rootDir, 'data', 'nppa'), checkOnly: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw-dir' && argv[i + 1]) out.rawDir = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) out.outDir = path.resolve(argv[++i]);
    else if (argv[i] === '--check-only') out.checkOnly = true;
  }
  return out;
}

async function fetchListingMetadata() {
  const res = await fetch(LISTING_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`GET ${LISTING_URL} returned HTTP ${res.status}`);
  const html = await res.text();
  return parseListingHtml(html);
}

async function resolveSources({ rawDir, outDir }) {
  if (rawDir) {
    const existingSourcesPath = path.join(outDir, 'sources.json');
    const existingByCat = new Map();
    if (fs.existsSync(existingSourcesPath)) {
      for (const s of JSON.parse(fs.readFileSync(existingSourcesPath, 'utf8'))) {
        existingByCat.set(s.category, s);
      }
    }
    const manifestPath = path.join(rawDir, 'manifest.json');
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
    const listingUpdatedOn = manifest?.listing_updated_on || '26 Nov 2026';

    const resolved = {};
    for (const spec of CATEGORY_SPECS) {
      const pdfPath = path.join(rawDir, `${spec.slug}.pdf`);
      if (!fs.existsSync(pdfPath)) {
        throw new Error(`Missing ${spec.slug}.pdf in --raw-dir ${rawDir}`);
      }
      const buf = fs.readFileSync(pdfPath);
      const mEntry = manifest?.categories?.[spec.slug];
      const existing = existingByCat.get(spec.slug);
      resolved[spec.slug] = {
        pdfPath,
        listedCount: mEntry?.listed_count_on_page ?? null,
        source: {
          url: mEntry?.url || existing?.url || spec.defaultUrl,
          bytes: buf.length,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          lastModified: mEntry?.last_modified ?? existing?.last_modified ?? null,
          etag: mEntry?.etag ?? existing?.etag ?? null,
        },
      };
    }
    return { listingUpdatedOn, resolved };
  }

  const { listingUpdatedOn, discovered } = await fetchListingMetadata();
  const cacheDir = path.join(rootDir, 'ingest', 'raw');
  fs.mkdirSync(cacheDir, { recursive: true });

  const resolved = {};
  const manifestCategories = {};
  for (const spec of CATEGORY_SPECS) {
    const info = discovered.get(spec.slug);
    const url = info?.url || spec.defaultUrl;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const pdfPath = path.join(cacheDir, `${spec.slug}.pdf`);
    fs.writeFileSync(pdfPath, buf);

    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const lastModified = res.headers.get('last-modified') || null;
    const etag = res.headers.get('etag') || null;
    resolved[spec.slug] = {
      pdfPath,
      listedCount: info?.listedCount ?? null,
      source: {
        url,
        bytes: buf.length,
        sha256,
        lastModified,
        etag,
      },
    };
    manifestCategories[spec.slug] = {
      url,
      listed_count_on_page: info?.listedCount ?? null,
      bytes: buf.length,
      sha256,
      last_modified: lastModified,
      etag,
    };
  }

  fs.writeFileSync(
    path.join(cacheDir, 'manifest.json'),
    `${JSON.stringify({ listing_updated_on: listingUpdatedOn, categories: manifestCategories }, null, 2)}\n`,
    'utf8',
  );

  return { listingUpdatedOn, resolved };
}

async function checkOnly(outDir) {
  const sourcesPath = path.join(outDir, 'sources.json');
  const existing = fs.existsSync(sourcesPath) ? JSON.parse(fs.readFileSync(sourcesPath, 'utf8')) : [];
  const existingByCat = new Map(existing.map((s) => [s.category, s]));
  const { listingUpdatedOn, discovered } = await fetchListingMetadata();

  const checks = [];
  let unchanged = existing.length === CATEGORY_SPECS.length;

  for (const spec of CATEGORY_SPECS) {
    const url = discovered.get(spec.slug)?.url || spec.defaultUrl;
    const head = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': USER_AGENT } });
    if (!head.ok) throw new Error(`HEAD ${url} returned HTTP ${head.status}`);
    const remoteLm = head.headers.get('last-modified') || null;
    const remoteEtag = head.headers.get('etag') || null;
    const prev = existingByCat.get(spec.slug);
    const same =
      Boolean(prev) &&
      prev.url === url &&
      prev.last_modified === remoteLm &&
      prev.etag === remoteEtag;
    if (!same) unchanged = false;
    checks.push({
      category: spec.slug,
      url,
      unchanged: same,
      remote_last_modified: remoteLm,
      remote_etag: remoteEtag,
    });
  }

  console.log(JSON.stringify({ unchanged, listing_updated_on: listingUpdatedOn, checks }, null, 2));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.checkOnly) {
    await checkOnly(args.outDir);
    return;
  }

  const { listingUpdatedOn, resolved } = await resolveSources(args);
  const python = findPython();
  const parserScript = path.join(rootDir, 'ingest', 'parse_nppa.py');
  const categoryPayloads = {};

  for (const spec of CATEGORY_SPECS) {
    const item = resolved[spec.slug];
    const tmpJson = path.join(rootDir, 'ingest', `.tmp-${spec.slug}.json`);
    try {
      execFileSync(python, [parserScript, item.pdfPath, tmpJson], { stdio: 'inherit' });
      const raw = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
      categoryPayloads[spec.slug] = {
        listedCount: item.listedCount,
        source: item.source,
        raw,
      };
    } finally {
      fs.rmSync(tmpJson, { force: true });
    }
  }

  const fetchedAt = new Date().toISOString();
  const dataset = buildDataset({ categoryPayloads, listingUpdatedOn, fetchedAt });

  // Enforce serial continuity and non-zero prices before writing
  for (const cat of dataset.categories) {
    if (!cat.serial_contiguous) {
      throw new Error(
        `Serial continuity check failed for ${cat.slug}: missing=${JSON.stringify(cat.missing_serials)}, dups=${JSON.stringify(cat.duplicate_serials)}`,
      );
    }
    if (cat.listed_count_on_page !== null && cat.formulation_count !== cat.listed_count_on_page) {
      throw new Error(
        `Count mismatch for ${cat.slug}: parsed ${cat.formulation_count} != listed ${cat.listed_count_on_page}`,
      );
    }
  }
  for (const f of dataset.formulations) {
    if (f.price_excl_gst_inr === 0) {
      throw new Error(`Zero price detected on ${f.id} — forbidden by safety rule`);
    }
  }

  fs.mkdirSync(args.outDir, { recursive: true });
  const writeJson = (name, value) =>
    fs.writeFileSync(path.join(args.outDir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');

  writeJson('formulations.json', dataset.formulations);
  writeJson('categories.json', dataset.categories);
  writeJson('sources.json', dataset.sources);
  writeJson('meta.json', dataset.meta);

  console.log('[ingest] Wrote NPPA dataset:', JSON.stringify(dataset.meta.counts));
}

main().catch((err) => {
  console.error('[ingest] Failed:', err);
  process.exit(1);
});
