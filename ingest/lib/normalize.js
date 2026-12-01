/**
 * Normalization, validation, and dataset assembly utilities for NPPA ceiling price data.
 */

export const LISTING_URL = 'https://nppa.gov.in/en/therapeuticcategorywiseceilingpricelist';
export const COPYRIGHT_POLICY_URL = 'https://nppa.gov.in/en/copyrightpolicy';
export const AUTHORITY =
  'National Pharmaceutical Pricing Authority (NPPA), Department of Pharmaceuticals, Ministry of Chemicals & Fertilizers, Government of India';
export const ATTRIBUTION =
  'Source: National Pharmaceutical Pricing Authority (NPPA), Government of India (nppa.gov.in) — Therapeutic Category Wise Ceiling Price List under DPCO 2013. Reproduced free of charge without modification of meaning under the NPPA Copyright Policy.';
export const DISCLAIMER =
  'Ceiling prices are in INR excluding GST (DPCO 2013) as published by NPPA for scheduled formulations and are provided for informational reference only. This API is not medical, clinical, or legal advice; verify active notifications on nppa.gov.in.';
export const SCOPE =
  'Covers the five therapeutic category ceiling price PDFs published on nppa.gov.in (Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, Anti-TB), which are a subset of the roughly 935 DPCO 2013 scheduled formulations (the remainder appear in Gazette S.O. notifications).';

export const CATEGORY_SPECS = [
  {
    slug: 'anti-cancer',
    label: 'Anti-Cancer',
    title: 'NPPA Therapeutic Category Wise Ceiling Price List — Anti-Cancer Formulations',
    defaultUrl: 'https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-anti-cancer-e3f335bfae6294a35741b326d91a26a5.pdf',
    urlPattern: /anti-cancer/i,
    labelPattern: /anti[\s-]*cancer/i,
  },
  {
    slug: 'cardio',
    label: 'Cardio',
    title: 'NPPA Therapeutic Category Wise Ceiling Price List — Cardio-Vascular Formulations',
    defaultUrl: 'https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-cardio-ea1e3eda2076b6367cf9a9685da62f95.pdf',
    urlPattern: /cardio/i,
    labelPattern: /cardio/i,
  },
  {
    slug: 'anti-diabetes',
    label: 'Anti-Diabetes',
    title: 'NPPA Therapeutic Category Wise Ceiling Price List — Anti-Diabetes Formulations',
    defaultUrl: 'https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-anti-diabetes-a2491c25ce7e20c9200884e1f92cf68a.pdf',
    urlPattern: /anti-diabet/i,
    labelPattern: /anti[\s-]*diabet/i,
  },
  {
    slug: 'anti-hiv',
    label: 'Anti-HIV',
    title: 'NPPA Therapeutic Category Wise Ceiling Price List — Anti-HIV Formulations',
    defaultUrl: 'https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-anti-hiv-834be8c8fdb7b0dce18e87266ca05512.pdf',
    urlPattern: /anti-hiv/i,
    labelPattern: /anti[\s-]*hiv/i,
  },
  {
    slug: 'anti-tb',
    label: 'Anti-TB',
    title: 'NPPA Therapeutic Category Wise Ceiling Price List — Anti-TB Formulations',
    defaultUrl: 'https://nppa.gov.in/storage/uploads/pdf/2845-fb-posts-anti-tb-4767550580d2ed15f1877932bd47e39a.pdf',
    urlPattern: /anti-tb/i,
    labelPattern: /anti[\s-]*tb/i,
  },
];

export function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

export function normalizeAsOn(raw) {
  const s = cleanText(raw);
  if (!s) return null;
  const stripped = s.replace(/^\*?\s*as\s+on\s+/i, '').replace(/,/g, '').replace(/\s+/g, ' ').trim();
  return stripped || null;
}

