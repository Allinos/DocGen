/** First start: activate with the license key or the account; and the screens shown when a license stops working. */

import { useState } from 'react';
import { Field, Input, useUi } from '../components/ui.jsx';
import InstallBanner from '../components/InstallBanner.jsx';
import BuyButton, { PaymentWaiting } from '../components/BuyButton.jsx';
import { activateWithKey, activateWithLogin, formatKey, refresh, signOut } from '../lib/license.js';
import { shortDate, useApp } from '../data.jsx';

function Logo() {
  return (
    <div className="gate-logo">
      <img src="/app/icons/icon-192.png" alt="" />
      <span className="wordmark">
        <span className="wm-doc">Doc</span>
        <span className="wm-gen">Gen</span>
      </span>
    </div>
  );
}

export default function Activation({ onDone, message }) {
  // Shown in the browser only: the web app is for customers with a license (the Android app has its own free plan).
  const [mode, setMode] = useState('key');
  const [key, setKey] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(message || '');
  const valid = mode === 'key' ? /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key) : email.includes('@') && password.length > 0;
  const choose = (next) => {
    setError('');
    setMode(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'key') await activateWithKey(key);
      else await activateWithLogin(email.trim(), password);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gate" data-testid="activation">
      <Logo />
      <div>
        <h1>Activate DocGen</h1>
        <p className="muted">
          <span data-testid="paid-only">DocGen on the web is for customers with a license. </span>
          {mode === 'key'
            ? 'Enter your license key once. DocGen remembers it on this device while the license is valid.'
            : 'Sign in with the email and password of your DocGen account — the one your license belongs to.'}
        </p>
      </div>
      <PaymentWaiting />
      <div className="segmented" role="tablist">
        <button className={mode === 'key' ? 'active' : ''} onClick={() => choose('key')} role="tab" aria-selected={mode === 'key'} data-testid="mode-key">
          License key
        </button>
        <button className={mode === 'login' ? 'active' : ''} onClick={() => choose('login')} role="tab" aria-selected={mode === 'login'} data-testid="mode-login">
          Email & password
        </button>
      </div>
      <form className="form" onSubmit={submit}>
        {mode === 'key' ? (
          <Field label="License key" hint="From your account (My License) or the purchase email">
            <Input
              className="input code-input"
              value={key}
              onChange={(v) => setKey(formatKey(v))}
              placeholder="AB12-CD34-EF56"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              data-testid="license-key"
            />
          </Field>
        ) : (
          <>
            <Field label="Email">
              <Input placeholder="you@example.com" type="email" value={email} onChange={setEmail} autoComplete="username" data-testid="login-email" />
            </Field>
            <Field label="Password">
              <Input placeholder="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" data-testid="login-password" />
            </Field>
          </>
        )}
        {error && (
          <div className="alert alert-bad" role="alert" data-testid="activation-error">
            {error}
          </div>
        )}
        <button className="btn btn-primary btn-block" disabled={!valid || busy} data-testid="activate">
          {busy ? 'Activating…' : 'Activate'}
        </button>
      </form>
      <div className="buy-line">
        <BuyButton className="btn btn-block" testId="activation-buy" renew={false} />
        <p className="small muted center" style={{ margin: 0 }}>
          No license yet? One license works on your computer, in this browser and on your phones. DocGen unlocks by itself once paid.
        </p>
      </div>
      <InstallBanner />
    </div>
  );
}

/** License expired, suspended, or not checked online for too long. */
export function Locked() {
  const { lic, reload } = useApp();
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const l = lic.license;
  const text =
    lic.state === 'expired'
      ? `Your DocGen license ended on ${shortDate(l.expiresAt)}. Renew it here — DocGen unlocks by itself once paid. Your documents are safe on this device.`
      : lic.state === 'blocked'
        ? 'Your DocGen license is not active. Please contact info.reyven@gmail.com.'
        : 'DocGen needs to check your license once. Please connect to the internet and tap “Check again”.';
  const again = async () => {
    setBusy(true);
    try {
      await refresh();
      const next = await reload();
      if (next.state !== 'active') toast(next.state === 'none' ? 'This phone was removed from the license.' : 'The license is still not active.', 'bad');
    } catch (e) {
      toast(e.message, 'bad');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="gate" data-testid="locked">
      <Logo />
      <h1>{lic.state === 'offline' ? 'Connect to the internet' : 'License not active'}</h1>
      <div className={`alert ${lic.state === 'offline' ? 'alert-info' : 'alert-warn'}`}>{text}</div>
      <PaymentWaiting />
      {lic.state === 'expired' && <BuyButton testId="renew-online" renew />}
      <button className="btn btn-block" onClick={again} disabled={busy} data-testid="check-again">
        {busy ? 'Checking…' : 'Check again'}
      </button>
      <button
        className="btn btn-block btn-danger"
        onClick={async () => {
          await signOut();
          await reload();
        }}
      >
        Use another license key
      </button>
    </div>
  );
}
