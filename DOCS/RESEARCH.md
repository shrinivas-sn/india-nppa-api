# Candidate: India Drug Ceiling Prices (NPPA) API

Date: 2026-10-22
Researched by: api-idea-scout (discovery mode). Area: health and drug pricing.
Gathering by haiku-helper; every decisive value below was re-checked by hand with curl and pdftotext (marked **verified**).

## Idea

A keyless REST API for the ceiling price (Rs per unit) of every price-controlled "scheduled formulation"
under DPCO 2013, searchable by drug name, strength, dosage form and therapeutic category, with the
notification (S.O. number) and effective date on every record. Problem it solves: health, pharmacy and
price-comparison apps need the legal maximum price, and today they get it from PDFs or a consumer search box.

## Gates

- dedupe-gate: `ask-user` (none 0.68, jan-aushadhi 0.32). Judged distinct: Jan Aushadhi was rejected on the PMBI
  product list (All Rights Reserved); this idea's source is a different body (NPPA) and a different dataset (legal price caps).
- prescreen-gate: `ask-user`, criteria 1, 2, 5 all unsure (advisory; the research below resolves them).

## Data source

- Authority: National Pharmaceutical Pricing Authority, `https://nppa.gov.in/en` (**verified** live, HTTP 200).
  The old host `nppaindia.nic.in` no longer resolves (**verified**, curl exit 000), so older links and tutorials are dead.
- Files on the site (all PDF, **verified** links):
  - Compendium of Prices 2022: `https://nppa.gov.in/storage/uploads/pdf/Compendium-Prices-2022pdf-464b22085495ff4e3f8700c0e00cf45d.pdf`
    (31 pages, created 22 Sep 2022, has a text layer, 239 KB of text).
  - Therapeutic Category Wise Ceiling Price List, five PDFs (anti-cancer, anti-diabetes, anti-HIV, anti-TB, cardio), page
    `https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist`, "Last Updated On: 21 Oct 2026". The cardio PDF
    was created 6 May 2026, 8 pages, footnote "*As on March, 2026".
  - Gazette orders (S.O. notifications) on `https://nppa.gov.in/en/drugspricescontrolorder2013` and the year pages; the newest listed
    is "13th DPCO 2013 Amendment dated 30.06.2026". Gazette PDFs have English tables but broken Devanagari text mapping.
  - A web tool, `https://nppa.gov.in/en/search_medicine_price` (JavaScript app, no documented API, not tested for an open backend).
- Format: **PDF only.** No CSV, XLSX or JSON download exists on the pages opened.

## Real records pulled (research step 6)

From the 2022 Compendium (**verified**, `pdftotext -layout`):

| Record | Where |
|---|---|
| Paracetamol, Injection 25 mg/ml, 1 ml, Rs 1.63, S.O. 1499(E) of 30.03.2022 | compendium line 156, serial 2.1.5 |
| Diclofenac, Tablet 50 mg, 1 Tablet, Rs 2.13 | compendium line 152, serial 2.1.2 |
| Ibuprofen, Capsule 50 mg, 1 Capsule, Rs 0.68, S.O. 1499(E) | compendium lines 153-154, serial 2.1.3 |

**Problem found:** in the extracted text the columns drift. S.O. numbers and dates sit on rows above or below the price they
belong to, and multi-line names split. In the 2026 cardio list the order of cells is scrambled, for example "Amlodipine Tablet 80mg 1 Tablet 5.58"
sits between 40 mg and 20 mg rows with no strength order; row 1 (aspirin 75 mg) has no price at all. A parser would produce
wrong prices for some rows. For a price-cap API that is a correctness failure, not cosmetic.

## License findings (criterion 1)

`https://nppa.gov.in/en/copyrightpolicy` (**verified**, the standard NIC policy):
> "Material featured on this site may be reproduced free of charge in any format or media without requiring specific permission. This is subject to the material being reproduced accurately and not being used in a derogatory manner or in a misleading context. Where the material is being published or issued to others, the source must be prominently acknowledged. However, the permission to reproduce this material does not extend to any material on this site, which is explicitly identified as being the copyright of a third party."

Gazette notifications are Government of India publications on the same host. Criterion 1: **pass**, with an accuracy-and-attribution
condition (carry S.O. number and date, never alter meaning).

## Duplication check (criterion 2)

- Live public-apis README (fetched 2026-10-22, 2,696 lines): zero hits for NPPA, DPCO or Indian drug price. Drug entries are US/UK/EU
  (DailyMed, openFDA, RxNorm, NHS). No open or merged PR matches "NPPA" or "drug price India" (`gh search prs`).
- GitHub: `gh search repos nppa` returns nothing; three small analysis repos (price-gap EDA, an offline agent) are not APIs.
- india-rx-mcp (PyPI, MIT, v0.1.1, 25 May 2026): a local MCP server that scrapes CDSCO and NPPA, using the 2022 Compendium. Not a hosted REST API, stale data.
- laafon.com: commercial website with a table and CSV button for 935 formulations (byline 29 Mar 2026). Not a keyless API.
- Pharma Sahi Daam and NPPA's own price search: consumer web and app tools, no developer API found.

Criterion 2: **pass.** The gap is real: no keyless, current, hosted, machine-readable source.

## Update cadence (criterion 3)

Evidence of the pattern: WPI-linked annual revision effective 1 Apr 2026 (order of 25 Mar 2026, +0.64956%); consolidated list dated 27 May 2026
(laafon, secondary); 13th DPCO amendment 30 Jun 2026 (**verified** on NPPA); S.O. 4776(E) of 27 Aug 2026 (press, secondary). It is event-driven
and irregular, not a clean daily/weekly feed. Weekly polling of the orders page would work, but a new order can change prices for individual packs
(for example the meropenem and IV-fluid revisions). Criterion 3: **unconfirmed** (irregular, no published schedule).

