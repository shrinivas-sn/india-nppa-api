import about from './about.json';
import identity from './identity.json';

export const PAGE_META = {
  '/': {
    title: 'NPPA Ceiling Price API — Free Drug Price Lookup India',
    description:
      'Free, keyless API for NPPA drug ceiling prices under DPCO 2013: anti-cancer, cardiac, anti-diabetes, anti-HIV and anti-TB medicines. JSON.',
  },
  '/docs': {
    title: 'API Documentation — India Drug Ceiling Prices (NPPA)',
    description:
      'Endpoint reference, query filters, error envelopes, rate limits, and NPPA copyright attribution for the keyless /v1 Drug Ceiling Prices API.',
  },
  '/nppa-price-list': {
    title: 'NPPA Ceiling Price List — Cancer, Cardiac, Diabetes Drugs',
    description:
      "NPPA ceiling prices for anti-cancer, cardiac, anti-diabetes, anti-HIV and anti-TB medicines under DPCO 2013, with NPPA's last update date.",
  },
  '/playground': {
    title: 'API Playground — India Drug Ceiling Prices (NPPA)',
    description:
      'Run live GET queries against /v1/formulations, /v1/categories, /v1/sources, and /v1/meta directly in your browser.',
  },
  '/guides': {
    title: 'Technical Guides — India Drug Ceiling Prices (NPPA)',
    description:
      'Implementation guides covering NPPA DPCO 2013 ceiling prices, GST exclusion, the five therapeutic categories, and null-safe missing price handling.',
  },
  '/status': {
    title: 'Status & Provenance — India Drug Ceiling Prices API',
    description:
      'Live /health check, NPPA PDF SHA-256 verification digests, As-On edition dates, and normalized formulation coverage counts.',
  },
  '/about': {
    title: `About ${identity.project.name} — why it exists and who built it`,
    description: about.summary,
  },
};

export const NOT_FOUND_META = {
  title: 'Page Not Found — India Drug Ceiling Prices (NPPA)',
  description: 'The requested page does not exist on the India Drug Ceiling Prices (NPPA) API portal.',
};
