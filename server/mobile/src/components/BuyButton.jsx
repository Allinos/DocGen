/**
 * Buy / Renew from the app, with the price on the button:
 *
 *   [ Renew DocGen — ₹1,250 / year ] → the payment page for this device (lib/license.js purchaseLink; signed in
 *   already when this device has the customer's license or trial) → paid → back in DocGen → the app picks the
 *   license up by itself (App.jsx, checkPurchase) and unlocks. Nothing to type.
 *
 * Browser: the payment page opens in this tab ("Back to DocGen" returns to /app/).
 * Android app: it opens in the phone's browser, with the free account's name and mobile filled in; the app checks
 * when it comes back to the front. Hidden when the server switches buying off for Android (ANDROID_WEB_PURCHASE=off).
 */

import { useEffect, useState } from 'react';
import { countryOf } from '@desktop/config/countries.js';
import { priceText } from '@desktop/features/license/licenseFormat.js';
import Icon from './Icon.jsx';
import { useUi } from './ui.jsx';
import { useApp } from '../data.jsx';
import { getOffer, purchaseLink } from '../lib/license.js';
import { native, openLink } from '../lib/native.js';

let offerCache = null;

/** { product, purchase } from the server, or null (offline / not loaded yet). */
export function useOffer() {
  const { company } = useApp();
  const country = countryOf(company).code;
  const key = country === 'XX' ? '' : country;
  const [offer, setOffer] = useState(offerCache?.key === key ? offerCache.offer : null);
  useEffect(() => {
    if (offerCache?.key === key) return undefined;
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

/** False only when the server switched buying off for the Android app. */
export const purchaseAllowed = (offer) => offer?.purchase !== false;

export default function BuyButton({ className = 'btn btn-primary btn-block', testId = 'buy-docgen', renew, label: fixedLabel, icon }) {
  const { lic, account, payment } = useApp();
  const { toast } = useUi();
  const offer = useOffer();
  const [busy, setBusy] = useState(false);
  if (!purchaseAllowed(offer)) return null;
  const isRenewal = renew ?? !!lic?.license;
  const label = fixedLabel || (isRenewal ? 'Renew DocGen' : 'Buy DocGen');
  const price = priceText(offer?.product);
  const start = async () => {
    setBusy(true);
    try {
      const url = await purchaseLink(native() ? account : null);
      if (native()) {
        await openLink(url);
        payment?.started();
        setBusy(false);
      } else window.location.assign(url);
    } catch (e) {
      toast(e.message, 'bad');
      setBusy(false);
    }
  };
  return (
    <button type="button" className={className} onClick={start} disabled={busy} data-testid={testId}>
      {icon && <Icon name={icon} size={18} />}
      {icon ? ' ' : ''}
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
