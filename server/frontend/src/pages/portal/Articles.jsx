/**
 * Articles: /articles (search, category chips, cards), /articles/category/:category and /articles/:slug (breadcrumbs,
 * table of contents, the article, related articles, a "try DocGen free" box, previous / next).
 * The articles are Markdown files in src/content/articles/ (src/articles.js). Rendered on the server too, so every
 * article can be read — and indexed — without JavaScript; the search box then works as a plain form (?q=).
 */

import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icons.jsx';
import { SiteFooter, SiteHeader } from '../../App.jsx';
import { useEffect, useState } from 'react';
import { articleBody, articleCategories, categoryBySlug, categoryPath, getArticle, liveArticles, loadArticleBody, neighbours, relatedArticles, renderArticle, searchArticles } from '../../articles.js';
import { regionForCountry } from '../../regionIndex.js';
import { Spinner } from '../../components/ui.jsx';
import { NotFoundPage } from './NotFound.jsx';

import { ArticleCard, articleDate } from './ArticleCard.jsx';

export { ArticleCard, articleDate };

function Breadcrumbs({ items }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((item, i) => (
          <li key={item.label}>{item.to && i < items.length - 1 ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

/** The DocGen box at the end of every article. */
function TryDocGen() {
  return (
    <aside className="article-cta" data-testid="article-cta">
      <div>
        <strong>Make this document in DocGen</strong>
        <p>
          GST invoices, quotations, delivery challans, receipts and letters with your logo — on Windows, Mac and Linux, works offline. Try the
          desktop software free, or start free with the Android app.
        </p>
      </div>
      <div className="hero-cta">
        <Link className="btn btn-primary" to="/free-download" data-testid="article-cta-download">
          <Icon name="download" size={17} /> Free Download
        </Link>
        <a className="btn" href="/#pricing">
          See pricing
        </a>
      </div>
    </aside>
  );
}

/** Chips: All + one per category (links, so they also work without JavaScript and can be crawled). */
function CategoryChips({ active }) {
  const cats = articleCategories();
  const total = liveArticles().length;
  return (
    <nav className="chips" aria-label="Article categories" data-testid="article-categories">
      <Link to="/articles" className={`chip ${active ? '' : 'active'}`} aria-current={active ? undefined : 'page'}>
        All ({total})
      </Link>
      {cats.map((c) => (
        <Link key={c.slug} to={`/articles/category/${c.slug}`} className={`chip ${active === c.slug ? 'active' : ''}`} aria-current={active === c.slug ? 'page' : undefined}>
          {c.name} ({c.count})
        </Link>
      ))}
    </nav>
  );
}

/** /articles and /articles/category/:category. */
export default function ArticlesIndex() {
  const { category: catSlug } = useParams();
  const [params, setParams] = useSearchParams();
  // The search words live in the address (?q=), so a category link starts a fresh list and the form works without JavaScript.
  const query = params.get('q') || '';
  const category = catSlug ? categoryBySlug(catSlug) : null;
  if (catSlug && !category) return <NotFoundPage />;
  const all = liveArticles();
  const inCategory = category ? all.filter((a) => a.category === category.name) : all;
  const found = searchArticles(query, inCategory);
  const onSearch = (v) => setParams(v ? { q: v } : {}, { replace: true });
  return (
    <div className="site">
      <SiteHeader nav />
      <main className="articles-page" data-testid="articles-page">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Articles', to: '/articles' }, ...(category ? [{ label: category.name }] : [])]} />
        <header className="articles-head">
          <h1>{category ? `${category.name} articles` : 'Articles & guides for small businesses'}</h1>
          <p className="lp-lead">
            {category
              ? category.name === 'Assam & Northeast'
                ? 'Guides for shops, traders, contractors and service firms in Assam and the Northeast: GST, invoices, e-way bills and the documents you need.'
                : `Practical ${category.name.toLowerCase()} guides for small businesses in India and abroad, with examples and free templates in DocGen.`
              : 'Invoices, quotations, GST, VAT, sales tax, business letters and HR documents — clear, practical guides for India, Assam and businesses worldwide.'}
          </p>
          <form className="article-search" role="search" action={category ? `/articles/category/${category.slug}` : '/articles'} method="get" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="article-q" className="sr-only">
              Search articles
            </label>
            <Icon name="search" size={18} />
            <input id="article-q" type="search" name="q" value={query} onChange={(e) => onSearch(e.target.value)} placeholder="Search articles — e.g. GST invoice, quotation, offer letter" data-testid="article-search" />
          </form>
        </header>
        {all.length > 0 && <CategoryChips active={category?.slug} />}
        {found.length ? (
          <div className="article-grid" data-testid="article-list">
            {found.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        ) : (
          <p className="articles-empty muted" data-testid="articles-empty">
            {all.length ? `No articles match “${query}”.` : 'Our first articles are on their way.'} Browse <Link to="/articles">all articles</Link> or ask us in{' '}
            <Link to="/support">Help &amp; Support</Link>.
          </p>
        )}
        <TryDocGen />
      </main>
      <SiteFooter />
    </div>
  );
}

/** /articles/:slug */
export function ArticlePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const article = getArticle(slug);
  // The article's text is its own small file: loaded when the article is opened (at once on the server).
  const [, setLoaded] = useState(0);
  const ready = Boolean(article) && articleBody(article.slug) !== undefined;
  useEffect(() => {
    if (article && !ready) loadArticleBody(article.slug).then(() => setLoaded((n) => n + 1), () => {});
  }, [article, ready]);
  if (!article) return <NotFoundPage />;
  if (!ready) {
    return (
      <div className="site">
        <SiteHeader nav />
        <Spinner />
      </div>
    );
  }
  const { html, toc } = renderArticle(article);
  const region = regionForCountry(article.country);
  const related = relatedArticles(article, 4);
  const { newer, older } = neighbours(article);
  // Links inside the article to other pages of the website open without reloading the page.
  const onBodyClick = (e) => {
    const a = e.target.closest?.('a');
    const href = a?.getAttribute('href') || '';
    if (!a || !href.startsWith('/') || href.startsWith('//') || a.target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (/^\/(api|app|admin|uploads)\b|\.[a-z0-9]{2,5}$/i.test(href)) return;
    e.preventDefault();
    navigate(href);
  };
  return (
    <div className="site">
      <SiteHeader nav />
      <main className="article-layout" data-testid="article-page">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Articles', to: '/articles' }, { label: article.category, to: categoryPath(article.category) }, { label: article.title }]} />
        <article className="article">
          <header className="article-header">
            <Link to={categoryPath(article.category)} className="lp-eyebrow">
              {article.category}
            </Link>
            <h1 data-testid="article-title">{article.title}</h1>
            {article.description && <p className="article-standfirst">{article.description}</p>}
            <p className="article-meta">
              {article.updated && article.updated !== article.date ? 'Updated ' : 'Published '}
              <time dateTime={article.updated || article.date}>{articleDate(article.updated || article.date)}</time> · {article.readingTime} min read · by the DocGen team
            </p>
          </header>
          {toc.length > 2 && (
            <nav className="article-toc" aria-label="Contents" data-testid="article-toc">
              <strong>In this article</strong>
              <ol>
                {toc.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {/* Our own Markdown files (src/content/articles), rendered by src/articles.js — never visitor input. */}
          {/* eslint-disable-next-line react/no-danger, jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div className="article-body" data-testid="article-body" onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: html }} />
          <TryDocGen />
          {region && (
            <p className="article-region" data-testid="article-region">
              Running a business in {region.label}? See <Link to={region.path}>{region.heading}</Link>.
            </p>
          )}
          {(older || newer) && (
            <nav className="article-pager" aria-label="More articles">
              {older ? (
                <Link to={`/articles/${older.slug}`} rel="prev" data-testid="article-prev">
                  <small>← Previous</small>
                  <span>{older.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {newer && (
                <Link to={`/articles/${newer.slug}`} rel="next" className="next" data-testid="article-next">
                  <small>Next →</small>
                  <span>{newer.title}</span>
                </Link>
              )}
            </nav>
          )}
        </article>
        {related.length > 0 && (
          <section className="article-related" aria-labelledby="related-title" data-testid="article-related">
            <h2 id="related-title">Related articles</h2>
            <div className="article-grid">
              {related.map((a) => (
                <ArticleCard key={a.slug} article={a} headingLevel={3} />
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/** main.jsx: on an article's address, load its text before the app starts, so the server-rendered page is replaced only once. */
export function prepareArticle(pathname) {
  const m = String(pathname || '').match(/^\/articles\/([a-z0-9_-]+)\/?$/i);
  const article = m ? getArticle(m[1]) : null;
  return article ? loadArticleBody(article.slug) : Promise.resolve(false);
}
