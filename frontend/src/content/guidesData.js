import snapshot from '../generated/snapshot.json' with { type: 'json' };

const counts = snapshot.meta.counts;

export const GUIDES = [
  {
    id: 'nppa-ceiling-prices-and-gst-exclusion',
    title: 'How NPPA DPCO 2013 Ceiling Prices and GST Exclusion Work',
    seoTitle: 'NPPA Ceiling Prices & GST Exclusion — India NPPA API',
    summary: `How the ${counts.formulations} scheduled formulations under DPCO 2013 report statutory INR prices excluding GST, and what falls outside v1 scope.`,
    readTime: '5 min read',
    category: 'Pricing & Tax',
    date: '2026-12-01',
    keywords: ['NPPA ceiling price', 'DPCO 2013', 'INR excluding GST', 'India drug price API'],
    sections: [
      {
        heading: 'What Ceiling Price (Excluding GST) Means',
        content: `Every formulation record in this API represents a statutory maximum price fixed by the National Pharmaceutical Pricing Authority (NPPA) under the Drugs (Prices Control) Order, 2013. For example, Adenosine Injection 3mg/mL (cardio-005) carries price_excl_gst_inr: 95.09 for 1 ML, and Amlodipine Tablet 5mg (cardio-010) carries price_excl_gst_inr: 2.56 for 1 Tablet, both as on March 2026. Retailers apply applicable Goods and Services Tax (GST) over the ceiling price when billing consumers.`,
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations/cardio-005"',
      },
      {
        heading: 'Explicit Scope Boundaries (What This API Does Not Provide)',
        content: `This API covers the five published NPPA Therapeutic Category Wise Ceiling Price PDFs (${counts.formulations} formulations total) and does not include full ~935 DPCO 2013 scheduled formulations outside the five published Therapeutic Category Wise Ceiling Price PDFs (Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, Anti-TB). It also excludes private brand-level MRP data from Pharma Sahi Daam (nppaipdms.gov.in), which lists commercial brand prices rather than generic statutory ceilings. This API never provides clinical dosing, prescribing guidance, or GST-inclusive retail billing calculations (prices are ceiling prices excluding GST).`,
        code: 'curl "https://india-nppa-api.vercel.app/v1/meta"',
      },
      {
        heading: 'Carrying Attribution and As-On Dates in Downstream Apps',
        content:
          'Under the NPPA Copyright Policy (nppa.gov.in/en/copyrightpolicy), reproduction requires accurate rendering, non-misleading context, and prominent source attribution. Every /v1 formulation response embeds as_on, source_url, and source_sha256 alongside meta.attribution and meta.disclaimer so compliance tools never strip statutory context.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations?category=cardio&limit=10"',
      },
    ],
  },
  {
    id: 'five-therapeutic-categories-and-serial-continuity',
    title: 'The Five NPPA Therapeutic Categories and Serial Continuity',
    seoTitle: 'Five Therapeutic Categories & Serials — India NPPA API',
    summary: `Inspecting all ${counts.categories} therapeutic categories (Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, Anti-TB), dosage forms, and 1..N serial continuity.`,
    readTime: '5 min read',
    category: 'Data Architecture',
    date: '2026-12-01',
    keywords: ['NPPA therapeutic categories', 'PyMuPDF coordinate extraction', 'India essential medicines'],
    sections: [
      {
        heading: 'Why Coordinate Extraction Replaces Plain Text Order',
        content:
          'NPPA publishes its five therapeutic lists as slide-sized PDFs (1152 x 648 pt) whose content streams store table cells out of logical row order. Running pdftotext -layout scrambles strengths and prices across rows. Our ingestion pipeline uses PyMuPDF bounding-box coordinates to pair each serial number, formulation name, strength, pricing unit, and ceiling price accurately.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/categories"',
      },
      {
        heading: 'Serial Continuity Across All 267 Formulations',
        content: `Every category list in /v1/categories reports serial_min, serial_max, serial_contiguous, missing_serials, and duplicate_serials. Across the March 2026 PDFs, all five categories pass 1..N continuity: Anti-Cancer (131), Cardio (66), Anti-Diabetes (11), Anti-HIV (29), and Anti-TB (30), yielding ${counts.formulations} verified formulations.`,
        code: 'curl "https://india-nppa-api.vercel.app/v1/categories/anti-cancer"',
      },
      {
        heading: 'Filtering by Category and Dosage Form',
        content:
          'Each record normalizes strength_dosage_form into standard dosage_form facets (Tablet, Injection, Capsule, Powder for Injection, Oral Liquid, Solution, Other). Combine ?category= and ?form= on /v1/formulations to narrow down procurement or formulary audits.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/sources"',
      },
    ],
  },
  {
    id: 'null-safe-missing-price-handling',
    title: 'Handling Missing Source Prices Safely Without Zero-Coercion',
    seoTitle: 'Null-Safe Missing Price Handling — India NPPA API',
    summary: `Why ceiling price APIs must emit null and price_status: "missing_in_source" instead of 0, and how to audit PDF SHA-256 provenance.`,
    readTime: '4 min read',
    category: 'Safety & Integrity',
    date: '2026-12-01',
    keywords: ['null price safety', 'NPPA SHA-256 provenance', 'pharma billing safety'],
    sections: [
      {
        heading: 'Zero-Price Prohibition in Drug Price APIs',
        content: `In pharmacy billing or procurement software, coercing a blank PDF cell to 0 looks like a free medicine or triggers false overcharge alerts. By contract, any unpriced or blank row in an NPPA PDF must be stored as price_excl_gst_inr: null with price_status: "missing_in_source" and never 0. In the current March 2026 dataset, ${counts.priced_formulations} of ${counts.formulations} formulations have published positive prices and ${counts.missing_price_formulations} are missing_in_source.`,
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations?priced=false"',
      },
      {
        heading: 'Verifying Source PDF Digests Before Syncing',
        content:
          'NPPA updates lists on an event-driven schedule (annual WPI revisions effective 1 April plus interim DPCO amendments). Call /v1/sources to compare each category PDF SHA-256 digest, byte count, and Last-Modified header against your cached edition before updating downstream tables.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations/anti-cancer-001"',
      },
      {
        heading: 'Checking Price Ranges and Rendering Null States',
        content:
          'Always check record.price_excl_gst_inr !== null before calling .toFixed(2) or computing unit costs. When price_excl_gst_inr is null, display "Unavailable in source" alongside the NPPA source_url and never substitute 0.00.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations?priced=true&limit=5"',
      },
    ],
  },
  {
    id: 'nppa-vs-dpco',
    title: 'NPPA and DPCO 2013: The Authority and the Order',
    seoTitle: 'NPPA vs DPCO: What Is the Difference?',
    summary: `How NPPA (the statutory regulator) administers DPCO 2013 (the price control order), and how ${counts.formulations} scheduled ceiling prices across ${counts.categories} lists appear in /v1/meta.`,
    readTime: '4 min read',
    category: 'Regulation & Scope',
    date: '2026-12-12',
    keywords: ['NPPA vs DPCO', 'DPCO 2013', 'National Pharmaceutical Pricing Authority', 'India drug ceiling price'],
    sections: [
      {
        heading: 'NPPA is the regulator; DPCO 2013 is the legal order',
        content:
          'The National Pharmaceutical Pricing Authority (NPPA, https://www.nppa.gov.in/en, checked 12/12/2026) is an independent government body under the Department of Pharmaceuticals, Ministry of Chemicals & Fertilizers. The Drugs (Prices Control) Order, 2013 (DPCO 2013) is the statutory order issued under Section 3 of the Essential Commodities Act, 1955—NPPA is the authority that administers and enforces DPCO 2013.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/meta"',
      },
      {
        heading: 'How DPCO 2013 sets ceiling prices and monitors non-scheduled drugs',
        content:
          'Under DPCO 2013 (https://www.nppa.gov.in/en, checked 12/12/2026), scheduled formulations linked to Schedule I (aligned with the National List of Essential Medicines, NLEM) follow market-based ceiling pricing calculated from brands with 1% or more market share, whereas non-scheduled drugs are monitored for annual price increases. Under Paragraph 19 of DPCO 2013, NPPA can also fix retail or ceiling prices of drugs or medical devices in public interest, and enforce recovery of overcharged amounts.',
        code: 'curl "https://india-nppa-api.vercel.app/v1/categories"',
      },
      {
        heading: 'How NPPA and DPCO 2013 map to this API',
        content: `Every response from GET /v1/meta reports authority (NPPA), legal order context (DPCO 2013 ceiling prices excluding GST), listing_url (https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist), and listing_updated_on (${snapshot.meta.listing_updated_on}), indexing ${counts.formulations} formulations across ${counts.categories} published therapeutic-category lists.`,
        code: 'curl "https://india-nppa-api.vercel.app/v1/formulations?limit=5"',
      },
    ],
  },
];
