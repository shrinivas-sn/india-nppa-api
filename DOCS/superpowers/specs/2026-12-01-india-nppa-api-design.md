# Design Spec: India Drug Ceiling Prices (NPPA) API

Date: 2026-12-01
Status: Approved (autonomous pipeline per `api-idea-scout` §4)
Research basis: `DOCS/RESEARCH.md`

## 1. Problem & Goal

Provide a free, keyless, CORS-enabled REST API and interactive developer portal for India's official **National Pharmaceutical Pricing Authority (NPPA)** Therapeutic Category Wise Ceiling Price Lists under **DPCO 2013** (`Anti-Cancer`, `Cardio`, `Anti-Diabetes`, `Anti-HIV`, and `Anti-TB`). Health-tech apps, pharmacy inventory tools, hospital procurement portals, and price-transparency tools need machine-readable legal ceiling prices (`INR excluding GST`) per formulation, strength, dosage form, and pricing unit, whereas NPPA currently publishes only slide-sized PDFs whose content-stream text order scrambles columns under `pdftotext -layout`.

**Explicit v1 Scope Boundary:** v1 covers the five official NPPA Therapeutic Category Wise Ceiling Price PDFs published at `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` (~263+ formulations across 5 categories). It does **not** cover the remaining ~670 scheduled formulations that exist only in scattered Gazette S.O. notifications, nor does it scrape brand-level private MRPs from `nppaipdms.gov.in` (Pharma Sahi Daam).

## 2. Data Model & Coordinate PDF Ingestion Architecture

- **Authoritative NPPA Source (`https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist`):**
  - Five PDFs (`anti-cancer`, `cardio`, `anti-diabetes`, `anti-hiv`, `anti-tb`), verified live (`Last Updated On: 26 Nov 2026`).
  - Copyright policy (`https://nppa.gov.in/en/copyrightpolicy`): NIC / Government of India open reproduction policy permitting free reproduction in any format with accurate rendering, non-misleading context, and prominent attribution.
- **PyMuPDF Coordinate Extraction (`ingest/`):**
  - Slide-sized PDFs (`1152 x 648 pt`) store table cells out of logical row order in the PDF content stream. Ingestion uses PyMuPDF (`pymupdf`) word bounding boxes (`page.get_text("words")`) and table geometry to reconstruct each row (`Serial No.`, `Formulation`, `Strength / Dosage Form`, `Unit`, `Ceiling Price (Rs, excl. GST)`).
  - **Safety Invariants:**
    1. **Serial continuity:** Every category list must pass a `1..N` serial continuity check (no unintended missing or duplicate serials; table footnotes are extracted separately into `categories[].footnotes`).
    2. **Zero-price prohibition:** Missing or blank price cells in the source PDF (such as Aspirin 75 mg if unpriced in the source sheet) must be stored as `price_excl_gst_inr: null` with `price_status: "missing_in_source"` — **never `0`**, never negative, and never guessed.
    3. **Provenance on every record:** Every formulation carries `as_on`, `source_url`, and `source_sha256`.
- **Normalized Data Files (`data/nppa/`):**
  - `data/nppa/formulations.json`: Array of normalized formulation records (`id`, `serial_no`, `category`, `category_label`, `formulation`, `strength_dosage_form`, `dosage_form`, `unit`, `price_excl_gst_inr`, `price_status`, `price_raw`, `as_on`, `source_url`, `source_sha256`, `page`).
  - `data/nppa/categories.json`: Array of the 5 therapeutic categories (`slug`, `label`, `listed_count_on_page`, `formulation_count`, `priced_count`, `missing_price_count`, `serial_min`, `serial_max`, `serial_contiguous`, `missing_serials`, `duplicate_serials`, `footnotes`, `dosage_forms`, `as_on`, `source_url`, `source_sha256`, `pdf_pages`, `pdf_bytes`).
  - `data/nppa/sources.json`: Array of the 5 PDF source manifests (`id`, `kind`, `category`, `title`, `authority`, `url`, `listing_url`, `copyright_policy_url`, `sha256`, `bytes`, `pages`, `last_modified`, `etag`, `pdf_created_at`, `as_on`, `listing_updated_on`, `fetched_at`).
  - `data/nppa/meta.json`: Top-level `dataset`, `scope`, `authority`, `listing_url`, `listing_updated_on`, `copyright_policy_url`, `attribution`, `disclaimer`, `price_unit`, `fetched_at`, `counts`, `dosage_forms`.
- **Storage Choice:** Committed normalized JSON loaded into in-memory `Map` indexes (`<5 ms` startup, zero external DB, zero native ABI dependencies on Vercel Serverless `bom1`, clean git diffs on weekly `ingest.yml` runs).

## 3. HTTP API Contract (`/v1`)

