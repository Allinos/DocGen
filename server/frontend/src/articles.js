/**
 * Articles: every Markdown file in src/content/articles/ (front matter: src/content/frontmatter.js), rendered with
 * `marked`. Used by the article pages (pages/portal/Articles.jsx) — on the server (entry-server.jsx) and in the
 * browser, where this module loads only when an article page is opened.
 *
 * The list (title, description, date, category, country …) comes from `virtual:article-index` (vite.config.js).
 * The text of each article is its own small file: the server registers all of them at start
 * (entry-server.jsx → registerArticleFiles); the browser loads only the article being read (loadArticleBody), so
 * the website stays fast however many articles there are.
 *
 * Scheduled articles (a `date` still in the future, India time) are left out everywhere until their day: the lists
 * are worked out again on every call (liveArticles), not once when the server starts.
 *
 * The Markdown comes from our own files in the repository (never from visitors), so its HTML is used as is.
 */

import ARTICLE_INDEX from 'virtual:article-index';
import { CATEGORIES, fileSlug, isLive, parseFrontMatter, slugify, todayInIndia } from './content/frontmatter.js';
import { hideScheduledLinks, renderMarkdown } from './markdown.js';

/** Article text by slug: every article on the server, the opened ones in the browser. */
const bodies = new Map();
/** The browser's loaders, one small file per article. */
const loaders = Object.fromEntries(
  Object.entries(import.meta.glob('./content/articles/*.md', { query: '?raw', import: 'default' }))
    .map(([file, load]) => [fileSlug(file), load])
    .filter(([slug]) => slug),
);

/** The server: { './content/articles/x.md': raw } for every article (an eager import.meta.glob). */
export function registerArticleFiles(files) {
  for (const [file, raw] of Object.entries(files || {})) {
    const slug = fileSlug(file);
    if (slug) bodies.set(slug, parseFrontMatter(raw).body);
  }
}

/** The text of an article, once it is loaded (always on the server). */
export const articleBody = (slug) => bodies.get(slug);

/** Load an article's text (the browser); resolves to false for unknown articles. */
export async function loadArticleBody(slug) {
  if (bodies.has(slug)) return true;
  const load = loaders[slug];
  if (!load) return false;
  bodies.set(slug, parseFrontMatter(await load()).body);
  return true;
}

/** The published articles today, newest first: [{ slug, title, description, date, updated, category, tags, readingTime, featured, country }]. */
export const liveArticles = (today = todayInIndia()) => ARTICLE_INDEX.filter((a) => isLive(a, today));

export const getArticle = (slug) => {
  const s = String(slug || '').toLowerCase();
  return liveArticles().find((a) => a.slug === s) || null;
};

/** Categories that have articles, in the usual order (any other category the files use comes last). */
export function articleCategories(articles = liveArticles()) {
  const used = [...new Set(articles.map((a) => a.category))];
  return [...CATEGORIES.filter((c) => used.includes(c)), ...used.filter((c) => !CATEGORIES.includes(c)).sort()].map((name) => ({
    name,
    slug: slugify(name),
    count: articles.filter((a) => a.category === name).length,
  }));
}
export const categoryBySlug = (slug) => articleCategories().find((c) => c.slug === slug) || null;
export const categoryPath = (name) => `/articles/category/${slugify(name)}`;

/** Up to `n` other articles: same category first, then shared tags, then the newest. */
export function relatedArticles(article, n = 4) {
  const tags = new Set(article.tags.map((t) => t.toLowerCase()));
  return liveArticles().filter((a) => a.slug !== article.slug)
    .map((a, i) => ({ a, i, score: (a.category === article.category ? 3 : 0) + a.tags.filter((t) => tags.has(t.toLowerCase())).length }))
    .sort((x, y) => y.score - x.score || x.i - y.i)
    .slice(0, n)
    .map((x) => x.a);
}

/** The articles before and after this one in date order: { newer, older }. */
export function neighbours(article) {
  const list = liveArticles();
  const i = list.findIndex((a) => a.slug === article.slug);
  return { newer: i > 0 ? list[i - 1] : null, older: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

/** Search by words in the title, description, category and tags. */
export function searchArticles(query, articles = liveArticles()) {
  const words = String(query || '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return articles;
  return articles.filter((a) => {
    const text = `${a.title} ${a.description} ${a.category} ${a.tags.join(' ')}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

export { plainText } from './markdown.js';

const rendered = new Map();

/** The article as HTML, its table of contents and FAQ (markdown.js), once its text is loaded. */
export function renderArticle(article) {
  if (rendered.has(article.slug)) return withLiveLinks(rendered.get(article.slug));
  const body = bodies.get(article.slug);
  if (body === undefined) return { html: '', toc: [], faq: [] };
  rendered.set(article.slug, renderMarkdown(body));
  return withLiveLinks(rendered.get(article.slug));
}

/** Rendered HTML with links to not-yet-published articles shown as plain text (markdown.js hideScheduledLinks). */
export function withLiveLinks(out, today = todayInIndia()) {
  return { ...out, html: hideScheduledLinks(out.html, ARTICLE_INDEX, (a) => isLive(a, today)) };
}
