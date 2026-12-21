/**
 * Paying from an app or from a reminder email, without passwords or keys:
 *
 *  - /pay/<id>   the Buy / Renew button in the desktop app or the browser app. Signs the customer in when the app
 *                knew them, then Services (with their license chosen) or /buy; the payment carries the link, and the
 *                app activates the license by itself (backend services/handoffs.js).
 *  - /renew?token=…   the button in a renewal reminder email: that license, its prices and the payment — no
 *                sign-in at all (backend services/reminders.js).
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { clientApi, date, money } from '../../api.js';
import { ErrorText, Spinner } from '../../components/ui.jsx';
import { TERMS_REQUIRED, TermsCheck, usePayment } from '../../components/Payment.jsx';
import Icon from '../../components/Icons.jsx';
import { pixelCookies } from '../../pixel.js';
import { SiteFooter, SiteHeader, useAuth } from '../../App.jsx';
import { ANDROID_RETURN, clearHandoff, deviceText, getHandoff, saveHandoff } from '../../handoff.js';
import { PriceTiles } from './Services.jsx';

/** /pay/<id> */
export function PayLinkPage() {
  const { id } = useParams();
  const { client } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    if (client.user === undefined) return undefined;
    let live = true;
    clientApi
      .post(`/handoff/${encodeURIComponent(id)}/open`)
      .then((r) => {
        if (!live) return;
        saveHandoff({ id, ...r.handoff });
        if (r.token) client.signIn(r.token, r.client);
        const signedIn = !!r.token || !!client.user;
        const to = signedIn ? `/account/services${r.extendLicenseId ? `?extend=${r.extendLicenseId}` : ''}` : '/buy';
        navigate(to, { replace: true });
      })
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [id, client.user === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="site">
      <SiteHeader />
      <main className="checkout-page">
        {error ? (
          <div className="success center" data-testid="pay-link-error">
            <h1>This payment link has expired</h1>
            <p className="muted">{error.code === 'HANDOFF_EXPIRED' ? 'Open DocGen and tap Buy or Renew again — it opens a new link.' : error.message}</p>
            <Link className="btn btn-primary" to="/buy">
              Buy DocGen here instead
            </Link>
          </div>
        ) : (
          <div className="center" data-testid="pay-link-opening">
            <Spinner />
            <p className="muted">Opening the payment page…</p>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/** Above the payment form: which app the purchase is for. */
export function HandoffBanner() {
  const h = getHandoff();
  if (!h) return null;
  return (
    <div className="alert alert-info" data-testid="handoff-banner">
      <Icon name={h.source === 'web' ? 'globe' : h.source === 'android' ? 'phone' : 'monitor'} size={16} /> {h.renewal ? 'Renewing' : 'Activating'} {deviceText(h)}. After the payment it
      unlocks by itself — nothing to type.
    </div>
  );
}

/** After the payment: what happens in the app now. Clears the remembered link. */
export function HandoffDone() {
  const [h] = useState(getHandoff);
  useEffect(() => {
    if (h) clearHandoff();
  }, [h]);
  if (!h) return null;
  return (
    <div className="card handoff-done" data-testid="handoff-done">
      <strong>
        <Icon name="check" size={16} strokeWidth={2.6} /> {deviceText(h)} is being activated
      </strong>
      {h.source === 'web' ? (
        <>
          <p className="muted small">Go back to DocGen — it is ready to use.</p>
          <a className="btn btn-primary" href="/app/" data-testid="handoff-back">
            Back to DocGen
          </a>
        </>
      ) : h.source === 'android' ? (
        <>
          <p className="muted small">Go back to the DocGen app: Premium is switched on by itself — no key to type.</p>
          <a className="btn btn-primary" href={ANDROID_RETURN} data-testid="handoff-back">
            Back to DocGen
          </a>
        </>
      ) : (
        <p className="muted small">Go back to the DocGen window: it unlocks by itself within a few seconds. You can close this tab.</p>
      )}
    </div>
  );
}

/** /renew?token=… (renewal reminder emails). */
export function RenewLinkPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { pay, element } = usePayment();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [priceId, setPriceId] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    clientApi
      .post('/renew-link/info', { token })
      .then(setInfo)
      .catch(setError);
  }, [token]);

  const product = info?.product;
  const prices = product?.prices || [];
  const price = prices.find((p) => p.id === priceId) || prices.find((p) => p.durationDays === 365) || prices[0];
  const l = info?.license;
  const from = l ? Math.max(Date.now(), Date.parse(l.expiresAt)) : Date.now();
  const newEnd = price?.durationDays ? new Date(from + price.durationDays * 86400000).toISOString() : null;

  const submit = async () => {
    if (!accepted) return setTermsError(TERMS_REQUIRED);
    setBusy(true);
    setError(null);
    try {
      const started = await clientApi.post('/renew-link/checkout', { token, priceId: price.id, acceptTerms: true, country: product.pricingCountry, tracking: pixelCookies() });
      const r = await pay(started, (body) => clientApi.post('/checkout/confirm', { checkoutToken: started.checkoutToken, ...body }));
      if (r?.license) setDone(r.license);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  let body;
  if (done) {
    body = (
      <div className="success" data-testid="renew-done">
        <span className="success-icon">
          <Icon name="check" size={28} strokeWidth={2.6} />
        </span>
        <div className="center">
          <h1>Renewed — thank you!</h1>
          <p className="muted">
            License {done.code} is valid until <b data-testid="renew-done-expiry">{date(done.expiresAt)}</b>.
          </p>
          <p className="muted">DocGen on your computer and phones picks up the new date by itself (or tap “Check again” in the app). We have emailed the receipt.</p>
        </div>
      </div>
    );
  } else if (!info) {
    body = error ? (
      <div className="success center" data-testid="renew-link-error">
        <h1>This renewal link has expired</h1>
        <p className="muted">{error.message}</p>
        <Link className="btn btn-primary" to="/login?next=/account/services">
          Sign in to renew
        </Link>
      </div>
    ) : (
      <Spinner />
    );
  } else {
    body = (
      <div className="checkout renew-link">
        <div>
          <h1>Renew DocGen</h1>
          <p className="muted" style={{ marginBottom: 18 }}>
            Hi {info.customer.name.split(' ')[0]} — renew your license in one minute. No sign-in needed.
          </p>
          <div className="card" data-testid="renew-license">
            <span className="muted small">License</span>
            <div className="code">{l.code}</div>
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              {l.product} · {l.status === 'expired' ? 'ended on' : 'valid until'} <b>{date(l.expiresAt)}</b>
            </p>
          </div>
          {price ? (
            <div className="card form" style={{ marginTop: 16 }}>
              <PriceTiles prices={prices} value={price.id} onChange={setPriceId} currency={product.currency} />
              <div className="order-line">
                <span>New end date</span>
                <strong data-testid="renew-new-expiry">{newEnd ? date(newEnd) : 'Lifetime'}</strong>
              </div>
              <ErrorText error={error} />
              <TermsCheck
                checked={accepted}
                onChange={(v) => {
                  setAccepted(v);
                  if (v) setTermsError('');
                }}
                error={termsError}
              />
              <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={busy} data-testid="renew-pay">
                {busy ? 'Opening payment…' : `Renew · ${money(price.price, product.currency)}`}
              </button>
              <div className="secure-note">
                <Icon name="lock" size={14} /> One-time payment, no auto-debit · UPI, cards, netbanking
              </div>
            </div>
          ) : (
            <p className="muted">DocGen is not on sale right now. Please write to us.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="site">
      <SiteHeader />
      <main className="checkout-page">{body}</main>
      {element}
      <SiteFooter />
    </div>
  );
}
