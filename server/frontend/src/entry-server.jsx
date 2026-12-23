/**
 * The public pages rendered to HTML on the server (backend/src/services/ssr.js), so the full text of every page —
 * features, prices, FAQ, policies, contact details, articles — is in the HTML itself. Visitors see it at once, and
 * search engines, link previews (WhatsApp, Facebook) and AI assistants that do not run JavaScript can read it.
 * The browser then starts the app as usual (main.jsx), which draws the same page over it.
 *
 * Each page also brings its own head: title, description, Open Graph / Twitter tags and structured data (JSON-LD:
 * Organization, WebSite, SoftwareApplication, Article, BreadcrumbList, FAQPage) — put in by ssr.js withHead().
 * Unknown addresses get the "Page not found" page with status 404 and noindex.
 *
 * Built with `vite build --ssr src/entry-server.jsx --outDir dist-ssr` (backend/scripts/build-portal.js).
 */

import { renderToString } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import { setServerBoot } from './api.js';
import { AuthCtx } from './App.jsx';
import { DialogProvider, ToastProvider } from './components/ui.jsx';
import { PLAY_STORE_URL, SITE_URL, SUPPORT_EMAIL } from './constants.js';
import ProductPage from './pages/portal/ProductPage.jsx';
import CheckoutPage from './pages/portal/Checkout.jsx';
import OfferPage from './pages/portal/Offer.jsx';
import MobilePage from './pages/portal/MobilePage.jsx';
import SupportPage from './pages/portal/Support.jsx';
import { ForgotPasswordPage, LoginPage } from './pages/portal/Auth.jsx';
import { ContactPage, DeleteAccountPage, PolicyPage, POLICIES } from './pages/portal/InfoPages.jsx';
import { PartnerApplyPage, PartnerLoginPage, PartnersPage, PartnerTermsPage } from './pages/partner/PartnerPages.jsx';
import FreeDownloadPage, { FREE_DOWNLOAD_FAQ, TRIAL_DAYS } from './pages/portal/FreeDownload.jsx';
import ArticlesIndex, { ArticlePage } from './pages/portal/Articles.jsx';
import { NotFoundPage } from './pages/portal/NotFound.jsx';
import { articleBody, articleCategories, categoryBySlug, categoryPath, getArticle, liveArticles, registerArticleFiles, renderArticle } from './articles.js';
import { articlesForCountry, languageTag } from './content/frontmatter.js';
import { REGION_INDEX, regionByPath, renderRegion } from './regions.js';
import RegionPage from './pages/portal/RegionPage.jsx';

// The server has the text of every article (the browser loads only the one being read).
registerArticleFiles(import.meta.glob('./content/articles/*.md', { query: '?raw', import: 'default', eager: true }));

const POLICY_DESCRIPTIONS = {
  terms: 'Terms & Conditions for DocGen licenses, the website and the apps: buying, license use, computers and phones, updates, support and liability.',
  privacy: 'How DocGen (Reyven Technologies) handles your data: what the website and apps collect, why, how long it is kept and your rights. Business data stays on your device.',
  shipping: 'DocGen is software delivered online: your license key and download link appear right after payment and arrive by email. No physical shipping.',
  refunds: 'Cancel a DocGen order or get a refund: within 7 days of payment if the license is not activated, or if DocGen does not work on your device.',
};

