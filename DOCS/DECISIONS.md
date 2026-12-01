# Decisions Log

Decisions for `india-nppa-api`. Written before the code that follows them.

## 2026-12-01 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-nppa-api\` (slug `india-nppa`), standalone git repo on `main`, matching sibling repos (`india-fssai-additives-api`, `india-nic-2025-api`, `india-gi-tags-api`, `india-petroleum-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.
- **Vercel routing & preset:** `vercel.json` pins `"framework": "vite"`, `"regions": ["bom1"]`, bundles `data/nppa/**` into `api/index.js`, and declares explicit page rewrites (`/docs`, `/playground`, `/status`, `/guides`, `/guides/:id`) with zero wildcard page catch-all (`portal-routing-config` compliant).
- **Live source verification:** Verified `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` shows `Last Updated On: 26 Nov 2026` and five therapeutic category PDFs (`anti-cancer`, `anti-diabetes`, `anti-hiv`, `anti-tb`, `cardio`).

## 2026-12-01 — Design & Data Contract Decisions (Stage 4a)

- **Authoritative Source & Copyright Compliance (`NIC / GoI Policy`):**
  - Primary ingestion source: `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` and its 5 linked therapeutic category PDFs (`anti-cancer`, `cardio`, `anti-diabetes`, `anti-hiv`, `anti-tb`).
  - Excluded by design: `nppaipdms.gov.in` / Pharma Sahi Daam (session-based, no published open reuse terms, carries private brand-level market prices) and un-reconciled Gazette S.O. Devanagari tables outside the 5 category PDFs.
  - License compliance (`https://nppa.gov.in/en/copyrightpolicy`): free reproduction in any format with accurate rendering, non-misleading context, and prominent attribution to `"National Pharmaceutical Pricing Authority (NPPA), Department of Pharmaceuticals, Ministry of Chemicals & Fertilizers, Government of India (nppa.gov.in)"`.
- **Coordinate PDF Extraction & Serial-Continuity Safety Gate (`ingest/`):**
  - `pdftotext -layout` scrambles slide-sized (`1152 x 648 pt`) NPPA PDF cells in content-stream order. Ingestion uses PyMuPDF (`pymupdf`) word-coordinate & table-geometry extraction (`page.get_text("words")` + row/column band clustering) to reconstruct each formulation row accurately.
  - Safety invariants:
    1. Every category PDF must be checked for serial continuity (`1..N` with zero unintended gaps/duplicates); footnotes are separated into category `footnotes` metadata.
    2. Missing or blank prices in the source PDF are stored strictly as `price_excl_gst_inr: null` with `price_status: "missing_in_source"` — **never `0`**, never negative, and never guessed.
    3. Every record carries `as_on`, `source_url`, and `source_sha256`.
- **Canonical Data Contract (`data/nppa/*.json`):**
  - Four committed JSON files: `data/nppa/formulations.json`, `data/nppa/categories.json`, `data/nppa/sources.json`, and `data/nppa/meta.json`.
  - Field `price_excl_gst_inr` (`number | null`) encodes GST exclusion directly in the key name (`INR excluding GST`).
- **Storage Choice (Committed Normalized JSON + In-Memory `Map` Indexes):**
  - Chosen over SQLite (`better-sqlite3`) and external DBs: ~260–270 formulations across 5 categories (~100 KB total JSON) load in `<5 ms`, require zero external DB or native ABI compilation on Vercel Serverless (`bom1`), and produce clear git diffs under the weekly GitHub Actions SHA-256 check (`ingest.yml`).
