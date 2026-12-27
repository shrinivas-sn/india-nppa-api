import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { ApiError, DISCLAIMER_FALLBACK, NppaService } from './nppa-service.js';

const NAME = 'India Drug Ceiling Prices (NPPA) API';
export const ATTRIBUTION_FALLBACK =
  'National Pharmaceutical Pricing Authority (NPPA), Department of Pharmaceuticals, Ministry of Chemicals & Fertilizers, Government of India (nppa.gov.in/en/therapeuticcategorywiseceilingpricelist)';

const ENDPOINTS = [
  'GET /',
  'GET /health',
  'GET /v1/formulations[?q=&category=&form=&priced=true|false&min_price=&max_price=&limit=&offset=]',
  'GET /v1/formulations/:id',
  'GET /v1/categories[?q=]',
  'GET /v1/categories/:slug',
  'GET /v1/sources[?category=]',
  'GET /v1/meta',
];

const distDir = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const PAGES = ['/', '/docs', '/playground', '/status', '/guides'];

export function createApp(options = {}) {
  const app = express();
  const nppa = options.nppaService ?? new NppaService({ dataDir: options.dataDir });

  app.set('trust proxy', options.trustProxy ?? 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(cors({ origin: '*', methods: ['GET', 'HEAD', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Accept'] }));

  const limiter =
    options.rateLimit !== false
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: options.rateLimitMax ?? 100,
          standardHeaders: false,
          legacyHeaders: false,
          handler: (req, res) => {
            res.setHeader('Cache-Control', 'no-store');
            return res.set('Retry-After', String(Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000))).status(429).json({
              success: false,
              error: {
                code: 'RATE_LIMITED',
                message: 'Too many requests. The limit is 100 requests per 15 minutes per IP address on each server instance.',
              },
            });
          },
        })
      : (req, res, next) => next();

  const ok = (res, data, meta = {}) => {
    const { fetched_at, attribution, disclaimer, price_unit } = nppa.meta;
    res.status(200).json({
      success: true,
      data,
      meta: {
        ...meta,
        attribution: attribution ?? ATTRIBUTION_FALLBACK,
        disclaimer: disclaimer ?? DISCLAIMER_FALLBACK,
        price_unit: price_unit ?? 'INR excluding GST',
        latest_fetched_at: fetched_at,
      },
    });
  };

  const info = (req, res) =>
    ok(res, {
      name: NAME,
      description:
        "Free, keyless REST API for India's NPPA Therapeutic Category Wise Drug Ceiling Prices under DPCO 2013 (Anti-Cancer, Cardio, Anti-Diabetes, Anti-HIV, and Anti-TB).",
      scope: nppa.meta.scope,
      counts: nppa.coverage(),
      endpoints: ENDPOINTS,
      rate_limit: '100 requests per 15 minutes per IP address, counted on each server instance',
      status: 'operational',
    });

  const staticDistDir = options.distDir ?? distDir;
  if (fs.existsSync(staticDistDir)) {
    app.use(express.static(staticDistDir, { index: false, redirect: false }));
    const sendPage = (file) => (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' ? res.sendFile(path.join(staticDistDir, file)) : next();
    for (const page of PAGES) app.get(page, sendPage(page === '/' ? 'index.html' : `${page.slice(1)}/index.html`));
    app.get('/guides/:id', (req, res, next) =>
      req.accepts(['json', 'html']) === 'html' &&
      /^[a-z0-9-]+$/.test(req.params.id) &&
      fs.existsSync(path.join(staticDistDir, 'guides', req.params.id, 'index.html'))
        ? res.sendFile(path.join(staticDistDir, 'guides', req.params.id, 'index.html'))
        : next(),
    );
  }

  app.get('/', limiter, info);
  app.get('/health', limiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return info(req, res);
  });

  const v1 = express.Router();
  v1.use(limiter);

  v1.get('/formulations', (req, res) => {
    const result = nppa.queryFormulations(req.query);
    ok(res, result.items, {
      count: result.items.length,
      total_matched: result.total_matched,
      ...result.filters,
    });
  });

  v1.get('/formulations/:id', (req, res) => {
    const record = nppa.getFormulation(req.params.id);
    ok(res, record, { count: 1 });
  });

  v1.get('/categories', (req, res) => {
    const result = nppa.queryCategories(req.query);
    ok(res, result.items, {
      count: result.items.length,
      ...result.filters,
    });
  });

  v1.get('/categories/:slug', (req, res) => {
    const category = nppa.getCategory(req.params.slug);
    ok(res, category, { count: 1 });
  });

  v1.get('/sources', (req, res) => {
    const result = nppa.getSources(req.query);
    ok(res, result.items, {
      count: result.items.length,
      ...result.filters,
    });
  });

  v1.get('/meta', (req, res) => {
    ok(res, nppa.provenance(), { count: nppa.meta.counts.formulations });
  });

  app.use('/v1', v1);

  app.use((req, res) => {
    if (
      req.accepts(['json', 'html']) === 'html' &&
      req.path !== '/v1' &&
      !req.path.startsWith('/v1/') &&
      fs.existsSync(path.join(staticDistDir, '404.html'))
    ) {
      return res.status(404).sendFile(path.join(staticDistDir, '404.html'));
    }
    return res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route '${req.method} ${req.path}' not found. See GET /health for the endpoint list.`,
      },
    });
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof ApiError) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message, ...err.extra },
      });
    }
    if (!options.quiet) console.error(err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected internal server error occurred.' },
    });
  });

  return { app, nppa };
}