/** Address → page, title and description (for <title>, <meta name="description"> and the sitemap). */
export const PAGES = {
  '/': {
    element: <ProductPage />,
    title: 'GST Billing & Invoice Software for Small Business | DocGen',
    description: 'Make GST invoices, quotations, delivery challans and receipts in a minute on your PC and phone. Works offline, 10 templates, pay once, no auto-debit.',
    index: true,
    software: true,
  },
  '/offer': { element: <OfferPage />, title: 'DocGen — invoices, quotations & business documents', description: 'DocGen special offer: GST invoices, quotations and business documents in under a minute.', index: false },
  '/buy': { element: <CheckoutPage />, title: 'DocGen Pricing: Pay Once, No Auto-Debit | Buy a License', description: 'Buy DocGen billing and invoice software: pay once for the period you choose, no auto-debit. One license covers 1 computer + 2 phones. UPI, cards, netbanking.', index: true, software: true },
  '/mobile': { element: <MobilePage />, title: 'GST Billing App for Android | DocGen on your phone', description: 'Make GST bills, quotations and receipts on your Android phone, even offline, with payments, a customer ledger and reminders. Free plan on Google Play; DocGen Mobile is included with every license.', index: true },
  '/free-download': {
    element: <FreeDownloadPage />,
    title: `Free Billing Software Download for PC (Windows, Mac) | DocGen`,
    description: `Download DocGen free for ${TRIAL_DAYS} days: GST billing, invoice and quotation software for Windows, macOS and Linux. Works offline, no card needed.`,
    index: true,
    software: true,
    faq: FREE_DOWNLOAD_FAQ.map(([question, answer]) => ({ question, answer })),
  },
  '/support': { element: <SupportPage />, title: 'Help & Support · DocGen', description: 'Answers to common questions about DocGen billing software: installing, licenses, GST settings and templates. Ask us anything; we reply within one working day.', index: true },
  '/contact': { element: <ContactPage />, title: 'Contact Us · DocGen by Reyven Technologies', description: 'Contact DocGen (Reyven Technologies): email, phone and business hours. Questions before buying, license help, partnerships or anything else.', index: true },
  '/partners': { element: <PartnersPage />, title: 'Billing Software Reseller & Referral Partner Programme · DocGen', description: 'For CAs, tax consultants, computer shops and trainers: recommend DocGen billing software to your clients and earn a commission on every sale and renewal. Free to join.', index: true },
  '/partner-terms': { element: <PartnerTermsPage />, title: 'Partner Terms & Conditions · DocGen', description: 'Terms of the DocGen Partner Programme: eligibility, referral rules, commissions, payouts, refunds, fraud prevention and termination.', index: true },
  '/delete-account': { element: <DeleteAccountPage />, title: 'Delete your account · DocGen', description: 'How to delete your DocGen account (Android app or website): what is deleted, what is kept and for how long.', index: true },
  '/partners/apply': { element: <PartnerApplyPage />, title: 'Apply · DocGen Partner Programme', description: 'Apply to the DocGen Partner Programme.', index: false },
  '/partners/login': { element: <PartnerLoginPage />, title: 'Partner login · DocGen', description: 'Sign in to your DocGen partner dashboard.', index: false },
  '/login': { element: <LoginPage />, title: 'Login · DocGen', description: 'Sign in to your DocGen account: your license, downloads and support requests.', index: false },
  '/forgot-password': { element: <ForgotPasswordPage />, title: 'Forgot password · DocGen', description: 'Reset the password of your DocGen account.', index: false },
  ...Object.fromEntries(POLICIES.map((p) => [p.path, { element: <PolicyPage id={p.id} />, title: `${p.title} · DocGen`, description: POLICY_DESCRIPTIONS[p.id], index: true }])),
};

/** Pages only the app shows (no server rendering, no 404): the app loads them as usual. */
const APP_ONLY = new Set(['/register', '/reset-password', '/partner']);

const SIGNED_OUT = { user: null, refresh: () => {}, signIn: () => {}, signOut: () => {}, setUser: () => {} };

// ------------------------------------------------------------ structured data
/** Names of the countries (and Assam) the articles and country pages are written for. */
const COUNTRY_NAMES = {
  IN: 'India', 'IN-AS': 'Assam, India', US: 'United States', GB: 'United Kingdom', IE: 'Ireland', AE: 'United Arab Emirates', SA: 'Saudi Arabia',
  OM: 'Oman', BH: 'Bahrain', QA: 'Qatar', KW: 'Kuwait', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', SG: 'Singapore', MY: 'Malaysia',
  ZA: 'South Africa', NP: 'Nepal', BD: 'Bangladesh', BT: 'Bhutan', LK: 'Sri Lanka', PK: 'Pakistan', KE: 'Kenya', NG: 'Nigeria', PH: 'Philippines',
  ID: 'Indonesia', JP: 'Japan', DE: 'Germany', FR: 'France', NL: 'Netherlands', ES: 'Spain', IT: 'Italy',
};