All responses follow `CONVENTIONS.md`:
- Success: `{ "success": true, "data": ..., "meta": { ..., "attribution": "...", "disclaimer": "...", "latest_fetched_at": "..." } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`
- Rate limit: `express-rate-limit`, `100` req / `15` min / IP per server instance (`429 RATE_LIMITED`), `app.set('trust proxy', 1)`, `cors({ origin: '*' })`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` on `429`/`500` and `/health`.
- Routes:
  - `GET /`, `GET /health`: Service info, dataset counts, scope summary, endpoints list, NPPA attribution & disclaimer, rate limit, `status: "operational"`.
  - `GET /v1/formulations`: Search & filter (`?q=`, `?category=`, `?form=`, `?priced=true|false`, `?min_price=`, `?max_price=`, `?limit=`, `?offset=`). Invalid array/numeric/boolean params return `400 INVALID_PARAM`; unknown `?category=` or `?form=` returns `404` listing valid values.
  - `GET /v1/formulations/:id`: Lookup single formulation (e.g. `cardio-005`), returning full record plus category provenance (`404 NOT_FOUND` if unknown).
  - `GET /v1/categories`: All 5 therapeutic categories (`anti-cancer`, `cardio`, `anti-diabetes`, `anti-hiv`, `anti-tb`) with counts, dosage forms, serial-continuity proof, `as_on`, `source_url`, `source_sha256`.
  - `GET /v1/categories/:slug`: Single category detail (`404 UNKNOWN_CATEGORY` listing valid slugs if unknown).
  - `GET /v1/sources`: Source PDF manifests (`?category=` filter supported; `404 UNKNOWN_CATEGORY` if unknown).
  - `GET /v1/meta`: Provenance, scope boundary, copyright attribution, disclaimer, counts, dosage forms, `latest_fetched_at`.
  - Unknown `/v1` or `/v1/*` paths: always JSON `404 NOT_FOUND`, never HTML.

## 4. Portal, Visual Identity & SEO Architecture

- **Visual Identity (Clinical Pharmacopoeia & Statutory Price Gazette):**
  - Differentiated from `laafon.com`, `Pharma Sahi Daam`, and all sibling portals (`india-fssai-additives-api`, `india-nic-2025-api`, `india-gi-tags-api`, `india-petroleum-api`, `gst-hsn-sac-api`, `ev-charging-stations-api`, `calendar-api`).
  - Palette: `#FAF8F5` warm pharmacopoeia vellum canvas, `#FFFFFF` schedule cards, `#F1ECE6` recessed ledger headers, `#18181B` deep zinc ink, `#52525B` clinical graphite muted text, `#7C1D3A` statutory burgundy-claret primary, `#0F5257` apothecary slate-teal secondary accent, `#9A3412` rust-amber caution for missing-in-source price badges and GST/legal disclaimers, `#DDD6CE` warm ledger hairline borders.
  - Typography: `Newsreader` (headings), `Public Sans` (body), `IBM Plex Mono` (`tabular-nums` INR prices, serial IDs, SHA-256 hashes, JSON). Light-mode only, zero eyebrow labels, zero centered hero stack, zero emoji icons, max 120ms CSS transitions disabled under `prefers-reduced-motion`.
- **Pages (`react-router-dom@^6.28.0`):**
  - `/` (`HomePage`): Left-aligned header + interactive **NPPA Ceiling Price Schedule Lookup** (search by formulation/strength, filter by therapeutic category & dosage form, tabular INR excl. GST prices with explicit `"Unavailable in source"` state for `null` prices — never `₹0.00`), 5-category statutory summary strip, and NPPA attribution + disclaimer.
  - `/playground` (`PlaygroundPage`): Live `/v1` request explorer using `CustomSelect`, `JsonViewer`, `CodeSnippet` (with relative-path sanitization and `AbortController` cleanup).
  - `/docs` (`DocsPage`): Endpoint reference matching backend routes, query parameters, error codes, rate limit, scope statement, and NPPA attribution.
  - `/guides` & `/guides/:id` (`GuidesPage`): 3 fact-checked guides with counts computed from `data/nppa/*.json` (How NPPA Ceiling Prices & GST Exclusion Work; Understanding the 5 Therapeutic Categories & Serial Continuity; Handling Missing Source Prices Safely Without Zero-Coercion).
  - `/status` (`StatusPage`): Live `/health` + `/v1/meta` + `/v1/sources` probe via `StatusBadge`, source PDF SHA-256 digests, and `as_on` dates.
  - `404.html` (`NotFoundPage`): Real 404 (`noindex`, no canonical).
- **SEO & Hosting (`vercel.json`):** `framework: "vite"`, `regions: ["bom1"]`, explicit page rewrites (zero wildcard page catch-all), `prerender.mjs` generating `dist/**/index.html`, `dist/404.html`, `og-image.png`, `sitemap.xml`, `robots.txt`, and `verify-seo.mjs` passing with `0 errors, 0 warnings`.
