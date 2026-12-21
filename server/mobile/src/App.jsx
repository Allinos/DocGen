/**
 * DocGen Mobile: license gate → first-start setup → app with bottom tabs
 * (Dashboard · Documents · Products & Services · Settings).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { saveSettings as persistSettings } from '@desktop/services/settingsService.js';
import { enabledModules } from '@desktop/config/partyModules.js';
import Icon from './components/Icon.jsx';
import { UiProvider, go, useRoute, useUi } from './components/ui.jsx';
import { checkPurchase, hasPendingPurchase, refresh, refreshTrial, status, trialStatus, spendTrialDocument } from './lib/license.js';
import { setNewDocumentGate } from './engine/api.js';
import { AppCtx, loadData, shortDate } from './data.jsx';
import Activation, { Locked } from './screens/Activation.jsx';
import Setup from './screens/Setup.jsx';
import Dashboard from './screens/Dashboard.jsx';
import Documents from './screens/Documents.jsx';
import Editor from './screens/Editor.jsx';
import View from './screens/View.jsx';
import Products from './screens/Products.jsx';
import Parties from './screens/Parties.jsx';
import PartyLedger from './screens/PartyLedger.jsx';
import Settings, { SettingsSection } from './screens/Settings.jsx';
import Reports from './screens/Reports.jsx';
import { AccountGate, Welcome, nativeAccount } from './screens/Android.jsx';
import { bridge, native, reportScreen } from './lib/native.js';
import { setFreePlan } from './lib/plan.js';
import { setDialCode } from './lib/notify.js';
import { dialCodeOf } from '@desktop/config/countries.js';

const TABS = [
  ['/', 'Dashboard', 'home'],
  ['/documents', 'Documents', 'docs'],
  ['/products', 'Products', 'box'],
  ['/settings', 'Settings', 'settings'],
];
/** Customers & Vendors: a tab of its own once the feature is switched on (Settings → Features). */
const PARTIES_TAB = ['/parties/all', 'Parties', 'users', '/parties'];

/** Android app: simple reports, always the rightmost tab. */
const REPORTS_TAB = ['/reports', 'Reports', 'chart'];

/** The bottom tabs for these settings: [path, label, icon, matching path prefix?]. */
export const tabsFor = (settings, android = native()) => {
  const tabs = enabledModules(settings || {}).length ? [...TABS.slice(0, 3), PARTIES_TAB, TABS[3]] : TABS;
  // Android: Home opens first (Dashboard with the bills), Reports is the last item on the right.
  return android ? [['/', 'Home', 'home'], ...tabs.slice(1), REPORTS_TAB] : tabs;
};
const tabMatches = ([p, , , prefix], path) => (p === '/' ? path === '/' : path === p || path.startsWith(prefix ? `${prefix}/` : p));

