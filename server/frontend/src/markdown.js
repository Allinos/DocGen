/**
 * Our own Markdown (articles and country pages, src/content/) as HTML with `marked`: heading ids and a table of
 * contents, tables that scroll on phones, external links in a new tab, lazy images, and the questions of a
 * "## Frequently asked questions" section for the FAQPage structured data.
 *
 * Only for files from the repository, never for visitors' text: the HTML is used as is.
 */

import { Marked, Renderer } from 'marked';
import { slugify } from './content/frontmatter.js';

const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' })[e]);
/** HTML → plain text (for the FAQ structured data). */
export const plainText = (html) => decode(String(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** Markdown inline text → plain text ("**GST** [rates](/x)" → "GST rates"). */
const inlineText = (md) => plainText(String(md).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~]/g, ''));

const escAttr = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const FAQ_HEADING = /^(frequently asked questions|faqs?)\b/i;

/**
 * Markdown as HTML plus its table of contents (## headings) and the questions of its
 * "## Frequently asked questions" section ([{ question, answer }], for the FAQPage structured data).
 */
export function renderMarkdown(body) {
  const used = new Map();
  const idFor = (text) => {
    const base = slugify(text) || 'section';
    const n = used.get(base) || 0;
    used.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
  const toc = [];
  const renderer = new Renderer();
  renderer.heading = function heading({ tokens, depth, text }) {
    const label = inlineText(text);
    const id = idFor(label);
    if (depth === 2) toc.push({ id, text: label });
    // The page title is the only <h1>: a "# " heading in the file becomes an <h2>.
    const level = Math.max(2, depth);
    return `<h${level} id="${id}">${this.parser.parseInline(tokens)}</h${level}>\n`;
  };
  renderer.table = function table(token) {
    return `<div class="table-scroll">${Renderer.prototype.table.call(this, token)}</div>\n`;
  };
  renderer.link = function link({ href, title, tokens }) {
    const text = this.parser.parseInline(tokens);
    const external = /^https?:\/\//i.test(href || '');
    return `<a href="${escAttr(href || '')}"${title ? ` title="${escAttr(title)}"` : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
  };
  renderer.image = function image({ href, title, text }) {
    return `<img src="${escAttr(href || '')}" alt="${escAttr(text || '')}"${title ? ` title="${escAttr(title)}"` : ''} loading="lazy" decoding="async" />`;
  };
  const marked = new Marked({ gfm: true, renderer });

  const tokens = marked.lexer(body);
  const html = marked.parser(tokens);

  // FAQ: the ### questions under "## Frequently asked questions" and the text below each one.
  const faq = [];
  const start = tokens.findIndex((t) => t.type === 'heading' && t.depth === 2 && FAQ_HEADING.test(inlineText(t.text)));
  if (start >= 0) {
    let current = null;
    const flush = () => {
      if (!current) return;
      const part = Object.assign(current.tokens, { links: tokens.links });
      const answer = plainText(new Marked({ gfm: true }).parser(part));
      if (answer) faq.push({ question: current.question, answer });
      current = null;
    };
    for (const t of tokens.slice(start + 1)) {
      if (t.type === 'heading' && t.depth <= 2) break;
      if (t.type === 'heading' && t.depth === 3) {
        flush();
        current = { question: inlineText(t.text), tokens: [] };
      } else if (current && t.type !== 'space') current.tokens.push(t);
    }
    flush();
  }
  return { html, toc, faq };
}

/**
 * Links to articles that are scheduled for a later day, turned into plain text until the article is live, so an
 * article can link to one that comes out next month without a broken link in between. `index` is the article list
 * (virtual:article-index), `isLive` decides by date (content/frontmatter.js).
 */
export function hideScheduledLinks(html, index, isLive) {
  const scheduled = new Set(index.filter((a) => !isLive(a)).map((a) => a.slug));
  if (!scheduled.size) return html;
  return html.replace(/<a href="\/articles\/([a-z0-9-]+)(?:#[^"]*)?"[^>]*>([\s\S]*?)<\/a>/g, (link, slug, text) =>
    scheduled.has(slug) ? text : link,
  );
}
