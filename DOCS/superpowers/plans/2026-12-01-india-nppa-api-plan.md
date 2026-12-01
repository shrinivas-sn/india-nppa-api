# India Drug Ceiling Prices (NPPA) API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `india-nppa-api` PyMuPDF coordinate ingestion pipeline, Express 5 `/v1` REST API backend, and React 18 + Vite 5 SSG developer portal per `DOCS/superpowers/specs/2026-12-01-india-nppa-api-design.md`.

**Architecture:** Python (`pymupdf`) word-coordinate parser (`ingest/`) extracts the 5 NPPA Therapeutic Category Wise Ceiling Price PDFs into normalized JSON under `data/nppa/`. Node 22 + Express 5 loads those JSON files into `Map` indexes (`backend/src/nppa-service.js`) behind `/v1` routes (`backend/src/app.js`). A React 18 + Vite 5 portal (`frontend/`) prerenders all pages, `404.html`, `og-image.png`, `sitemap.xml`, and `robots.txt`.

**Tech Stack:** Python 3.13 + PyMuPDF (`ingest/`), Node.js >=22 + Express 5 + `cors` + `express-rate-limit` (`backend/`, `api/`), React 18 + Vite 5 + `react-router-dom@^6.28.0` (`frontend/`).

**Spec:** `DOCS/superpowers/specs/2026-12-01-india-nppa-api-design.md`

## Global Constraints

- Follow `api-projects/CONVENTIONS.md` (`/v1` prefix, `{ success, data, meta }` / `{ success, error }` envelopes, CORS `*`, 100 req/15 min/IP rate limit, 400 on invalid params, 404 with valid list on unknown enum-like params).
- Follow `DOCS/SEO-AND-INDEXING-GUIDE.md` (`react-router-dom@^6.28.0`, SSG prerender + `404.html`, `sitemap.xml`, `robots.txt`, `vercel.json` with `"framework": "vite"` and zero wildcard page catch-all).
- Carry NPPA attribution (`https://nppa.gov.in/en/copyrightpolicy`), preserve `as_on`, `source_url`, `source_sha256`, and `price_excl_gst_inr`, NEVER convert missing prices to `0` (`null` + `price_status: "missing_in_source"`), and state the 5-category v1 scope limit in `/v1/meta`, `/docs`, and `README.md`.
- Light-mode only Clinical Pharmacopoeia & Gazette Ledger palette (`#FAF8F5` vellum canvas, `#7C1D3A` statutory burgundy-claret primary, `#0F5257` apothecary slate-teal, `#9A3412` caution amber, `Newsreader` + `Public Sans` + `IBM Plex Mono`), zero eyebrow labels.

---

### Task 1: PyMuPDF Coordinate Ingestion Pipeline (`@ingest-data`)
**Files:**
- Create: `ingest/requirements.txt`, `ingest/parse_nppa_pdfs.py`, `ingest/ingest.js`
- Create: `ingest/test/ingest.test.js`
- Output: `data/nppa/formulations.json`, `data/nppa/categories.json`, `data/nppa/sources.json`, `data/nppa/meta.json`

- [ ] Write unit and regression tests in `ingest/test/ingest.test.js` covering real NPPA PDF row extraction (including Adenosine 3mg/mL `95.09`, Amiodarone 200mg `11.79`, Amlodipine 5mg `2.56`, 5-Fluorouracil 250mg/5ml `2.09`, missing-price `null` handling without `0`, and `1..N` serial continuity across all 5 categories).
- [ ] Implement `ingest/parse_nppa_pdfs.py` (PyMuPDF coordinate extraction fixing anti-diabetes serial 10, anti-HIV serials 15/24/25/26/28, anti-TB 5 un-numbered rows, and reconciling anti-cancer & cardio) and `ingest/ingest.js` (live download / `--raw-dir` / `--check-only`, SHA-256 digests, contract-compliant JSON emission).
- [ ] Run `npm run ingest` and `node --test ingest/test/ingest.test.js` -> PASS.

### Task 2: Express 5 Service & `/v1` API Backend
**Files:**
- Create: `backend/src/nppa-service.js`
- Create: `backend/src/app.js`
- Create: `backend/src/index.js`
- Create: `backend/test/api.test.js`