const iso = (day) => (day ? `${day}T00:00:00+05:30` : undefined);

function organization(origin, payload) {
  const business = payload?.site?.business || {};
  return {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: business.legalName || 'Reyven Technologies',
    url: `${origin}/`,
    logo: { '@type': 'ImageObject', url: `${origin}/logo.png`, width: 192, height: 192 },
    email: payload?.supportEmail || SUPPORT_EMAIL,
    ...(business.phone ? { telephone: business.phone } : {}),
    ...(business.address ? { address: { '@type': 'PostalAddress', streetAddress: business.address, addressCountry: 'IN' } } : {}),
    // Where DocGen is sold: India first (Assam is home), and the countries the app is set up for.
    areaServed: [...new Set(['IN', ...REGION_INDEX.flatMap((r) => r.countries.map((c) => c.slice(0, 2)))])].map((c) => ({ '@type': 'Country', name: COUNTRY_NAMES[c] || c })),
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: payload?.supportEmail || SUPPORT_EMAIL, availableLanguage: ['English', 'Hindi'] },
  };
}

const website = (origin) => ({
  '@type': 'WebSite',
  '@id': `${origin}/#website`,
  url: `${origin}/`,
  name: 'DocGen',
  inLanguage: 'en',
  publisher: { '@id': `${origin}/#organization` },
  // The articles have a search (/articles?q=…).
  potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${origin}/articles?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
});

/** DocGen Desktop with the real prices from Admin → Products & pricing (no ratings: we publish none). */
function software(origin, payload) {
  const product = payload?.products?.[0];
  const prices = product?.prices?.length ? product.prices : product ? [{ price: product.price, durationDays: product.durationDays }] : [];
  const currency = product?.currency || 'INR';
  const offer = (p) => ({
    '@type': 'Offer',
    price: Number(p.price).toFixed(2),
    priceCurrency: currency,
    name: p.durationDays ? `${p.durationDays % 365 === 0 ? `${p.durationDays / 365}-year` : `${p.durationDays}-day`} license` : 'Lifetime license',
    url: `${origin}/buy${p.id ? `?price=${p.id}` : ''}`,
    availability: 'https://schema.org/InStock',
  });
  const app = {
    '@type': 'SoftwareApplication',
    '@id': `${origin}/#software`,
    name: 'DocGen',
    description: 'Offline GST invoice, quotation and business document software for small businesses: tax invoices, quotations, delivery challans, receipts, credit notes and letters, with 10 templates.',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Invoicing software',
    operatingSystem: 'Windows 10, Windows 11, macOS 10.15 or later, Linux, Android, iOS (web app)',
    url: `${origin}/`,
    downloadUrl: `${origin}/free-download`,
    screenshot: `${origin}/screenshots/dashboard.png`,
    image: `${origin}/og-image.png`,
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-IN',
  };
  if (prices.length === 1) app.offers = offer(prices[0]);
  else if (prices.length > 1) {
    const amounts = prices.map((p) => Number(p.price));
    app.offers = {
      '@type': 'AggregateOffer',
      priceCurrency: currency,
      lowPrice: Math.min(...amounts).toFixed(2),
      highPrice: Math.max(...amounts).toFixed(2),
      offerCount: prices.length,
      offers: prices.map(offer),
    };
  }
  const android = {
    '@type': 'MobileApplication',
    '@id': `${origin}/#android-app`,
    name: 'DocGen for Android',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Android 7.0 or later',
    installUrl: payload?.site?.androidAppUrl || PLAY_STORE_URL,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    publisher: { '@id': `${origin}/#organization` },
  };
  return [app, android];
}

const breadcrumbs = (origin, items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, ...(item.path ? { item: `${origin}${item.path}` } : {}) })),
});

const faqPage = (url, faq) => ({
  '@type': 'FAQPage',
  '@id': `${url}#faq`,
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
});

