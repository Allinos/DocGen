/** Formatting helpers for license screens. */

export const date = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

/** "₹1,250 / year", "$39 for 2 years" — the recommended option of the offer, or ''. Also used by the web app. */
export function priceText(offer) {
  const p = offer?.prices?.find((x) => x.id === offer.recommendedPriceId) || offer?.prices?.[0];
  if (!p) return '';
  let amount;
  try {
    amount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: offer.currency || 'INR', maximumFractionDigits: Number.isInteger(p.price) ? 0 : 2 }).format(p.price);
  } catch {
    amount = `${offer.currency} ${p.price}`;
  }
  return p.durationDays === 365 ? `${amount} / year` : p.durationDays ? `${amount} for ${p.period}` : amount;
}

/** Short text for the sidebar chip / banner. */
export function licenseSummary(license) {
  if (!license) return { tone: 'muted', text: '' };
  if (license.licensed) {
    const l = license.license || {};
    if (l.daysLeft !== null && l.daysLeft !== undefined && l.daysLeft <= 15) {
      return { tone: 'warn', text: `License ends in ${l.daysLeft} ${l.daysLeft === 1 ? 'day' : 'days'}` };
    }
    return { tone: 'good', text: l.planName ? `${l.planName} plan` : 'Licensed' };
  }
  if (license.mode === 'trial') {
    const d = license.trialDaysLeft;
    return { tone: d <= 7 ? 'warn' : 'info', text: `Trial · ${d} ${d === 1 ? 'day' : 'days'} left` };
  }
  if (license.freeDocsLeft > 0) return { tone: 'warn', text: `Trial ended · ${license.freeDocsLeft} free ${license.freeDocsLeft === 1 ? 'document' : 'documents'} left` };
  return { tone: 'bad', text: 'Trial ended' };
}
