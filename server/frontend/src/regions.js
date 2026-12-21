/**
 * Country pages (src/content/regions/*.md): landing pages for the businesses of one country or state, such as
 * /gst-billing-software-assam or /invoice-software-uk. Front matter: content/frontmatter.js regionMeta. Rendered on the
 * server (entry-server.jsx) and by pages/portal/RegionPage.jsx, which loads with this module only when one is opened.
 */

import ARTICLE_INDEX from 'virtual:article-index';
import { isLive, parseFrontMatter } from './content/frontmatter.js';
import { hideScheduledLinks, renderMarkdown } from './markdown.js';
import { REGION_INDEX, regionByPath } from './regionIndex.js';

const files = import.meta.glob('./content/regions/*.md', { query: '?raw', import: 'default', eager: true });
const bodies = new Map(Object.entries(files).map(([file, raw]) => [file.replace(/^.*\/|\.md$/g, '').toLowerCase(), parseFrontMatter(raw).body]));

export { REGION_INDEX, regionByPath };

const rendered = new Map();
/** The page as HTML with its table of contents and FAQ. */
export function renderRegion(region) {
  if (!rendered.has(region.name)) rendered.set(region.name, renderMarkdown(bodies.get(region.name) || ''));
  const out = rendered.get(region.name);
  // Links to articles scheduled for a later day stay plain text until then.
  return { ...out, html: hideScheduledLinks(out.html, ARTICLE_INDEX, (a) => isLive(a)) };
}