## Scope sketch (criterion 4)

Endpoints: `/v1/formulations?q=&category=&form=`, `/v1/formulations/{id}`, `/v1/categories`, `/v1/orders` (S.O. provenance), `/v1/meta`.
About 935 scheduled formulations (July 2026 parliamentary reply, secondary). Size is within calendar-api range.
The blocker is data, not scope: the only machine-readable route is PDF tables whose text order is unreliable, plus a chain of later orders
that modify 2022 prices. Criterion 4: **unconfirmed** (no source file yet yields trustworthy rows for the current list).

## Public-apis fit (criterion 5)

Keyless, HTTPS, CORS and a working root route are all achievable (ingestion needs no key). Criterion 5: **pass**.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | pass (NIC copyright policy, quoted) |
| 2 | Not already well-served | pass (no keyless hosted API; MCP and websites only) |
| 3 | Sane update cadence | unconfirmed (event-driven, no schedule) |
| 4 | Buildable v1 scope | unconfirmed (current prices only in PDFs with scrambled cell order) |
| 5 | Awesome-list fit | pass |

## Verdict: caution

The best of this batch: the only candidate whose licence is clear and whose gap is real. It is not a `go` because step 6 did not
reach the current list in a form that can be trusted. Resolve before any build:
1. Ask NPPA (or the Department of Pharmaceuticals) for the ceiling-price list as a structured file, or test whether the
   `search_medicine_price` tool has an open JSON backend (not tested).
2. If PDF is the only route, run the `generate-adapter` tiers, parse the gazette S.O. tables by column position, and cross-check
   every row against the 2022 Compendium and against the S.O. number in the same row. Any row that does not reconcile is dropped, never guessed.
3. Health data rule from `CONTRIBUTION-READINESS.md`: carry the S.O. number and effective date on every price; never turn an unknown price into zero.

---

## Resolution 2026-10-22: verdict go, scoped to the five NPPA category lists

The unconfirmed items above were worked through by hand.

### The "scrambled text" was an extraction artifact

The category PDFs are slide-sized (1152 x 648 pt) with a real text layer. `pdftotext -layout` returns cells in content-stream order, which scrambles them. Reading word coordinates with PyMuPDF (`page.get_text("words")`) and assigning each word to the price cell nearest on the vertical axis rebuilds the table. Real rows from the cardio list ("*As on March, 2026", PDF created 6 May 2026), **verified**:

| # | Formulation | Strength / form | Unit | Ceiling price (Rs, excl. GST) |
|---|---|---|---|---|
| 5 | Adenosine | Injection 3mg/mL | 1 ML | 95.09 |
| 6 | Amiodarone | Tablet 200mg | 1 Tablet | 11.79 |
| 10 | Amlodipine | Tablet 5mg | 1 Tablet | 2.56 |

From the anti-cancer list: 5-Fluorouracil Injection 250 mg/5 ml, 1 ml, Rs 2.09; 6-Mercaptopurine Tablet 50mg, 1 Tablet, Rs 5.38; Actinomycin D Powder for Injection 0.5mg, 1 Vial, Rs 338.98.

### Parser validation on all five files (serial numbers printed in the lists are the check)

| List | Pages | Rows parsed | Serial numbers | Result |
|---|---|---|---|---|
| Anti-cancer | 15 | 131 | 1 to 130, none missing, none duplicated, 1 footnote row | clean |
| Cardio | 8 | 66 | 1 to 66, none missing | clean |
| Anti-diabetes | 3 | 11 | serial 10 missing | needs fixing |
| Anti-HIV | 5 | 25 | serials 15, 24, 25, 26, 28 missing | needs fixing |
| Anti-TB | 5 | 30 | 5 rows without a serial | needs fixing |

Total 263 rows; 196 (cancer + cardio) already reconcile. The serial-continuity test is the safety net: a list is only published when every serial 1..N appears exactly once and each row has exactly one price.

### Scope and the other criteria

- Coverage: the five lists NPPA publishes are a subset of the roughly 935 scheduled formulations (the rest sit only in gazette S.O. notifications). v1 must say so in `meta`. This is a scope statement, not a reason to wait.
- The search tool `https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine` is a session-based form app on a different host with no robots.txt and no terms page (404). It is not used: scraping it would not be covered by the nppa.gov.in copyright text and would copy brand-level market prices that belong to private companies.
- Cadence (criterion 3): annual WPI-linked revision effective 1 April under the DPCO (the 2026 order was dated 25 Mar 2026), plus ad hoc amendments (13th amendment dated 30 Jun 2026, **verified**). The category page showed "Last Updated On: 21 Oct 2026". A weekly check of the five file URLs and their SHA-256 detects a new edition. **Pass** (published annual schedule plus observed pattern).
- Criterion 4: **pass** for the scoped v1 (196 verified rows now, 263 after the three lists pass their check).

### Scorecard (final)

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | pass (NIC copyright policy, quoted above) |
| 2 | Not already well-served | pass |
| 3 | Sane update cadence | pass (annual revision, weekly hash check) |
| 4 | Buildable v1 scope | pass (scoped to the five category lists; two clean now) |
| 5 | Awesome-list fit | pass |

### Verdict: go (scoped v1)

Safe-build rules: every record carries `as_on` (March 2026), the source file URL and SHA-256; prices are "ceiling price excluding GST"; a missing or unparsed price is never shown as zero; the API says it is not medical or legal advice; the parser ships with test fixtures cut from these real rows.
