import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDataDir = fileURLToPath(new URL('../../data/nppa', import.meta.url));

export const DISCLAIMER_FALLBACK =
  'Ceiling prices are in INR excluding GST per NPPA DPCO 2013 notifications. Informational reference only; not medical, clinical, or legal advice.';

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function assertScalar(val, name) {
  if (Array.isArray(val) || (val !== null && typeof val === 'object')) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a single scalar value.`);
  }
  return typeof val === 'string' ? val.trim() : val;
}

function parseBoolParam(raw, name) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return null;
  const low = String(val).toLowerCase();
  if (low === 'true' || low === '1') return true;
  if (low === 'false' || low === '0') return false;
  throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be 'true' or 'false'.`);
}

function parseIntRange(raw, name, { min, max, fallback }) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return fallback;
  if (!/^-?\d+$/.test(String(val))) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be an integer between ${min} and ${max}.`);
  }
  const num = Number.parseInt(val, 10);
  if (num < min || num > max) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be between ${min} and ${max}.`);
  }
  return num;
}

function parseNonNegNumber(raw, name) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return null;
  if (!/^\d+(\.\d+)?$/.test(String(val))) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a non-negative number.`);
  }
  const num = Number.parseFloat(val);
  if (!Number.isFinite(num) || num < 0) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a finite non-negative number.`);
  }
  return num;
}

export class NppaService {
  constructor(options = {}) {
    const dir = options.dataDir ?? defaultDataDir;
    this.meta = readJson(path.join(dir, 'meta.json'));
    this.categories = readJson(path.join(dir, 'categories.json'));
    this.sources = readJson(path.join(dir, 'sources.json'));
    this.formulations = readJson(path.join(dir, 'formulations.json'));

    this.categoryMap = new Map(this.categories.map((c) => [c.slug.toLowerCase(), c]));
    this.sourceByCategory = new Map(this.sources.map((s) => [s.category.toLowerCase(), s]));
    this.formulationMap = new Map(this.formulations.map((f) => [f.id.toLowerCase(), f]));

    this.dosageFormMap = new Map();
    for (const form of this.meta.dosage_forms || []) {
      if (form) this.dosageFormMap.set(String(form).toLowerCase(), form);
    }
    for (const f of this.formulations) {
      if (f.dosage_form && !this.dosageFormMap.has(f.dosage_form.toLowerCase())) {
        this.dosageFormMap.set(f.dosage_form.toLowerCase(), f.dosage_form);
      }
    }
  }

  coverage() {
    return { ...this.meta.counts };
  }

  provenance() {
    return this.meta;
  }

  resolveCategorySlug(raw, paramName = 'category') {
    const val = assertScalar(raw, paramName);
    if (!val) return null;
    const cat = this.categoryMap.get(String(val).toLowerCase());
    if (!cat) {
      const valid = this.categories.map((c) => c.slug).join(', ');
      throw new ApiError(404, 'UNKNOWN_CATEGORY', `Unknown category '${val}'. Valid categories: ${valid}.`);
    }
    return cat;
  }

  queryFormulations(query = {}) {
    const q = assertScalar(query.q, 'q') || '';
    const catRecord = this.resolveCategorySlug(query.category, 'category');
    const formRaw = assertScalar(query.form, 'form') || '';
    const priced = parseBoolParam(query.priced, 'priced');
    const minPrice = parseNonNegNumber(query.min_price, 'min_price');
    const maxPrice = parseNonNegNumber(query.max_price, 'max_price');
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 500, fallback: 50 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 10000, fallback: 0 });

    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      throw new ApiError(400, 'INVALID_PARAM', "Parameter 'min_price' must be less than or equal to 'max_price'.");
    }

    let canonicalForm = null;
    if (formRaw) {
      canonicalForm = this.dosageFormMap.get(formRaw.toLowerCase()) || null;
      if (!canonicalForm) {
        const valid = [...this.dosageFormMap.values()].join(', ');
        throw new ApiError(404, 'UNKNOWN_DOSAGE_FORM', `Unknown dosage form '${formRaw}'. Valid dosage forms: ${valid}.`);
      }
    }

    const qLow = q.toLowerCase();
    const matched = this.formulations.filter((f) => {
      if (catRecord && f.category !== catRecord.slug) return false;
      if (canonicalForm && f.dosage_form !== canonicalForm) return false;

      // Never coerce null price_excl_gst_inr to 0
      if (priced === true && f.price_excl_gst_inr === null) return false;
      if (priced === false && f.price_excl_gst_inr !== null) return false;
      if (minPrice !== null && (f.price_excl_gst_inr === null || f.price_excl_gst_inr < minPrice)) return false;
      if (maxPrice !== null && (f.price_excl_gst_inr === null || f.price_excl_gst_inr > maxPrice)) return false;

      if (qLow) {
        const hay = `${f.id} ${f.formulation} ${f.strength_dosage_form} ${f.dosage_form} ${f.unit} ${f.category} ${f.category_label}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    return {
      items: matched.slice(offset, offset + limit),
      total_matched: matched.length,
      filters: {
        ...(q ? { q } : {}),
        ...(catRecord ? { category: catRecord.slug } : {}),
        ...(canonicalForm ? { form: canonicalForm } : {}),
        ...(priced !== null ? { priced } : {}),
        ...(minPrice !== null ? { min_price: minPrice } : {}),
        ...(maxPrice !== null ? { max_price: maxPrice } : {}),
        limit,
        offset,
      },
    };
  }

  getFormulation(rawId) {
    const id = String(rawId || '').trim().toLowerCase();
    if (!id) {
      throw new ApiError(400, 'MISSING_PARAM', 'Formulation id is required.');
    }
    const record = this.formulationMap.get(id);
    if (!record) {
      throw new ApiError(404, 'NOT_FOUND', `Formulation '${rawId}' was not found in the NPPA dataset.`);
    }
    const cat = this.categoryMap.get(record.category.toLowerCase()) || null;

    return {
      ...record,
      price_unit: this.meta.price_unit || 'INR excluding GST',
      disclaimer: this.meta.disclaimer || DISCLAIMER_FALLBACK,
      category_provenance: cat
        ? {
            slug: cat.slug,
            label: cat.label,
            serial_min: cat.serial_min,
            serial_max: cat.serial_max,
            serial_contiguous: cat.serial_contiguous,
            footnotes: cat.footnotes,
            as_on: cat.as_on,
            source_url: cat.source_url,
            source_sha256: cat.source_sha256,
            pdf_pages: cat.pdf_pages,
            pdf_bytes: cat.pdf_bytes,
          }
        : null,
    };
  }

  queryCategories(query = {}) {
    const q = assertScalar(query.q, 'q') || '';
    const qLow = q.toLowerCase();
    const items = qLow
      ? this.categories.filter((c) => `${c.slug} ${c.label} ${(c.dosage_forms || []).join(' ')}`.toLowerCase().includes(qLow))
      : this.categories;
    return {
      items,
      filters: q ? { q } : {},
    };
  }

  getCategory(rawSlug) {
    const slug = String(rawSlug || '').trim();
    if (!slug) {
      throw new ApiError(400, 'MISSING_PARAM', 'Category slug is required.');
    }
    return this.resolveCategorySlug(slug, 'slug');
  }

  getSources(query = {}) {
    const catRecord = this.resolveCategorySlug(query.category, 'category');
    const items = catRecord ? this.sources.filter((s) => s.category === catRecord.slug) : this.sources;
    return {
      items,
      filters: catRecord ? { category: catRecord.slug } : {},
    };
  }
}
