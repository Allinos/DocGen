import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App, { loadArticles, loadRegions } from './App.jsx';
import { regionByPath } from './regionIndex.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { captureAttribution } from './attribution.js';
import './styles.css';

captureAttribution();

const start = () =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );

// An article or country page: load its code (and the article's text) first, so the server-rendered page is replaced
// only once they are ready.
const { pathname } = window.location;
if (/^\/articles(\/|$)/.test(pathname))
  loadArticles()
    .then((m) => m.prepareArticle?.(pathname))
    .catch(() => {})
    .finally(start);
else if (regionByPath(pathname)) loadRegions().catch(() => {}).finally(start);
else start();
