/**
 * A country page (/gst-billing-software-assam, /invoice-software-uk …): what DocGen does for businesses there, the
 * country's invoice rules in short, the articles written for that country and a free trial. The text is Markdown in
 * src/content/regions/ (regions.js); rendered on the server too, so it can be read and indexed without JavaScript.
 */

import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icons.jsx';
import { SiteFooter, SiteHeader } from '../../App.jsx';
import { articlesForCountry } from '../../content/frontmatter.js';
import { regionByPath, renderRegion } from '../../regions.js';
import { liveArticles } from '../../articles.js';
import { ArticleCard } from './ArticleCard.jsx';
import { NotFoundPage } from './NotFound.jsx';

export default function RegionPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const region = regionByPath(pathname);
  if (!region) return <NotFoundPage />;
  const { html, toc } = renderRegion(region);
  const guides = articlesForCountry(liveArticles(), region.countries).slice(0, 12);
  // Links inside the text to other pages of the website open without reloading the page.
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
      <main className="article-layout region-page" data-testid="region-page">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <span aria-current="page">{region.label}</span>
            </li>
          </ol>
        </nav>
        <article className="article">
          <header className="article-header">
            <span className="lp-eyebrow">DocGen in {region.label}</span>
            <h1 data-testid="region-title">{region.heading}</h1>
            {region.description && <p className="article-standfirst">{region.description}</p>}
            <div className="hero-cta">
              <Link className="btn btn-primary" to="/free-download" data-testid="region-download">
                <Icon name="download" size={17} /> Free Download
              </Link>
              <a className="btn" href="/#pricing">
                See pricing
              </a>
              <Link className="btn" to="/mobile">
                Mobile app
              </Link>
            </div>
          </header>
          {toc.length > 2 && (
            <nav className="article-toc" aria-label="Contents">
              <strong>On this page</strong>
              <ol>
                {toc.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {/* Our own Markdown files (src/content/regions), rendered by src/markdown.js — never visitor input. */}
          {/* eslint-disable-next-line react/no-danger, jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div className="article-body" data-testid="region-body" onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: html }} />
        </article>
        {guides.length > 0 && (
          <section className="article-related" aria-labelledby="region-guides" data-testid="region-guides">
            <h2 id="region-guides">Guides for businesses in {region.label}</h2>
            <div className="article-grid">
              {guides.map((a) => (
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
