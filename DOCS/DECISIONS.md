# Decisions Log

Decisions for `india-nppa-api`. Written before the code that follows them.

## 2026-12-01 — Scaffold & Hub Conventions

- **Project location:** `E:\OSC\api-projects\projects\india-nppa-api\` (slug `india-nppa`), standalone git repo on `main`, matching sibling repos (`india-fssai-additives-api`, `india-nic-2025-api`, `india-gi-tags-api`, `india-petroleum-api`) inside the consolidated `E:\OSC\api-projects\` hub.
- **Tech stack:** Node.js >=22 + Express 5 (`"type": "module"`), `cors`, `express-rate-limit`, React 18 + Vite 5 + `react-router-dom@^6.28.0` per `CONVENTIONS.md` and `SEO-AND-INDEXING-GUIDE.md`.
- **Vercel routing & preset:** `vercel.json` pins `"framework": "vite"`, `"regions": ["bom1"]`, bundles `data/nppa/**` into `api/index.js`, and declares explicit page rewrites (`/docs`, `/playground`, `/status`, `/guides`, `/guides/:id`) with zero wildcard page catch-all (`portal-routing-config` compliant).
- **Live source verification:** Verified `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist` shows `Last Updated On: 26 Nov 2026` and five therapeutic category PDFs (`anti-cancer`, `anti-diabetes`, `anti-hiv`, `anti-tb`, `cardio`).