// ------------------------------------------------------------ dynamic pages (articles)
/** { element, title, description, index, status?, og?, graph? } for /articles…, or undefined. */
function articleRoute(path, origin) {
  if (path === '/articles') {
    return {
      element: <ArticlesIndex />,
      route: '/articles',
      title: 'Invoice, GST & VAT Guides for Small Businesses · DocGen',
      description: 'Free guides for small businesses in India, Assam and worldwide: GST and VAT invoices, quotations, sales tax, delivery challans, business letters and HR documents.',
      index: true,
      graph: [
        breadcrumbs(origin, [{ name: 'Home', path: '/' }, { name: 'Articles' }]),
        {
          '@type': 'CollectionPage',
          '@id': `${origin}/articles`,
          url: `${origin}/articles`,
          name: 'DocGen articles & guides',
          isPartOf: { '@id': `${origin}/#website` },
          hasPart: liveArticles().slice(0, 20).map((a) => ({ '@type': 'Article', headline: a.title, url: `${origin}/articles/${a.slug}` })),
        },
      ],
    };
  }
  let m = path.match(/^\/articles\/category\/([a-z0-9-]+)$/);
  if (m) {
    const cat = categoryBySlug(m[1]);
    if (!cat) return undefined;
    return {
      element: <ArticlesIndex />,
      route: '/articles/category/:category',
      title: `${cat.name} articles & guides · DocGen`,
      description: `${cat.name}: ${cat.count} practical guide${cat.count === 1 ? '' : 's'} for small businesses from DocGen — formats, examples, tax rules and step-by-step instructions.`.slice(0, 160),
      index: true,
      graph: [breadcrumbs(origin, [{ name: 'Home', path: '/' }, { name: 'Articles', path: '/articles' }, { name: cat.name }])],
    };
  }
  m = path.match(/^\/articles\/([a-z0-9_-]+)$/i);
  if (!m) return undefined;
  const article = getArticle(m[1]);
  if (!article || path !== `/articles/${article.slug}`) return undefined;
  const url = `${origin}/articles/${article.slug}`;
  const { faq } = renderArticle(article);
  const image = `${origin}/og-image.png`;
  const lang = languageTag(article.country);
  const place = article.country ? COUNTRY_NAMES[article.country] || COUNTRY_NAMES[article.country.slice(0, 2)] : null;
  return {
    element: <ArticlePage />,
    route: '/articles/:slug',
    // Search results show about 60 characters: keep the brand only when it still fits.
    title: article.title.length <= 58 ? `${article.title} · DocGen` : article.title,
    description: article.description || `${article.title} — a DocGen guide for small businesses.`,
    index: true,
    og: { type: 'article', locale: lang.replace('-', '_'), publishedTime: iso(article.date), modifiedTime: iso(article.updated), section: article.category, tags: article.tags },
    graph: [
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: article.title.length > 110 ? `${article.title.slice(0, 107)}…` : article.title,
        description: article.description || undefined,
        datePublished: iso(article.date),
        dateModified: iso(article.updated || article.date),
        author: { '@type': 'Organization', name: 'DocGen team', url: `${origin}/` },
        publisher: { '@id': `${origin}/#organization` },
        mainEntityOfPage: url,
        image,
        articleSection: article.category,
        keywords: article.tags.join(', ') || undefined,
        wordCount: String(articleBody(article.slug) || '').split(/\s+/).filter(Boolean).length,
        inLanguage: lang,
        ...(place ? { spatialCoverage: { '@type': 'Place', name: place } } : {}),
        isPartOf: { '@id': `${origin}/#website` },
      },
      breadcrumbs(origin, [
        { name: 'Home', path: '/' },
        { name: 'Articles', path: '/articles' },
        { name: article.category, path: categoryPath(article.category) },
        { name: article.title },
      ]),
      ...(faq.length ? [faqPage(url, faq)] : []),
    ],
  };
}