export function normalizeDosageForm(strengthDosageForm) {
  const s = cleanText(strengthDosageForm);
  if (!s) return 'Other';
  if (/powder\s*for\s*(?:i\.?v\.?\s*)?injection/i.test(s)) return 'Powder for Injection';
  if (/solution\s*for\s*injection|^solution\b/i.test(s)) return 'Solution';
  if (/oral\s*liquid/i.test(s)) return 'Oral Liquid';
  if (/\binhaler\b/i.test(s)) return 'Inhaler';
  if (/\bdrops?\b/i.test(s)) return 'Drops';
  if (/\b(?:gel|ointment|cream)\b/i.test(s)) return 'Gel/Ointment/Cream';
  if (/\b(?:implant|patch)\b/i.test(s)) return 'Implant/Patch';
  if (/\btablet\b|coatedTablet|Tablet\d/i.test(s)) return 'Tablet';
  if (/\bcapsule\b|Capsule\d/i.test(s)) return 'Capsule';
  if (/\binjection\b|Injection\d/i.test(s)) return 'Injection';
  return 'Other';
}

export function parseCeilingPrice(raw) {
  if (raw === null || raw === undefined) {
    return { price_excl_gst_inr: null, price_status: 'missing_in_source', price_raw: null };
  }
  const verbatim = cleanText(raw);
  if (!verbatim) {
    return { price_excl_gst_inr: null, price_status: 'missing_in_source', price_raw: null };
  }
  const numericCandidate = verbatim.replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(numericCandidate)) {
    return { price_excl_gst_inr: null, price_status: 'missing_in_source', price_raw: verbatim };
  }
  const parsed = Math.round(Number.parseFloat(numericCandidate) * 100) / 100;
  // Safety invariant: NEVER store 0 for a missing or unparsed price.
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { price_excl_gst_inr: null, price_status: 'missing_in_source', price_raw: verbatim };
  }
  return { price_excl_gst_inr: parsed, price_status: 'published', price_raw: verbatim };
}

export function checkSerialContinuity(serials) {
  if (!serials.length) {
    return {
      serial_min: 0,
      serial_max: 0,
      serial_contiguous: false,
      missing_serials: [],
      duplicate_serials: [],
    };
  }
  const counts = new Map();
  for (const n of serials) {
    counts.set(n, (counts.get(n) || 0) + 1);
  }
  const min = Math.min(...serials);
  const max = Math.max(...serials);
  const missing = [];
  for (let i = 1; i <= max; i++) {
    if (!counts.has(i)) missing.push(i);
  }
  const duplicates = [...counts.entries()]
    .filter(([, cnt]) => cnt > 1)
    .map(([num]) => num)
    .sort((a, b) => a - b);
  return {
    serial_min: min,
    serial_max: max,
    serial_contiguous: min === 1 && missing.length === 0 && duplicates.length === 0 && serials.length === max,
    missing_serials: missing,
    duplicate_serials: duplicates,
  };
}