- [ ] Write failing API integration tests in `backend/test/api.test.js` covering:
  - `GET /` and `GET /health` (`200`, CORS `*`, `Cache-Control: no-store` on `/health`, counts, scope summary, attribution, disclaimer).
  - `GET /v1/formulations` (`?q=`, `?category=`, `?form=`, `?priced=true|false`, `?min_price=`, `?max_price=`, `?limit=`, `?offset=`; `400 INVALID_PARAM` on bad query/array/price range; `404` with valid values on unknown `category` or `form`).
  - `GET /v1/formulations/:id` (`cardio-005`, `anti-cancer-001`, `404 NOT_FOUND`).
  - `GET /v1/categories` and `GET /v1/categories/:slug` (`anti-cancer`, `cardio`, etc., `404 UNKNOWN_CATEGORY` with valid slugs).
  - `GET /v1/sources` (`?category=`, SHA-256 digests, `as_on`, `copyright_policy_url`).
  - `GET /v1/meta` (scope boundary, disclaimer, counts, `latest_fetched_at`).
  - `GET /v1` and `GET /v1/does-not-exist` returning JSON `404`, never HTML.
- [ ] Implement `NppaService` (`backend/src/nppa-service.js`), `createApp` (`backend/src/app.js`), and `backend/src/index.js`.
- [ ] Run `npm test` -> PASS.
- [ ] Commit backend + tests.

### Task 3: Frontend Portal with Clinical Pharmacopoeia Design & SSG/SEO
**Files:**
- Create: `frontend/package.json`, `frontend/index.html`, `frontend/vite.config.js`
- Create: `frontend/scripts/build-snapshot.mjs`, `frontend/scripts/og-image.mjs`, `frontend/scripts/prerender.mjs`, `frontend/scripts/site-url.mjs`, `frontend/scripts/verify-seo.mjs`
- Create: `frontend/scripts/snapshot.test.mjs`, `frontend/scripts/ssr.test.mjs`, `frontend/scripts/after-build/dist.test.mjs`, `frontend/src/content/guides.test.mjs`
- Create: `frontend/src/content/site.js`, `frontend/src/content/pageMeta.js`, `frontend/src/content/guidesData.js`
- Create: `frontend/src/lib/site.jsx`, `frontend/src/components/{Navbar,Footer,JsonViewer,CodeSnippet,StatusBadge,CustomSelect,ErrorBoundary}.jsx`
- Create: `frontend/src/pages/{HomePage,PlaygroundPage,DocsPage,GuidesPage,StatusPage,NotFoundPage}.jsx`
- Create: `frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/index.css`
- Update: `README.md` (with verified dataset counts)

- [ ] Install frontend dependencies (`react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `vite@^5.4.11`, `@vitejs/plugin-react@^4.3.4`), write `snapshot.test.mjs`, `ssr.test.mjs`, `guides.test.mjs`, `dist.test.mjs`, and `verify-seo.mjs`.
- [ ] Implement Clinical Pharmacopoeia & Gazette Ledger design system (`#FAF8F5`, `#7C1D3A`, `#0F5257`, `#9A3412`, `Newsreader` + `Public Sans` + `IBM Plex Mono`), components, all 6 routes, `build-snapshot.mjs`, `og-image.mjs`, `prerender.mjs`, and `README.md`.
- [ ] Run `npm run verify` (`npm test && npm run test:frontend && npm run build && npm --prefix frontend run test:build && npm --prefix frontend run verify:seo`) -> PASS (`0 errors, 0 warnings`).
- [ ] Commit frontend + README updates.

### Task 4: Quality Gates, Real-Data Gate & Runtime Verification (§4d & §4e)
- [ ] Run `manifest.js validate`, `portal-routing-config`, `real-data-gate.js`, `no-ai-slop` audit, `no-ai-slop-writing` audit, `code-reviewer`/`security` audit, and `prod-bug-auditor`. Fix any findings and re-verify (max 2 attempts per gate, logged in `DOCS/DECISIONS.md`).
- [ ] Start live local Express server serving `frontend/dist` + `/v1/*`; run HTTP `curl` protocol probes (`200`, `CORS=*`, no auth, JSON 404 on `/v1/*`, HTML 404 on unknown portal paths) and Playwright headless Chromium verification across desktop (`1280x800`) and mobile (`390x844`) for all routes and golden interactive paths (search, category filter, missing-price badge display, Playground query).
- [ ] Update `E:\OSC\api-projects\IDEA-LOG.md` Status -> `prod-audit-passed` (stop before live deploy/external PR per §5).
