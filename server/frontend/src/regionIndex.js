/**
 * The country pages without their text (virtual:region-index, vite.config.js): addresses for the routes, links for
 * the footer and the articles. The pages themselves (with their text) are in regions.js and load only when opened.
 */

import REGION_INDEX from 'virtual:region-index';
import { countryCode } from './content/frontmatter.js';

export { REGION_INDEX };

/** The country page at this address, or null. */
export const regionByPath = (path) => {
  const p = String(path || '').toLowerCase().replace(/\/+$/, '');
  return REGION_INDEX.find((r) => r.path === p) || null;
};

/** The country page for an article's country: its own (Assam for IN-AS), else its country's (India for IN-XX). */
export const regionForCountry = (country) => {
  const c = countryCode(country);
  if (!c) return null;
  return REGION_INDEX.find((r) => r.countries.includes(c)) || REGION_INDEX.find((r) => r.countries.includes(c.slice(0, 2))) || null;
};
