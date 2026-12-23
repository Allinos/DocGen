/** An article's card in the lists (/articles, related articles, country pages) and its date format. */

import { Link } from 'react-router-dom';
import { categoryPath } from '../../articles.js';

/** "20 Nov 2026" (the date in the file, whatever the time zone of the server or the visitor). */
export const articleDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

export function ArticleCard({ article, headingLevel = 2 }) {
  const H = `h${headingLevel}`;
  return (
    <article className="article-card" data-testid="article-card">
      <Link to={categoryPath(article.category)} className="article-card-cat">
        {article.category}
      </Link>
      <H className="article-card-title">
        <Link to={`/articles/${article.slug}`}>{article.title}</Link>
      </H>
      {article.description && <p>{article.description}</p>}
      <span className="article-meta">
        <time dateTime={article.updated || article.date}>{articleDate(article.updated || article.date)}</time> · {article.readingTime} min read
      </span>
    </article>
  );
}