- **API Endpoints (`/v1`):**
  - `GET /`, `GET /health`: Service info, dataset counts, scope statement (5 lists vs ~935 total DPCO formulations), endpoints list, NPPA attribution & disclaimer, rate limit (`100 req / 15 min / IP per server instance`), `status: "operational"`.
  - `GET /v1/formulations`: Search & filter (`?q=`, `?category=`, `?form=`, `?priced=true|false`, `?min_price=`, `?max_price=`, `?limit=`, `?offset=`). Returns `400 INVALID_PARAM` on invalid numeric/boolean/array params and `404` listing valid values on unknown `category` or `form`.
  - `GET /v1/formulations/:id`: Lookup by deterministic ID (e.g. `cardio-005`), returning full record, `as_on`, `source_url`, `source_sha256`, and category provenance.
  - `GET /v1/categories`: All 5 therapeutic categories (`anti-cancer`, `cardio`, `anti-diabetes`, `anti-hiv`, `anti-tb`) with counts, `dosage_forms`, serial-continuity proof, `as_on`, `source_url`, and `source_sha256`.
  - `GET /v1/categories/:slug`: Single category detail (`404 UNKNOWN_CATEGORY` with valid slugs if unknown).
  - `GET /v1/sources`: Source PDF manifests (`url`, `listing_url`, `sha256`, `as_on`, `last_modified`, `pdf_created_at`, `fetched_at`, `pages`, `bytes`, `category`, `copyright_policy_url`), optionally filtered by `?category=`.
  - `GET /v1/meta`: Scope statement, attribution, disclaimer, counts, dosage forms, and `latest_fetched_at`.
- **Visual Identity (Clinical Pharmacopoeia & Statutory Price Gazette):**
  - Differentiated from `laafon.com`, `Pharma Sahi Daam`, and all sibling portals (`india-fssai-additives-api` chlorophyll/alabaster, `india-nic-2025-api` Prussian blueprint/teal, `india-gi-tags-api` handloom/indigo/terracotta, `india-petroleum-api` petrol green/burnt orange, `gst-hsn-sac-api` cobalt paper, `ev-charging-stations-api` dark amber, `calendar-api` dark).
  - Palette: Warm pharmacopoeia vellum canvas (`#FAF8F5`), crisp schedule card (`#FFFFFF`), recessed ledger header (`#F1ECE6`), deep zinc ink (`#18181B`), clinical graphite muted (`#52525B`), statutory burgundy-claret primary (`#7C1D3A`), apothecary slate-teal secondary (`#0F5257`), rust-amber caution (`#9A3412`) for missing-in-source prices & disclaimers, warm ledger hairline border (`#DDD6CE`).
  - Typography: `Newsreader` (editorial pharmacopoeia serif headings), `Public Sans` (body UI), `IBM Plex Mono` (`tabular-nums` INR prices, serial IDs, SHA-256 digests, JSON). Light-mode only, zero eyebrow labels, zero centered hero stack, zero emoji icons, max 120ms CSS transitions disabled under `prefers-reduced-motion`.
- **Manifest (`api.json`):** `deploy.portal_url`, `deploy.api_base_url`, `repo`, `routes`, and `submission.targets` stay `null` / `[]` until live deployment per `india-petroleum-api` convention so un-deployed guessed URLs are never probed.
- **Implementation Workflow Choice (Stage 4b/4c):** Executing via a `swarm` parallel build (`@ingest-data`, `@backend`, `@frontend`) using TDD (`superpowers:test-driven-development`) with an independent `@verifier` running quality gates and live protocol/browser verification before final `DOCS` sign-off.

## 2026-12-01 — Quality Gates & Verification Audit (Stage 4d & 4e)

- **Ingestion (`6e0010a`):** PyMuPDF outer cell-rectangle + span parser (`ingest/parse_nppa.py`) extracted **267 formulations** (`267` priced `> 0`, `0` missing, `0` skipped, `0` zero prices) across all 5 NPPA lists (`as_on: "March 2026"`, listing `Last Updated On: 26 Nov 2026`) with 100% `1..N` serial continuity: `anti-cancer` (`131/131`), `cardio` (`66/66`, including Aspirin 75 mg = `₹0.36`), `anti-diabetes` (`11/11`, serial 10 resolved), `anti-hiv` (`29/29`, serials 15/24/25/26/28 resolved), and `anti-tb` (`30/30`, all 5 un-numbered rows resolved). Live license verified at `https://nppa.gov.in/en/copyrightpolicy`.
- **Quality Gates (`§4d`) & Fix Cycle:**
  - Independent `@verifier` detected one live-server bug (`backend/src/app.js:87` `express.static` missing `redirect: false`, causing 301 `/docs` -> `/docs/`), fixed by `@backend` in `b97cd52` with a regression test.
  - Re-verification after `b97cd52`: `npm run verify` exited `0` (`17/17` ingest+backend tests across 6 suites, `3/3` Python unittest, `4/4` frontend tests, `1/1` dist build test, `verify:seo` `8 pages from the sitemap, 0 errors, 0 warnings`), `manifest.js validate`: `valid`, `real-data-gate`: `PASS (0 finding(s))`, `portal-routing-config`: `PASS`, `docs-route-parity`: `PASS`, `guide-claims`: `PASS`, `page-meta`: `PASS`, `sitemap`: `PASS`, `robots`: `PASS`, `no-ai-slop`: `PASS`, `no-ai-slop-writing`: `PASS`, `security-review`: `PASS`, `prod-bug-auditor`: `PASS`.