export function parseListingHtml(html) {
  const updatedMatch = html.match(/Last\s+Updated\s+On:\s*([^<\n]+)/i);
  const listingUpdatedOn = updatedMatch ? cleanText(updatedMatch[1]) : null;

  const discovered = new Map();
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  for (const match of html.matchAll(rowRegex)) {
    const rowHtml = match[1];
    const hrefMatch = rowHtml.match(/href=["']([^"']+\.pdf[^"']*)["']/i);
    if (!hrefMatch) continue;
    const url = hrefMatch[1].trim();
    const rowText = cleanText(rowHtml.replace(/<[^>]+>/g, ' '));
    const countMatch = rowText.match(/^\d+\s+(\d+)\s+/);
    const listedCount = countMatch ? Number.parseInt(countMatch[1], 10) : null;

    for (const spec of CATEGORY_SPECS) {
      if (spec.urlPattern.test(url) || spec.labelPattern.test(rowText)) {
        discovered.set(spec.slug, { url, listedCount, rowText });
        break;
      }
    }
  }

  return { listingUpdatedOn, discovered };
}

export function buildDataset({ categoryPayloads, listingUpdatedOn, fetchedAt }) {
  const formulations = [];
  const categories = [];
  const sources = [];
  const allDosageForms = new Set();

  for (const spec of CATEGORY_SPECS) {
    const payload = categoryPayloads[spec.slug];
    if (!payload) {
      throw new Error(`Missing parsed payload for category: ${spec.slug}`);
    }
    const asOn = normalizeAsOn(payload.raw.as_on_raw) || 'March 2026';
    const sortedRows = [...payload.raw.rows].sort((a, b) => a.serial_no - b.serial_no);
    const continuity = checkSerialContinuity(sortedRows.map((r) => r.serial_no));

    const catDosageForms = new Set();
    let pricedCount = 0;
    let missingPriceCount = 0;

    for (const row of sortedRows) {
      const formulation = cleanText(row.formulation);
      const strengthDosageForm = cleanText(row.strength_dosage_form);
      const unit = cleanText(row.unit);
      if (!formulation || !strengthDosageForm || !unit) {
        throw new Error(`Empty required text field in ${spec.slug} serial ${row.serial_no}`);
      }
      const dosageForm = normalizeDosageForm(strengthDosageForm);
      const priceInfo = parseCeilingPrice(row.price_raw);
      if (priceInfo.price_excl_gst_inr !== null) {
        pricedCount += 1;
      } else {
        missingPriceCount += 1;
      }

      catDosageForms.add(dosageForm);
      allDosageForms.add(dosageForm);

      formulations.push({
        id: `${spec.slug}-${String(row.serial_no).padStart(3, '0')}`,
        serial_no: row.serial_no,
        category: spec.slug,
        category_label: spec.label,
        formulation,
        strength_dosage_form: strengthDosageForm,
        dosage_form: dosageForm,
        unit,
        price_excl_gst_inr: priceInfo.price_excl_gst_inr,
        price_status: priceInfo.price_status,
        price_raw: priceInfo.price_raw,
        as_on: asOn,
        source_url: payload.source.url,
        source_sha256: payload.source.sha256,
        page: row.page,
      });
    }

    categories.push({
      slug: spec.slug,
      label: spec.label,
      listed_count_on_page: payload.listedCount ?? null,
      formulation_count: sortedRows.length,
      priced_count: pricedCount,
      missing_price_count: missingPriceCount,
      serial_min: continuity.serial_min,
      serial_max: continuity.serial_max,
      serial_contiguous: continuity.serial_contiguous,
      missing_serials: continuity.missing_serials,
      duplicate_serials: continuity.duplicate_serials,
      footnotes: payload.raw.footnotes || [],
      dosage_forms: [...catDosageForms].sort(),
      as_on: asOn,
      source_url: payload.source.url,
      source_sha256: payload.source.sha256,
      pdf_pages: payload.raw.pages,
      pdf_bytes: payload.source.bytes,
    });

    sources.push({
      id: `nppa-${spec.slug}`,
      kind: 'category_pdf',
      category: spec.slug,
      title: spec.title,
      authority: AUTHORITY,
      url: payload.source.url,
      listing_url: LISTING_URL,
      copyright_policy_url: COPYRIGHT_POLICY_URL,
      sha256: payload.source.sha256,
      bytes: payload.source.bytes,
      pages: payload.raw.pages,
      last_modified: payload.source.lastModified ?? null,
      etag: payload.source.etag ?? null,
      pdf_created_at: payload.raw.pdf_created_at ?? null,
      as_on: asOn,
      listing_updated_on: listingUpdatedOn ?? null,
      fetched_at: fetchedAt,
    });
  }

  const pricedFormulations = formulations.filter((f) => f.price_excl_gst_inr !== null).length;
  const missingPriceFormulations = formulations.length - pricedFormulations;

  const meta = {
    dataset: 'india-nppa-ceiling-prices',
    scope: SCOPE,
    authority: AUTHORITY,
    listing_url: LISTING_URL,
    listing_updated_on: listingUpdatedOn ?? null,
    copyright_policy_url: COPYRIGHT_POLICY_URL,
    attribution: ATTRIBUTION,
    disclaimer: DISCLAIMER,
    price_unit: 'INR excluding GST',
    fetched_at: fetchedAt,
    counts: {
      categories: categories.length,
      formulations: formulations.length,
      priced_formulations: pricedFormulations,
      missing_price_formulations: missingPriceFormulations,
      sources: sources.length,
    },
    dosage_forms: [...allDosageForms].sort(),
  };

  return { formulations, categories, sources, meta };
}