// ------------------------------------------------------------ country pages
/** { element, title, description, … } for a country page (/gst-billing-software-assam …), or undefined. */
function regionRoute(path, origin) {
  const region = regionByPath(path);
  if (!region) return undefined;
  const url = `${origin}${region.path}`;
  const { faq } = renderRegion(region);
  const lang = languageTag(region.country);
  const places = region.countries.map((c) => COUNTRY_NAMES[c] || c);
  const guides = articlesForCountry(liveArticles(), region.countries).slice(0, 12);
  return {
    element: <RegionPage />,
    route: region.path,
    title: region.title,
    description: region.description,
    index: true,
    software: true,
    og: { type: 'website', locale: lang.replace('-', '_') },
    graph: [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: region.heading,
        description: region.description || undefined,
        inLanguage: lang,
        isPartOf: { '@id': `${origin}/#website` },
        about: { '@id': `${origin}/#software` },
        ...(region.updated ? { dateModified: iso(region.updated) } : {}),
        spatialCoverage: places.map((name) => ({ '@type': 'Place', name })),
        ...(guides.length ? { hasPart: guides.map((a) => ({ '@type': 'Article', headline: a.title, url: `${origin}/articles/${a.slug}` })) } : {}),
      },
      breadcrumbs(origin, [{ name: 'Home', path: '/' }, { name: region.label }]),
      ...(faq.length ? [faqPage(url, faq)] : []),
    ],
  };
}

const NOT_FOUND = { element: <NotFoundPage />, route: '*', title: 'Page not found · DocGen', description: 'This page could not be found on the DocGen website.', index: false, status: 404 };

/**
 * HTML and head of a public page, or null when the address belongs to the app only.
 * @param {string} url  path (and query) of the request
 * @param {object} payload  the website data (GET /api/portal/site)
 * @param {{ origin?: string }} [options]  the website's address, for absolute links in the structured data
 * @returns {{ html, title, description, index, status, jsonLd, og } | null}
 */
export function render(url, payload, { origin = SITE_URL } = {}) {
  const path = url.split('?')[0].replace(/\/+$/, '') || '/';
  if (APP_ONLY.has(path)) return null;
  const base = String(origin || SITE_URL).replace(/\/+$/, '');
  const page = PAGES[path] ? { ...PAGES[path], route: path } : articleRoute(path, base) || regionRoute(path, base) || NOT_FOUND;
  setServerBoot(payload);
  try {
    const html = renderToString(
      <StaticRouter location={url}>
        <ToastProvider>
          <DialogProvider>
            <AuthCtx.Provider value={{ client: SIGNED_OUT, admin: SIGNED_OUT, partner: SIGNED_OUT }}>
              <Routes>
                <Route path={page.route} element={page.element} />
              </Routes>
            </AuthCtx.Provider>
          </DialogProvider>
        </ToastProvider>
      </StaticRouter>,
    );
    // Structured data only for pages meant for search results.
    const graph = page.index
      ? [
          organization(base, payload),
          website(base),
          ...(page.software ? software(base, payload) : []),
          ...(page.faq ? [faqPage(`${base}${path}`, page.faq)] : []),
          ...(page.graph || []),
        ]
      : [];
    return {
      html,
      title: page.title,
      description: page.description || '',
      index: page.index,
      status: page.status || 200,
      og: page.og || { type: 'website' },
      jsonLd: graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null,
    };
  } finally {
    setServerBoot(undefined);
  }
}

const newest = (articles) => articles.reduce((max, a) => ((a.updated || a.date) > max ? a.updated || a.date : max), '');

/**
 * The pages search engines may list (sitemap.xml): [{ path, lastmod? }] — country pages and articles with the date
 * they last changed. Worked out on every request, so a scheduled article joins the sitemap on its day.
 */
export function sitemap() {
  const articles = liveArticles();
  return [
    ...Object.entries(PAGES)
      .filter(([, p]) => p.index)
      .map(([path]) => ({ path, ...(path === '/' && articles.length ? { lastmod: newest(articles) } : {}) })),
    ...REGION_INDEX.map((r) => {
      const lastmod = [r.updated, newest(articlesForCountry(articles, r.countries))].filter(Boolean).sort().pop();
      return { path: r.path, ...(lastmod ? { lastmod } : {}) };
    }),
    ...(articles.length ? [{ path: '/articles', lastmod: newest(articles) }] : [{ path: '/articles' }]),
    ...articleCategories(articles).map((c) => ({ path: `/articles/category/${c.slug}`, lastmod: newest(articles.filter((a) => a.category === c.name)) })),
    ...articles.map((a) => ({ path: `/articles/${a.slug}`, ...(a.updated || a.date ? { lastmod: a.updated || a.date } : {}) })),
  ];
}
