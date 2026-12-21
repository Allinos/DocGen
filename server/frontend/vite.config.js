import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { articleMeta, fileSlug, parseFrontMatter, regionMeta, sortArticles } from './src/content/frontmatter.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const articlesDir = path.join(root, 'src', 'content', 'articles');
const regionsDir = path.join(root, 'src', 'content', 'regions');

/**
 * A light list built from a folder of Markdown files, without their text, as a virtual module:
 *   `import ARTICLE_INDEX from 'virtual:article-index'` — the articles (title, description, date, category, country …)
 *     for the footer, the home page and the article lists; each article's text is its own small file that loads only
 *     when that article is opened (src/articles.js). Scheduled articles are in the list and are filtered by date
 *     wherever it is shown (content/frontmatter.js isLive), so they appear on their day without a new build.
 *   `import REGION_INDEX from 'virtual:region-index'` — the country pages (address, title, country) for the routes and
 *     the footer.
 */
function markdownIndex(id, dir, build) {
  const resolved = `\0${id}`;
  return {
    name: `docgen-${id.replace(/^virtual:/, '')}`,
    resolveId: (source) => (source === id ? resolved : null),
    load(source) {
      if (source !== resolved) return null;
      const items = [];
      if (fs.existsSync(dir)) {
        this.addWatchFile(dir);
        for (const file of fs.readdirSync(dir).sort()) {
          const slug = fileSlug(file);
          if (!slug) continue;
          const full = path.join(dir, file);
          this.addWatchFile(full);
          const { data, body } = parseFrontMatter(fs.readFileSync(full, 'utf8'));
          const item = build(slug, data, body);
          if (item) items.push(item);
        }
      }
      return `export default ${JSON.stringify(id === 'virtual:article-index' ? sortArticles(items) : items.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label)))};`;
    },
    configureServer(server) {
      // npm run dev: a new or changed file shows without restarting.
      server.watcher.add(dir);
      const refresh = (file) => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
      };
      server.watcher.on('add', refresh).on('change', refresh).on('unlink', refresh);
    },
  };
}

const articleIndex = () =>
  markdownIndex('virtual:article-index', articlesDir, (slug, data, body) => {
    const meta = articleMeta(slug, data, body);
    return meta.draft ? null : meta;
  });
const regionIndex = () => markdownIndex('virtual:region-index', regionsDir, (slug, data, body) => regionMeta(slug, data, body));

// The frontend is served by the backend on the backend's port (run from server/):
//   npm start    → builds frontend/dist when needed, then serves it
//   npm run dev  → Vite runs inside the server (live reload), same port
export default defineConfig({
  root,
  plugins: [react(), articleIndex(), regionIndex()],
  build: { chunkSizeWarningLimit: 800 },
  // The server renderer (dist-ssr) needs no copy of public/.
  ...(process.argv.includes('--ssr') ? { publicDir: false } : {}),
});
