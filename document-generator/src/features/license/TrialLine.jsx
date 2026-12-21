import { useAppData } from '../../hooks/useAppData.jsx';
import { usePurchase } from './Purchase.jsx';

/** Same as the license shown in the sidebar when this many days or fewer remain. */
const SHOW_LICENSE_DAYS = 30;

/**
 * Thin line with the remaining days: of the 15-day trial (then the free documents left), or of the license
 * once it has 30 days or fewer left (amber). Clicking it opens the payment page (Buy / Renew, Purchase.jsx).
 */
export default function TrialLine() {
  const { license } = useAppData();
  const purchase = usePurchase();
  const buy = () => purchase?.start();
  const priceNote = purchase?.price ? ` (${purchase.price})` : '';
  const daysLeft = license?.license?.daysLeft;
  if (license?.licensed && daysLeft !== null && daysLeft !== undefined && daysLeft <= SHOW_LICENSE_DAYS) {
    const left = Math.max(0, daysLeft);
    return (
      <button type="button" className="trial-line license-ending" onClick={buy} title={`Your license ends in ${left} ${left === 1 ? 'day' : 'days'}. Click to renew${priceNote}.`} data-testid="license-line">
        <span className="trial-line-bar">
          <span style={{ width: `${Math.min(100, (left / SHOW_LICENSE_DAYS) * 100)}%` }} />
        </span>
        <span className="trial-line-days">
          {left} {left === 1 ? 'Day' : 'Days'}
        </span>
      </button>
    );
  }
  if (license?.mode === 'expired' && license.freeDocsLeft > 0) {
    const n = license.freeDocsLeft;
    return (
      <button type="button" className="trial-line license-ending" onClick={buy} title={`Trial ended: ${n} free ${n === 1 ? 'document' : 'documents'} left. Click to buy DocGen${priceNote}.`} data-testid="free-line">
        <span className="trial-line-bar">
          <span style={{ width: `${Math.min(100, (n / (license.freeDocsLimit || 3)) * 100)}%` }} />
        </span>
        <span className="trial-line-days">
          {n} {n === 1 ? 'Doc' : 'Docs'}
        </span>
      </button>
    );
  }
  if (license?.mode !== 'trial') return null;
  const left = Math.max(0, license.trialDaysLeft);
  const pct = Math.min(100, (left / (license.trialDays || 15)) * 100);
  return (
    <button type="button" className="trial-line" onClick={buy} title={`Free trial: ${left} ${left === 1 ? 'day' : 'days'} remaining. Click to buy DocGen${priceNote}.`} data-testid="trial-line">
      <span className="trial-line-bar">
        <span style={{ width: `${pct}%` }} />
      </span>
      <span className="trial-line-days">
        {left} {left === 1 ? 'Day' : 'Days'}
      </span>
    </button>
  );
}
