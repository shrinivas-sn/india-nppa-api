import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const meta = JSON.parse(fs.readFileSync(path.join(frontendDir, '..', 'data', 'nppa', 'meta.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const c = meta.counts;

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #FAF8F5;
        color: #18181B;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 46px 54px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background:
          linear-gradient(180deg, #FAF8F5 0%, #F4EFE8 100%);
        border: 2px solid #DDD6CE;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1.5px solid #DDD6CE;
        padding-bottom: 18px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 22px;
        font-weight: 700;
        color: #18181B;
      }
      .seal {
        padding: 6px 12px;
        border-radius: 5px;
        background: #7C1D3A;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #FAF8F5;
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .badge {
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 600;
        color: #0F5257;
        border: 1.5px solid #0F5257;
        padding: 6px 14px;
        border-radius: 4px;
        background: #FFFFFF;
      }
      .main {
        display: grid;
        grid-template-columns: 1.12fr 0.88fr;
        gap: 38px;
        align-items: center;
      }
      h1 {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 46px;
        line-height: 1.1;
        color: #18181B;
        margin-bottom: 16px;
        letter-spacing: -0.015em;
      }
      p {
        font-size: 21px;
        line-height: 1.45;
        color: #52525B;
      }
      .ledger-card {
        background: #FFFFFF;
        border: 1.5px solid #DDD6CE;
        border-radius: 6px;
        padding: 22px 24px;
      }
      .ledger-title {
        font-family: Consolas, monospace;
        font-size: 13.5px;
        color: #7C1D3A;
        margin-bottom: 14px;
        font-weight: 700;
      }
      .ledger-row {
        display: flex;
        justify-content: space-between;
        padding: 9px 0;
        border-top: 1px solid #EBE4DC;
        font-size: 16.5px;
      }
      .ledger-row strong {
        font-family: Consolas, monospace;
        color: #18181B;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1.5px solid #DDD6CE;
        padding-top: 16px;
        font-size: 15.5px;
        color: #52525B;
      }
      .mono {
        font-family: Consolas, monospace;
        color: #7C1D3A;
        font-weight: 600;
      }
    </style>
  </head>
  <body>
    <div class="frame">
      <div class="top">
        <div class="brand">
          <span class="seal">DPCO 2013</span>
          <span>India Drug Ceiling Prices (NPPA) API</span>
        </div>
        <div class="badge">KEYLESS • CORS * • INR EXCL. GST</div>
      </div>

      <div class="main">
        <div>
          <h1>Statutory Drug Ceiling Prices Under DPCO 2013</h1>
          <p>Look up ${c.formulations} NPPA scheduled formulations across ${c.categories} therapeutic categories with PDF SHA-256 provenance.</p>
        </div>

        <div class="ledger-card">
          <div class="ledger-title">GET /v1/formulations/cardio-005 • March 2026</div>
          <div class="ledger-row"><span>Therapeutic Categories</span><strong>${c.categories} Lists</strong></div>
          <div class="ledger-row"><span>Scheduled Formulations</span><strong>${c.formulations}</strong></div>
          <div class="ledger-row"><span>Adenosine Injection 3mg/mL</span><strong>₹95.09 / 1 ML</strong></div>
          <div class="ledger-row"><span>Amlodipine Tablet 5mg</span><strong>₹2.56 / 1 Tab</strong></div>
          <div class="ledger-row"><span>Missing Source Prices</span><strong>${c.missing_price_formulations} (null-safe)</strong></div>
        </div>
      </div>

      <div class="footer">
        <span>Source: National Pharmaceutical Pricing Authority (nppa.gov.in) • Updated ${meta.listing_updated_on}</span>
        <span class="mono">/v1/formulations • /v1/categories • /v1/sources</span>
      </div>
    </div>
  </body>
</html>`;

await fs.promises.mkdir(publicDir, { recursive: true });
await fs.promises.writeFile(tempHtml, html);

try {
  execFileSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${outPng}`,
      `file:///${tempHtml.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  const stat = await fs.promises.stat(outPng);
  console.log(`[og-image] Generated ${outPng} (${(stat.size / 1024).toFixed(1)} KB)`);
} finally {
  await fs.promises.rm(tempHtml, { force: true });
}
