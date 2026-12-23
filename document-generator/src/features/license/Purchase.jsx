/**
 * Buy / Renew from inside DocGen, without typing a key or a password:
 *
 *   [ Buy DocGen — ₹1,250 / year ]  → the browser opens the payment page for this computer (license.rs →
 *   server services/handoffs.js); a renewal is signed in by the computer's license, nothing to type
 *   → "Waiting for your payment…"  → the app asks every few seconds (and when its window gets the focus)
 *   → paid: the license is stored here, the app unlocks and says until when.
 *
 * A link opened earlier is checked again at the next start (license.pendingPurchase), so closing the app while
 * paying loses nothing.
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { useAppData } from '../../hooks/useAppData.jsx';
import { useToast } from '../../hooks/useUi.jsx';
import { getOffer, openPurchaseLink, purchaseStatus } from '../../services/licenseService.js';
import { openExternal } from '../../services/systemService.js';
import { countryOf } from '../../config/countries.js';
import { APP_CONFIG } from '../../config/appConfig.js';
import { date, priceText } from './licenseFormat.js';

const POLL_MS = 4000;
/** Stop asking after this long (the next start checks again). */
const WAIT_MS = 2 * 3600000;

const PurchaseContext = createContext(null);

export function PurchaseProvider({ children }) {
  const { license, company, setLicense } = useAppData();
  const toast = useToast();
  const [offer, setOffer] = useState(null);
  const [waiting, setWaiting] = useState(null); // { since, url, opened } while a payment page is open
  const [busy, setBusy] = useState(false);
  const checking = useRef(false);
  const serverConfigured = !!license?.serverConfigured;
  const country = countryOf(company).code;

  useEffect(() => {
    if (!serverConfigured) return;
    getOffer(country === 'XX' ? '' : country)
      .then(setOffer)
      .catch(() => {});
  }, [serverConfigured, country]);

  /** Ask the server once. Returns true when the license arrived. */
  const check = useCallback(
    async ({ quiet = true } = {}) => {
      if (checking.current) return false;
      checking.current = true;
      try {
        const r = await purchaseStatus();
        if (r.status === 'active') {
          await setLicense(r.license);
          setWaiting(null);
          const l = r.license?.license;
          toast.success(l?.expiresAt ? `Thank you! DocGen is active until ${date(l.expiresAt)}.` : 'Thank you! DocGen is active.');
          return true;
        }
        if (r.status === 'none') setWaiting(null);
        else if (!quiet) toast.info('No payment yet. Finish it in the browser — DocGen unlocks by itself.');
      } catch (e) {
        if (!quiet) toast.error(e.message);
      } finally {
        checking.current = false;
      }
      return false;
    },
    [setLicense, toast],
  );

  // While waiting: every few seconds, and at once when the window comes back to the front.
  useEffect(() => {
    if (!waiting) return undefined;
    const tick = () => {
      if (Date.now() - waiting.since > WAIT_MS) setWaiting(null);
      else check();
    };
    const timer = setInterval(tick, POLL_MS);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, [waiting, check]);

  // A payment link from before (the app was closed while paying): check once after the start.
  const pending = !!license?.pendingPurchase;
  useEffect(() => {
    if (!pending || waiting) return undefined;
    const t = setTimeout(() => check(), 2500);
    return () => clearTimeout(t);
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(async () => {
    if (!serverConfigured) {
      openExternal(license?.registerUrl || APP_CONFIG.website).catch((e) => toast.error(e.message));
      return;
    }
    setBusy(true);
    try {
      const r = await openPurchaseLink();
      if (r.fallback) {
        // DocGen could not reach its server from this computer; the website's checkout opened in the browser instead.
        toast.info(
          r.opened
            ? 'DocGen could not connect from this computer, so the DocGen website opened in your browser. Buy there, then come back and choose “Login Using Your Account”.'
            : `DocGen could not connect from this computer. Open ${r.url} in your browser to buy, then choose “Login Using Your Account”.`,
        );
        return;
      }
      setWaiting({ since: Date.now(), url: r.url, opened: !!r.opened });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }, [serverConfigured, license?.registerUrl, toast]);

  const value = { offer, price: priceText(offer), waiting, busy, start, check, cancel: () => setWaiting(null) };
  return <PurchaseContext.Provider value={value}>{children}</PurchaseContext.Provider>;
}

export const usePurchase = () => useContext(PurchaseContext);

/** Renew (a license exists here) or Buy, with the price. While a payment page is open: the waiting panel. */
export function BuyButton({ className = 'btn btn-primary btn-block', testId = 'buy-docgen' }) {
  const { license } = useAppData();
  const purchase = usePurchase();
  if (!purchase) return null;
  const { waiting, busy, start, price } = purchase;
  if (waiting) return <PurchaseWaiting />;
  const renewal = !!license?.license;
  return (
    <button type="button" className={className} onClick={start} disabled={busy} data-testid={testId}>
      <Icon name={renewal ? 'refresh' : 'shield'} size={16} />
      {busy ? ' Opening the payment page…' : ` ${renewal ? 'Renew DocGen' : 'Buy DocGen'}${price ? ` — ${price}` : ''}`}
    </button>
  );
}

/** Shown while the payment page is open in the browser. */
export function PurchaseWaiting() {
  const toast = useToast();
  const { waiting, check, cancel } = usePurchase();
  const [asking, setAsking] = useState(false);
  if (!waiting) return null;
  return (
    <div className="purchase-waiting" role="status" data-testid="purchase-waiting">
      <div className="row gap">
        <span className="spinner small" aria-hidden="true" />
        <strong>Waiting for your payment…</strong>
      </div>
      <p className="small muted">
        {waiting.opened ? 'The payment page is open in your browser.' : 'Open this page in your browser to pay:'} Pay by UPI, card or netbanking — DocGen unlocks by
        itself, nothing to type.
      </p>
      {!waiting.opened && <code className="purchase-url">{waiting.url}</code>}
      <div className="row gap wrap">
        <button type="button" className="btn btn-sm" onClick={() => openExternal(waiting.url).catch((e) => toast.error(e.message))} data-testid="purchase-reopen">
          Open the payment page again
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={asking}
          onClick={async () => {
            setAsking(true);
            await check({ quiet: false });
            setAsking(false);
          }}
          data-testid="purchase-check"
        >
          {asking ? 'Checking…' : 'I have paid — check now'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={cancel} data-testid="purchase-cancel">
          Cancel
        </button>
      </div>
    </div>
  );
}
