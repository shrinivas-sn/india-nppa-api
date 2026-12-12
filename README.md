# India Drug Ceiling Prices (NPPA) API

Free, keyless REST API and developer portal for India's official **National Pharmaceutical Pricing Authority (NPPA)** Therapeutic Category Wise Ceiling Price Lists under **DPCO 2013** (`Anti-Cancer`, `Cardio`, `Anti-Diabetes`, `Anti-HIV`, and `Anti-TB`).

> **Scope & Safety Notice:** v1 covers the five official NPPA Therapeutic Category Wise Ceiling Price PDFs published at `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` (not all ~935 DPCO 2013 scheduled formulations scattered across individual Gazette S.O. notifications). All ceiling prices are **maximum retail prices in INR excluding GST** (`price_excl_gst_inr`). A missing or unparsed price in the source PDF is represented as `null` (`price_status: "missing_in_source"`), never `0`. Not medical, clinical, or legal advice.

## Data Source & Attribution

- **Authority:** [National Pharmaceutical Pricing Authority (NPPA)](https://nppa.gov.in/), Department of Pharmaceuticals, Ministry of Chemicals & Fertilizers, Government of India.
- **Listing Page:** `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist`
- **Copyright Policy:** `https://nppa.gov.in/en/copyrightpolicy` (NIC/Government of India open reproduction policy — free reproduction in any format with accurate rendering, non-misleading context, and prominent source attribution).

## Endpoints (`/v1`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` (and `/`) | Service health, dataset counts, scope summary, endpoints list, NPPA attribution |
| `GET` | `/v1/formulations` | Search & filter scheduled formulations (`?q=`, `?category=`, `?form=`, `?priced=true\|false`, `?min_price=`, `?max_price=`, `?limit=`, `?offset=`) |
| `GET` | `/v1/formulations/:id` | Single formulation record by deterministic ID (e.g. `cardio-005`) with source PDF URL, SHA-256, and `as_on` |
| `GET` | `/v1/categories` | All 5 therapeutic categories (`anti-cancer`, `cardio`, `anti-diabetes`, `anti-hiv`, `anti-tb`) with counts and serial-continuity proof |
| `GET` | `/v1/categories/:slug` | Single therapeutic category metadata, dosage forms, footnotes, and source PDF provenance |
| `GET` | `/v1/sources` | Source PDF manifests (`url`, `sha256`, `as_on`, `pages`, `bytes`, `fetched_at`, `copyright_policy_url`) |
| `GET` | `/v1/meta` | Dataset coverage, scope limits, disclaimer, SHA-256 summary, and attribution |

## Development & Verification

```bash
npm install
npm test
npm run test:frontend
npm run build
npm --prefix frontend run test:build
npm --prefix frontend run verify:seo
```

To re-ingest the five NPPA therapeutic PDFs via PyMuPDF coordinate extraction:

```bash
pip install -r ingest/requirements.txt
npm run ingest
```

## Licence

Code: MIT (see LICENSE). Data: NIC / Government of India Copyright Policy (nppa.gov.in/en/copyrightpolicy): free reproduction in any format with accurate rendering, non-misleading context, and prominent source attribution

Attribution: Source: National Pharmaceutical Pricing Authority (NPPA), Government of India (nppa.gov.in) — Therapeutic Category Wise Ceiling Price List under DPCO 2013. Reproduced free of charge without modification of meaning under the NPPA Copyright Policy.

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-nppa-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-nppa-api.vercel.app/about#more-apis).
<!-- identity:end -->