function TabBar({ path, tabs }) {
  const current = tabs.find((t) => tabMatches(t, path))?.[0];
  return (
    // minmax(0, 1fr): six tabs (Android with Customers & Vendors) must fit a 360-px phone; long labels shrink, never push.
    <nav className={`tabbar no-print${tabs.length > 5 ? ' many' : ''}`} aria-label="Main" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map(([p, label, icon]) => (
        <button key={p} className={current === p ? 'active' : ''} onClick={() => go(p)} aria-current={current === p ? 'page' : undefined} data-testid={`tab-${label.toLowerCase()}`}>
          <span className="tab-icon">
            <Icon name={icon} size={21} />
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}

function Screen({ path, query }) {
  let m;
  // Android free plan: the free account first (AccountGate), then the new document.
  if ((m = /^\/doc\/new\/([A-Z_]+)$/.exec(path)))
    return (
      <AccountGate>
        <Editor key={`${path}?${query.from || ''}${query.party || ''}`} typeId={m[1]} query={query} />
      </AccountGate>
    );
  if ((m = /^\/doc\/(\d+)\/edit$/.exec(path))) return <Editor key={path} id={Number(m[1])} />;
  if ((m = /^\/doc\/(\d+)$/.exec(path))) return <View key={path} id={Number(m[1])} query={query} />;
  if ((m = /^\/settings\/([a-z]+)$/.exec(path))) return <SettingsSection key={path} id={m[1]} />;
  if (path.startsWith('/documents')) return <Documents key={JSON.stringify(query)} query={query} />;
  if (path.startsWith('/products')) return <Products />;
  // One screen for All / Customers / Vendors: switching keeps it (no flash of an empty list).
  if ((m = /^\/parties(?:\/(all|customer|vendor))?$/.exec(path))) return <Parties key="parties" kind={m[1]} />;
  if ((m = /^\/party\/(\d+)$/.exec(path))) return <PartyLedger key={path} id={Number(m[1])} />;
  if (path.startsWith('/settings')) return <Settings />;
  if (path === '/reports' && native()) return <Reports />;
  return <Dashboard />;
}

function Shell() {
  const { path, query } = useRoute();
  const [lic, setLic] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const android = native();
  // Android app: the free account (Firebase, kept by the app); undefined while loading.
  const [account, setAccount] = useState(android ? undefined : null);
  useEffect(() => {
    if (android) nativeAccount().then(setAccount);
  }, [android]);

  // keepOpen: the last free document was just saved — show it; the app asks for a license on the next new document.
  const reload = useCallback(async ({ keepOpen = false } = {}) => {
    let next = await status();
    // Browser without a license: the account's free trial, when one was started here (not in the Android app).
    if (!android && next.state === 'none') {
      const trial = await trialStatus();
      if (trial) next = { ...next, ...trial };
      if (keepOpen && next.state === 'trial-ended') next = { ...next, state: 'trial-free' };
    }
    setLic(next);
    return next;
  }, [android]);
  const reloadData = useCallback(async () => {
    try {
      const d = await loadData();
      setData(d);
      return d;
    } catch (e) {
      setError(e.message || 'Your data could not be opened.');
      return null;
    }
  }, []);

  /** Check the license with the server when due (never blocks working offline). */
  const check = useCallback(
    async (force = false) => {
      const current = await status();
      if (!android && current.state === 'none') {
        // Web app trial: pick up documents used on another browser (at most daily unless asked).
        const trial = await trialStatus();
        if (trial && (force || trial.trial.needsCheck) && navigator.onLine !== false) {
          await refreshTrial();
          return reload();
        }
        return current;
      }
      if (current.state === 'none' || (!force && !current.needsCheck) || navigator.onLine === false) return current;
      try {
        const next = await refresh();
        setLic(await status());
        return next;
      } catch (e) {
        if (force) throw e;
        return current;
      }
    },
    [android, reload],
  );

  // Bought or renewed with Buy / Renew (components/BuyButton.jsx): the license is picked up by itself when the app
  // opens again or comes back to the front — no key to type. The Android app says it came back with 'docgen:resume'
  // (android-app/lib/main.dart): its WebView does not always report visibility changes.
  const { toast } = useUi();
  const [paymentWaiting, setPaymentWaiting] = useState(false);
  const checkPayment = useCallback(
    async (asked = false) => {
      if (!hasPendingPurchase()) return setPaymentWaiting(false);
      const result = await checkPurchase();
      setPaymentWaiting(result === 'waiting');
      if (result === 'active') {
        const next = await reload();
        const until = next.license?.expiresAt ? ` until ${shortDate(next.license.expiresAt)}` : '';
        if (android) {
          // The free account in Firebase is marked as paid (only the plan — no business data leaves the phone).
          await bridge('account.upgraded', { licenseKey: next.license?.key || '' });
          toast(`Thank you! Premium is on${until}: no limits and no ads.`);
        } else toast(`Thank you! DocGen is active${until}.`);
      } else if (asked && result === 'waiting') toast('The payment is not confirmed yet.', 'bad');
    },
    [android, reload, toast],
  );
  const payment = useMemo(() => ({ waiting: paymentWaiting, check: checkPayment, started: () => setPaymentWaiting(true) }), [paymentWaiting, checkPayment]);

  // While a payment is open, ask every few seconds too (for 2 hours at most): a payment confirmed while DocGen is on
  // the screen unlocks it without a tap.
  useEffect(() => {
    if (!paymentWaiting) return undefined;
    const since = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - since > 2 * 3600000) clearInterval(timer);
      else if (document.visibilityState !== 'hidden') checkPayment();
    }, 5000);
    return () => clearInterval(timer);
  }, [paymentWaiting, checkPayment]);

  useEffect(() => {
    Promise.all([reload(), reloadData()]).then(() => checkPayment().then(() => check()));
    const online = () => check();
    const front = () => document.visibilityState === 'visible' && checkPayment();
    const resumed = () => checkPayment();
    window.addEventListener('online', online);
    window.addEventListener('docgen:resume', resumed);
    document.addEventListener('visibilitychange', front);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('docgen:resume', resumed);
      document.removeEventListener('visibilitychange', front);
    };
  }, [reload, reloadData, check, checkPayment]);

  const updateSettings = useCallback(async (values) => {
    await persistSettings(values);
    setData((d) => ({ ...d, settings: { ...d.settings, ...values } }));
  }, []);
  const setCompany = useCallback((company) => setData((d) => ({ ...d, company })), []);
  const setDocSettings = useCallback((docSettings) => setData((d) => ({ ...d, docSettings })), []);

  // Web app trial: before a new document is saved, use one of the free documents once the 15 days are over.
  const trialing = !android && (lic?.state === 'trial' || lic?.state === 'trial-free');
  setNewDocumentGate(
    trialing
      ? async () => {
          try {
            await spendTrialDocument();
          } catch (e) {
            reload();
            throw e;
          }
          reload({ keepOpen: true });
        }
      : null,
  );

  // Android app without an active license: the free plan (every feature, limited counts, ads).
  const free = android && !!lic && lic.state !== 'active';
  setFreePlan(free);
  // WhatsApp / SMS numbers without a country code get the company country's (India: 91).
  setDialCode(dialCodeOf(data?.company));
  const appLic = useMemo(() => (free ? { ...lic, state: 'free', account } : android && lic ? { ...lic, account } : lic), [free, android, lic, account]);
  useEffect(() => {
    if (android && lic && data) reportScreen(path, free);
  }, [android, path, free, lic, data]);

  const ctx = useMemo(
    () => ({ ...(data || {}), lic: appLic, reload, reloadData, check, updateSettings, setCompany, setDocSettings, account, setAccount, payment }),
    [data, appLic, reload, reloadData, check, updateSettings, setCompany, setDocSettings, account, payment],
  );

  if (error) {
    return (
      <div className="gate center">
        <div className="alert alert-bad">{error}</div>
      </div>
    );
  }
  if (!lic || !data || account === undefined) {
    return (
      <div className="gate center">
        <img src="/app/icons/icon-192.png" alt="" width="72" height="72" style={{ margin: '0 auto' }} />
      </div>
    );
  }
  const tabs = tabsFor(data.settings);
  const main = tabs.some(([p, , , prefix]) => p === path || (prefix && path.startsWith(`${prefix}/`)));
  let body;
  if (android && !data.settings.androidWelcome) {
    body = (
      <Welcome
        onDone={async (acc) => {
          // New Android installs save bills as Issued (Settings → Documents → Issue on save can turn it off).
          await updateSettings({ androidWelcome: true, issueOnSave: true });
          if (acc) setAccount(acc);
        }}
      />
    );
  } else if (free) body = null;
  else if (lic.state === 'none' || lic.state === 'trial-ended') body = <Activation onDone={reload} message={lic.trial ? '' : lic.message} trial={lic.trial} />;
  else if (lic.state !== 'active' && !trialing) body = <Locked />;
  if (body === null || body === undefined) {
    if (!data.settings.setupComplete && !data.company?.name) body = <Setup />;
    else
      body = (
        <div className={`app ${main ? '' : 'no-tabs'}`}>
          <Screen path={path} query={query} />
          {main && <TabBar path={path} tabs={tabs} />}
        </div>
      );
  }
  return <AppCtx.Provider value={ctx}>{body}</AppCtx.Provider>;
}

export default function App() {
  return (
    <UiProvider>
      <Shell />
    </UiProvider>
  );
}
