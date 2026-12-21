/**
 * Buy / Renew from the web app, with the price on the button:
 *
 *   [ Renew DocGen — ₹1,250 / year ] → the payment page for this browser (lib/license.js purchaseLink; signed in
 *   already when this browser has the customer's license or trial) → paid → "Back to DocGen" → the app picks the
 *   license up by itself (App.jsx, checkPurchase) and unlocks. Nothing to type.
 *
 * In the Android app it stays a plain link to the account (the Android app has its own Buy screen).
 */

import { useEffect, useState } from 'react';
import { countryOf } from '@desktop/config/countries.js';
import { priceText } from '@desktop/features/license/licenseFormat.js';
import { useUi } from './ui.jsx';
import { useApp } from '../data.jsx';
import { getOffer, purchaseLink } from '../lib/license.js';
import { native } from '../lib/native.js';

let offerCache = null;

export function useOffer() {
  const { company } = useApp();
  const country = countryOf(company).code;
  const key = country === 'XX' ? '' : country;
  const [offer, setOffer] = useState(offerCache?.key === key ? offerCache.offer : null);
  useEffect(() => {
    if (native() || offerCache?.key === key) return;
    let live = true;
    getOffer(key).then((o) => {
      if (o) offerCache = { key, offer: o };
      if (live) setOffer(o);
    });
    return () => {
      live = false;
    };
  }, [key]);
  return offer;
}

export default function BuyButton({ className = 'btn btn-primary btn-block', testId = 'buy-docgen', renew }) {
  const { lic } = useApp();
  const { toast } = useUi();
  const offer = useOffer();
  const [busy, setBusy] = useState(false);
  const isRenewal = renew ?? !!lic?.license;
  const label = isRenewal ? 'Renew DocGen' : 'Buy DocGen';
  const price = priceText(offer);
  if (native()) {
    return (
      <a className={className} href="/account/services" data-testid={testId}>
        {label}
      </a>
    );
  }
  const start = async () => {
    setBusy(true);
    try {
      window.location.assign(await purchaseLink());
    } catch (e) {
      toast(e.message, 'bad');
      setBusy(false);
    }
  };
  return (
    <button type="button" className={className} onClick={start} disabled={busy} data-testid={testId}>
      {busy ? 'Opening the payment page…' : price ? `${label} — ${price}` : label}
    </button>
  );
}

/** Shown while a payment started here is not confirmed yet (bank transfer, or the page was closed). */
export function PaymentWaiting() {
  const { payment } = useApp();
  const [busy, setBusy] = useState(false);
  if (!payment?.waiting) return null;
  return (
    <div className="alert alert-info" data-testid="payment-waiting">
      Waiting for your payment. DocGen unlocks by itself as soon as it is confirmed.{' '}
      <button
        type="button"
        className="link-btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await payment.check(true);
          setBusy(false);
        }}
        data-testid="payment-check"
      >
        {busy ? 'Checking…' : 'Check now'}
      </button>
    </div>
  );
}
