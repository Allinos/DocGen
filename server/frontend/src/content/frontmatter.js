/**
 * Articles (src/content/articles/<slug>.md): a tiny front-matter parser and the article's metadata.
 * Plain JavaScript without imports, so the Vite plugin (vite.config.js, the light article list for the footer and
 * the home page) and the article pages (src/articles.js) read the files in exactly the same way.
 *
 *   ---
 *   title: How to Create a Quotation: Step-by-Step Guide
 *   description: 150–160 characters for search results.
 *   date: 2026-11-20
 *   updated: 2026-12-10        (optional, defaults to date)
 *   category: Quotations
 *   tags: quotation, estimate   (or [quotation, estimate])
 *   readingTime: 7              (optional, minutes; worked out from the text when missing)
 *   featured: true              (optional: listed first in the footer)
 *   draft: true                 (optional: not published)
 *   country: IN                 (optional: the market the article is written for — IN, IN-AS (Assam), US, GB, AE …;
 *                                empty = any country. Sets the page's language tag and links the country page.)
 *   ---
 *   Markdown body …
 *
 * Scheduled publishing: an article whose `date` is still in the future (India time) is not shown anywhere — not in
 * the lists, the sitemap or at its own address — until that day. So a batch of articles can be added at once and
 * appear one by one.
 */

/** { data: { key: 'value' }, body } — one `key: value` per line; the value may itself contain colons. */
export function parseFrontMatter(raw) {
  const text = String(raw ?? '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n');
  const m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || /^\s|^#/.test(line)) continue;
    const i = line.indexOf(':');
    if (i < 1) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (value.length > 1 && ((value[0] === '"' && value.endsWith('"')) || (value[0] === "'" && value.endsWith("'")))) value = value.slice(1, -1);
    data[key] = value;
  }
  return { data, body: text.slice(m[0].length) };
}

/** "GST & Tax" → "gst-tax", "What is an E-Way Bill?" → "what-is-an-e-way-bill". */
export const slugify = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const isoDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) && !Number.isNaN(Date.parse(v)) ? String(v).trim() : '');
const list = (v) =>
  String(v || '')
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((t) => t.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);

/** The categories articles use, in the order the filter shows them. */
export const CATEGORIES = [
  'Guides',
  'Invoicing',
  'Quotations',
  'GST & Tax',
  'VAT & Sales Tax',
  'Assam & Northeast',
  'Business Letters',
  'HR Documents',
  'Tools & Comparisons',
  'Small Business',
];

/** "IN-AS" → "IN-AS", " us " → "US"; anything else → "" (written for any country). */
export const countryCode = (v) => {
  const s = String(v || '').trim().toUpperCase();
  return /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/.test(s) ? s : '';
};

/** Language tag of a page written for a country: "en-IN" for India and Assam, "en-US", "en-GB" …; "en" for any country. */
export const languageTag = (country) => {
  const c = countryCode(country).slice(0, 2);
  return c ? `en-${c}` : 'en';
};

/** Today's date in India (YYYY-MM-DD): the day an article with that `date` appears. */
export const todayInIndia = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10);

/** Published and not scheduled for a later day. */
export const isLive = (meta, today = todayInIndia()) => Boolean(meta) && !meta.draft && Boolean(meta.date) && meta.date <= today;

/** Metadata of one article (everything except the body). */
export function articleMeta(slug, data, body = '') {
  const words = body.split(/\s+/).filter(Boolean).length;
  const date = isoDay(data.date);
  return {
    slug,
    title: String(data.title || slug).trim(),
    description: String(data.description || '').trim(),
    date,
    updated: isoDay(data.updated) || date,
    category: String(data.category || 'Guides').trim(),
    tags: list(data.tags),
    readingTime: Math.max(1, Math.round(Number(data.readingTime) || words / 200)),
    featured: /^(true|yes|1)$/i.test(String(data.featured || '')),
    draft: /^(true|yes|1)$/i.test(String(data.draft || '')),
    country: countryCode(data.country),
  };
}

/** Newest first (by the last update, then the publication date), then by title — the order of the dates the cards show. */
export const sortArticles = (articles) =>
  [...articles].sort((a, b) => b.updated.localeCompare(a.updated) || b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

/** File name → slug: "how-to-create-a-quotation.md" → "how-to-create-a-quotation" (null for files that are not articles). */
export const fileSlug = (file) => {
  const m = String(file).match(/([^/\\]+)\.md$/);
  return m && /^[a-z0-9_][a-z0-9_-]*$/i.test(m[1]) ? m[1].toLowerCase() : null;
};

/**
 * Country pages (src/content/regions/<name>.md): landing pages such as /gst-billing-software-assam or
 * /invoice-software-uk, written for the businesses of one country or state.
 *
 *   ---
 *   path: /gst-billing-software-assam      (the page's address)
 *   title: GST Billing Software in Assam … (the <title>, about 60 characters)
 *   heading: GST billing software for …     (the page's H1; defaults to the title)
 *   description: 150–160 characters for search results.
 *   country: IN-AS                          (matched with the articles' `country`; several: OM, BH, QA, KW)
 *   label: Assam                            (short name: footer link, breadcrumb)
 *   order: 2                                (footer order)
 *   updated: 2026-12-21
 *   ---
 */
export function regionMeta(name, data, body = '') {
  const path = `/${String(data.path || name).replace(/^\/+|\/+$/g, '')}`.toLowerCase();
  return {
    name,
    path: /^\/[a-z0-9][a-z0-9-]*$/.test(path) ? path : `/${slugify(name)}`,
    title: String(data.title || name).trim(),
    heading: String(data.heading || data.title || name).trim(),
    description: String(data.description || '').trim(),
    countries: list(data.country).map(countryCode).filter(Boolean),
    country: list(data.country).map(countryCode).filter(Boolean)[0] || '',
    label: String(data.label || data.title || name).trim(),
    order: Number(data.order) || 99,
    updated: isoDay(data.updated),
    words: body.split(/\s+/).filter(Boolean).length,
  };
}

/** The articles written for a country page's countries: same country, or (for a country) its states too — India's page lists Assam's. */
export const articlesForCountry = (articles, countries) => {
  const wanted = (Array.isArray(countries) ? countries : [countries]).map(countryCode).filter(Boolean);
  if (!wanted.length) return [];
  return articles.filter((a) => a.country && wanted.some((c) => a.country === c || (!c.includes('-') && a.country.startsWith(`${c}-`))));
};