- **Live Runtime, PDF Spot-Check & Playwright (`§4e`):**
  - HTTP protocol probes verified keyless `200`, `Access-Control-Allow-Origin: *`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` on `/health`, `400 INVALID_PARAM`, `404 UNKNOWN_CATEGORY` / `NOT_FOUND` JSON on `/v1/*`, and `404` HTML on unknown portal paths.
  - Spot-checked 5 non-first rows directly against raw PDFs (`anti-cancer-045`, `cardio-025`, `anti-hiv-015`, `anti-diabetes-010`, `anti-tb-028`) with 100% match.
  - Headless Chromium Playwright verified all 6 portal routes on desktop (`1280x800`) and mobile (`390x844`) with `0px` horizontal overflow, `0` page/console errors, and working interactive search/category/playground/status flows.
- **Pending (Stage 5+):** Live deployment (Vercel), post-deploy `prod-site-auditor`, and `public-apis` PR submission (stopped at `prod-audit-passed` per `api-idea-scout` §5).

## 2026-12-01 — Live Deployment & `public-apis` Submission (Stage 5)

- **GitHub & CI:** Created public repo `https://github.com/shrinivas-sn/india-nppa-api`, pushed `main`, verified GitHub Actions `ci.yml` (`46608524447` & `46608863311`) **PASS**.
- **Vercel Production (`bom1`):** Deployed via `vercel --prod --yes` (`dpl_BzJVw2NLdd7uRAXV4YftAuVx9neJ`) to `https://india-nppa-api.vercel.app`.
- **Live Verification (`@verifier`):** `run-checks.js --stage production` **13/14 PASS** (only deferred `gsc-file` awaiting owner Search Console verification post-PR merge), `verify-seo.mjs --live https://india-nppa-api.vercel.app` (`0 errors, 0 warnings`), and live HTTP `prod-site-auditor` probes (`200`, `CORS *`, `nosniff`, `Cache-Control: no-store` on `/health`, `400`/`404` envelopes, real `404` on unknown portal paths) **PASS**.
- **`public-apis` Submission:** `run-checks.js --stage pre-pr --target public-apis/public-apis` **8/8 PASS**; opened PR [#9710](https://github.com/public-apis/public-apis/pull/9710) (`shrinivas-sn:add-india-nppa-api` -> `public-apis:master`).

## 2026-12-01 — NPPA Source Date Check (Task 2.3)

- Checked `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` (`Last Updated On: 26 Nov 2026`) and issued `HEAD` requests on all 5 linked category PDFs on 2026-12-01:
  - `anti-cancer`: `Last-Modified: Wed, 06 May 2026 09:48:09 GMT`, `ETag: "74ae7-651230fae51a6"`, `Content-Length: 477927` (`as_on: "March 2026"`)
  - `cardio`: `Last-Modified: Wed, 06 May 2026 06:20:02 GMT`, `ETag: "f82ff-65120276e6ca1"`, `Content-Length: 1016575` (`as_on: "March 2026"`)
  - `anti-diabetes`: `Last-Modified: Wed, 06 May 2026 10:13:30 GMT`, `ETag: "62121-651236a5cf6ba"`, `Content-Length: 401697` (`as_on: "March 2026"`)
  - `anti-hiv`: `Last-Modified: Wed, 06 May 2026 10:13:14 GMT`, `ETag: "5a09b-65123696e11e1"`, `Content-Length: 368795` (`as_on: "March 2026"`)
  - `anti-tb`: `Last-Modified: Wed, 06 May 2026 09:48:17 GMT`, `ETag: "58901-651231031e97b"`, `Content-Length: 362753` (`as_on: "March 2026"`)
- All 5 URLs, ETags, byte lengths, and `Last-Modified` timestamps match `/v1/sources` identically. No newer PDFs exist on NPPA; `as_on: "March 2026"` is current.



