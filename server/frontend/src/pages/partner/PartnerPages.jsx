/**
 * DocGen Partner Programme on the website:
 *   /partners          the Partnership landing page (Facebook ads link here); Apply Now goes to reyven.in/partners
 *   /partner-terms     the partnership terms (version recorded on acceptance)
 *   /partners/apply    application with the terms checkbox
 *   /partners/login    partner sign-in
 *   /partner           the partner's dashboard: link & code, last 30 days, customers, commissions
 */

import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { bootSite, clientApi, date, money, partnerApi } from '../../api.js';
import { CopyButton, ErrorText, Field, Input, Spinner, Textarea, useLoad, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icons.jsx';
import { SiteFooter, SiteHeader, useAuth } from '../../App.jsx';
import { useBusiness } from '../portal/InfoPages.jsx';
import { PartnerScene, ReyvenPartnerArt } from '../../components/Illustrations.jsx';
import { REYVEN_PARTNERS_URL } from '../../constants.js';
import { track } from '../../pixel.js';
import { HOLD_DAYS, PARTNER_TERMS_UPDATED, PARTNER_TERMS_VERSION, PartnerTermsContent } from './terms.jsx';

function usePageTitle(title) {
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = 'DocGen';
    };
  }, [title]);
}

/**
 * The Apply Now button: the application form is on reyven.in (the company that makes DocGen), so this opens
 * https://reyven.in/partners in the same tab — one tap from a Facebook ad to the form, with nothing to fill in here.
 * The click is a Meta Pixel "Lead" (when the Pixel is switched on), so the ads can count and optimise for it.
 */
function ApplyNowButton({ className = 'btn btn-primary btn-lg apply-now', testId = 'partner-apply-now', children = 'Apply Now' }) {
  const onClick = (e) => {
    track('Lead', { content_name: 'Partner application' });
    // A plain click leaves the page: give the Pixel a moment to send first. Ctrl/⌘-click opens a new tab as usual.
    if (window.fbq && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      setTimeout(() => window.location.assign(REYVEN_PARTNERS_URL), 300);
    }
  };
  return (
    <a className={className} href={REYVEN_PARTNERS_URL} onClick={onClick} data-testid={testId}>
      {children} <Icon name="send" size={18} />
    </a>
  );
}

const BENEFITS = [
  ['rupee', 'Extra monthly income', 'Earn a commission on every sale you bring in, paid every month by bank transfer or UPI.'],
  ['refresh', 'Earn on renewals too', 'When your customers renew their licence, you earn again while your partnership is active.'],
  ['zap', 'Easy to sell', 'A one-time payment, a free Android app and a free trial download: an easy yes for small businesses.'],
  ['chart', 'Your own link & dashboard', 'Your own referral link and code, and your clicks, sales and commission on your phone.'],
];

const PRODUCTS = [
  ['file', 'DocGen', 'GST invoices, quotations and business documents on computer and phone'],
  ['printer', 'Billing & POS software', 'For shops, restaurants and retail counters'],
  ['globe', 'Business websites', 'A professional website for any business'],
  ['monitor', 'Custom software', 'Software built for a business\u2019s own needs'],
];

const STEPS = [
  ['user', 'Apply on reyven.in', 'Tap Apply Now and fill in the partner application form on reyven.in.'],
  ['check', 'Get approved', 'We review your application and get in touch with you.'],
  ['share', 'Share & sell', 'Recommend DocGen to shops and businesses with your own link and code.'],
  ['rupee', 'Get paid monthly', 'Your commission on every sale is paid out every month.'],
];

const WHO = [
  ['users', 'Anyone looking for extra income', 'Part-time or full-time, from your phone, alongside your job or business.'],
  ['chart', 'Accountants & tax consultants', 'Your GST and bookkeeping clients need clean invoices every day.'],
  ['monitor', 'Computer, mobile & IT shops', 'Install DocGen when you sell or service a computer or phone.'],
  ['megaphone', 'Resellers, trainers & creators', 'Add a simple billing app to what you sell, teach or share.'],
];

/** An example only: the partner's real percentage is agreed on approval. */
const EXAMPLE_RATE = 10;

/** [label, DocGen sales a month, how often that is] */
const SCENARIOS = [
  ['Part-time', 5, 'about one sale a week'],
  ['Regular', 15, 'three or four sales a week'],
  ['Active', 30, 'about one sale a day'],
];

/** Estimated monthly commission for three levels of DocGen sales, at the 1-year price (or the lowest price). */
function EarningsEstimate() {
  const { data } = useLoad(() => clientApi.get('/site'), [], bootSite());
  const product = data?.products?.[0];
  const prices = product ? (product.prices?.length ? product.prices : [{ price: product.price, durationDays: product.durationDays }]) : [];
  const plan = prices.find((p) => p.durationDays === 365) || prices[0];
  if (!plan || !(plan.price > 0)) return null;
  const currency = product.currency || 'INR';
  const perSale = (plan.price * EXAMPLE_RATE) / 100;
  const max = SCENARIOS[SCENARIOS.length - 1][1];
  return (
    <div className="lp-band">
      <section className="lp-section" data-testid="partner-earnings">
        <div className="lp-head">
          <span className="lp-eyebrow">Estimated earnings</span>
          <h2 className="lp-title">How much could you earn?</h2>
          <p className="lp-lead">An estimate of your monthly commission from DocGen sales alone, depending on how many sales you make.</p>
        </div>
        <div className="earn-tiers">
          {SCENARIOS.map(([label, sales, often], i) => (
            <div key={label} className={`card earn-tier ${i === 1 ? 'is-featured' : ''}`} data-testid="earn-tier">
              <span className="earn-tier-label">{label}</span>
              <div className="earn-tier-bars" aria-hidden="true">
                {SCENARIOS.map(([, n], j) => (
                  <span key={n} className={j === i ? 'on' : ''} style={{ height: `${Math.round((n / max) * 100)}%` }} />
                ))}
              </div>
              <strong className="earn-tier-amount">
                {money(Math.round(perSale * sales), currency)}
                <small> / month</small>
              </strong>
              <span className="earn-tier-sales">
                {sales} sales a month · {often}
              </span>
            </div>
          ))}
        </div>
        <p className="earn-note" data-testid="partner-earnings-note">
          <Icon name="help" size={16} />
          <span>
            <strong>Estimates only, not guaranteed.</strong> What you actually earn depends on the sales you make and the commission rate confirmed
            when you are approved. Worked out at {EXAMPLE_RATE}% of DocGen&rsquo;s {money(plan.price, currency)}
            {plan.durationDays === 365 ? ' 1-year' : ''} licence ({money(Math.round(perSale), currency)} a sale); see the{' '}
            <Link to="/partner-terms">Partner Terms</Link>.
          </span>
        </p>
      </section>
    </div>
  );
}

/** /partners — the Partnership landing page (also the page the Facebook ads link to). Applying happens on reyven.in. */
export function PartnersPage() {
  const { partner } = useAuth();
  usePageTitle('Become a Software Sales Partner · DocGen by reyven.in');
  const signedIn = !!partner?.user;
  return (
    <div className="site">
      <SiteHeader nav />
      <main data-testid="partners-page" className={signedIn ? '' : 'has-apply-sticky'}>
        <div className="hero-wrap">
          <section className="lp-section partner-hero">
            <div>
              <span className="lp-eyebrow">Software Sales Partner Programme</span>
              <h1>Earn extra income selling business software</h1>
              <p className="lp-lead">
                Recommend DocGen, the billing and invoice app made by reyven.in, to shops and businesses you know, and earn a commission on every sale.
              </p>
              <div className="hero-cta">
                {signedIn ? (
                  <Link className="btn btn-primary btn-lg" to="/partner" data-testid="partner-dashboard-link">
                    <Icon name="chart" size={18} /> Open your partner dashboard
                  </Link>
                ) : (
                  <ApplyNowButton />
                )}
              </div>
              {!signedIn && (
                <p className="muted small partner-login-line">
                  Free to join · The application form opens on reyven.in · Already a partner?{' '}
                  <Link to="/partners/login" data-testid="partner-login-link">
                    Partner login
                  </Link>
                </p>
              )}
              <ul className="partner-chips">
                <li>
                  <Icon name="check" size={16} /> Free to join
                </li>
                <li>
                  <Icon name="check" size={16} /> Part-time or full-time
                </li>
                <li>
                  <Icon name="check" size={16} /> Commission on renewals
                </li>
                <li>
                  <Icon name="check" size={16} /> Monthly payouts
                </li>
              </ul>
            </div>
            <div className="partner-art">
              <PartnerScene />
            </div>
          </section>
        </div>

        <section className="lp-section" id="benefits">
          <div className="lp-head">
            <span className="lp-eyebrow">Why become a partner</span>
            <h2 className="lp-title">Simple to start, easy to sell</h2>
          </div>
          <div className="partner-benefits" data-testid="partner-benefits">
            {BENEFITS.map(([icon, title, text]) => (
              <div key={title} className="card partner-benefit">
                <span className="feature-icon">
                  <Icon name={icon} size={20} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <EarningsEstimate />

        <section className="lp-section">
          <div className="partner-band reyven-band" data-testid="reyven-partner-band">
            <div>
              <span className="lp-eyebrow">What you can recommend</span>
              <h2 className="lp-title">Software every business needs</h2>
              <p className="lp-lead">DocGen is made by reyven.in, which also builds billing software, websites and custom software for small businesses.</p>
              <ul className="partner-products">
                {PRODUCTS.map(([icon, title, text]) => (
                  <li key={title}>
                    <span className="partner-product-icon">
                      <Icon name={icon} size={18} />
                    </span>
                    <span>
                      <strong>{title}</strong>
                      <small>{text}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="reyven-band-art">
              <ReyvenPartnerArt />
            </div>
          </div>
        </section>

        <div className="lp-band">
          <section className="lp-section">
            <div className="lp-head">
              <span className="lp-eyebrow">How it works</span>
              <h2 className="lp-title">Four simple steps</h2>
            </div>
            <ol className="partner-flow" data-testid="partner-steps">
              {STEPS.map(([icon, title, text], i) => (
                <li key={title} className="partner-flow-step">
                  <span className="partner-flow-icon">
                    <Icon name={icon} size={22} />
                    <span className="partner-flow-no">{i + 1}</span>
                  </span>
                  <strong>{title}</strong>
                  <p className="muted">{text}</p>
                </li>
              ))}
            </ol>
            {!signedIn && (
              <div className="partner-flow-cta">
                <ApplyNowButton testId="partner-steps-apply" />
              </div>
            )}
          </section>
        </div>

        <section className="lp-section">
          <div className="lp-head">
            <span className="lp-eyebrow">Who can join</span>
            <h2 className="lp-title">Made for people small businesses already trust</h2>
          </div>
          <div className="partner-who">
            {WHO.map(([icon, title, text]) => (
              <div key={title} className="card partner-who-card">
                <Icon name={icon} size={22} />
                <strong>{title}</strong>
                <p className="muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {!signedIn && (
          <section className="lp-section">
            <div className="partner-band partner-final-band" data-testid="partner-final">
              <div>
                <h2 className="lp-title">Ready to start earning?</h2>
                <p className="lp-lead">Free to join. Apply on reyven.in in one tap.</p>
              </div>
              <div className="partner-band-cta">
                <ApplyNowButton className="btn btn-primary btn-lg apply-now" testId="partner-final-apply" />
                <span className="partner-final-links">
                  Questions? <Link to="/contact">Contact us</Link> · <Link to="/partner-terms">Partner Terms</Link>
                </span>
              </div>
            </div>
          </section>
        )}

        {!signedIn && (
          <div className="apply-sticky" data-testid="partner-sticky-apply">
            <span>
              <strong>Become a partner</strong>
              <small>Free to join</small>
            </span>
            <ApplyNowButton className="btn btn-primary apply-now" testId="partner-sticky-apply-link" />
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/** /partner-terms */
export function PartnerTermsPage() {
  const b = useBusiness();
  usePageTitle('Partner Terms & Conditions · DocGen');
  return (
    <div className="site">
      <SiteHeader nav />
      <main className="info-page">
        <aside className="info-side" aria-label="Partner programme">
          <strong>Partners</strong>
          <Link to="/partners">Partner Programme</Link>
          <a href={REYVEN_PARTNERS_URL}>Apply</a>
          <Link to="/partners/login">Partner login</Link>
        </aside>
        <article className="policy card" data-testid="partner-terms">
          <h1>Partner Terms &amp; Conditions</h1>
          <p className="muted small">
            Version {PARTNER_TERMS_VERSION} · Last updated: {PARTNER_TERMS_UPDATED}
          </p>
          <PartnerTermsContent b={b} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

function PartnerAuthCard({ title, subtitle, children }) {
  return (
    <div className="site">
      <SiteHeader nav />
      <main className="auth-page">
        <div className="auth-card partner-auth">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/** /partners/apply */
export function PartnerApplyPage() {
  const { partner } = useAuth();
  const navigate = useNavigate();
  usePageTitle('Apply · DocGen Partner Programme');
  const prefill = useLocation().state?.prefill || {};
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', city: '', channel: '', password: '', ...prefill });
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    if (!accept) return setError({ message: 'Please read and accept the Partner Terms & Conditions.' });
    setBusy(true);
    setError(null);
    try {
      const r = await partnerApi.post('/register', { ...form, acceptTerms: true, termsVersion: PARTNER_TERMS_VERSION });
      partner.signIn(r.token, r);
      navigate('/partner');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return (
    <PartnerAuthCard title="Apply to become a partner" subtitle="Free to join. We review every application and reply within two working days.">
      <form onSubmit={submit} className="form" data-testid="partner-apply">
        <ErrorText error={error} />
        <Field label="Your name">
          <Input value={form.name} onChange={set('name')} required minLength={2} data-testid="pa-name" />
        </Field>
        <Field label="Email">
          <Input type="email" value={form.email} onChange={set('email')} required data-testid="pa-email" />
        </Field>
        <Field label="Mobile number">
          <Input type="tel" value={form.phone} onChange={set('phone')} required minLength={6} data-testid="pa-phone" />
        </Field>
        <Field label="Business name (optional)">
          <Input value={form.company} onChange={set('company')} data-testid="pa-company" />
        </Field>
        <Field label="City">
          <Input value={form.city} onChange={set('city')} data-testid="pa-city" />
        </Field>
        <Field label="How will you recommend DocGen?" hint="e.g. to my accounting clients, in my computer shop, on my YouTube channel">
          <Textarea value={form.channel} onChange={set('channel')} rows={3} maxLength={500} data-testid="pa-channel" />
        </Field>
        <Field label="Choose a password" hint="At least 8 characters">
          <Input type="password" value={form.password} onChange={set('password')} required minLength={8} data-testid="pa-password" />
        </Field>
        <label className="check terms-check">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} data-testid="pa-terms" />
          <span>
            I have read and accept the{' '}
            <a href="/partner-terms" target="_blank" rel="noreferrer">
              Partner Terms &amp; Conditions
            </a>{' '}
            (version {PARTNER_TERMS_VERSION}).
          </span>
        </label>
        <button className="btn btn-primary btn-block" disabled={busy} data-testid="pa-submit">
          {busy ? 'Sending…' : 'Apply'}
        </button>
        <p className="muted small center">
          Already a partner? <Link to="/partners/login">Sign in</Link>
        </p>
      </form>
    </PartnerAuthCard>
  );
}

/** /partners/login */
export function PartnerLoginPage() {
  const { partner } = useAuth();
  const navigate = useNavigate();
  usePageTitle('Partner login · DocGen');
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await partnerApi.post('/login', form);
      partner.signIn(r.token, r);
      navigate('/partner');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PartnerAuthCard title="Partner login" subtitle="Your referral link, results and commissions.">
      <form onSubmit={submit} className="form" data-testid="partner-login">
        <ErrorText error={error} />
        <Field label="Email">
          <Input type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required data-testid="pl-email" />
        </Field>
        <Field label="Password">
          <Input type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} required data-testid="pl-password" />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy} data-testid="pl-submit">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="muted small center">
          Not a partner yet? <a href={REYVEN_PARTNERS_URL}>Apply on reyven.in</a>
        </p>
      </form>
    </PartnerAuthCard>
  );
}

const amount = (v) => (v === null || v === undefined ? '—' : money(v));
const STATUS_TEXT = { pending: 'Pending', approved: 'Approved', paid: 'Paid', reversed: 'Reversed' };

/** Last 30 days as small bars (one per day), with the day's numbers in the tooltip. */
function DailyBars({ daily, field, label, format = (v) => v }) {
  const max = Math.max(1, ...daily.map((d) => Number(d[field] || 0)));
  return (
    <div className="partner-bars-card card">
      <div className="partner-bars-head">
        <strong>{label}</strong>
        <span className="muted small">last 30 days</span>
      </div>
      <div className="partner-bars" role="img" aria-label={`${label}, last 30 days`}>
        {daily.map((d) => (
          <span key={d.day} className="partner-bar" style={{ height: `${Math.max(2, (Number(d[field] || 0) / max) * 100)}%` }} title={`${date(d.day)}: ${format(d[field] || 0)}`} />
        ))}
      </div>
    </div>
  );
}

function PasswordForm() {
  const { partner } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ current: '', password: '' });
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const r = await partnerApi.put('/password', form);
      partner.signIn(r.token, partner.user);
      setForm({ current: '', password: '' });
      toast.success('Password changed');
    } catch (err) {
      setError(err);
    }
  };
  return (
    <form className="form card partner-password" onSubmit={submit}>
      <strong>Change password</strong>
      <ErrorText error={error} />
      <Field label="Current password">
        <Input type="password" value={form.current} onChange={(v) => setForm({ ...form, current: v })} required />
      </Field>
      <Field label="New password" hint="At least 8 characters">
        <Input type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} required minLength={8} />
      </Field>
      <button className="btn">Change password</button>
    </form>
  );
}

/** /partner — the partner's dashboard (mobile friendly). */
export function PartnerDashboard() {
  const { partner } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  usePageTitle('Partner dashboard · DocGen');
  const [busy, setBusy] = useState(false);
  if (partner.user === undefined) return <Spinner />;
  if (!partner.user) return <Navigate to="/partners/login" replace />;
  const d = partner.user;
  const p = d.partner;
  const perms = p.permissions || {};
  const signOut = () => {
    partner.signOut();
    navigate('/partners/login');
  };
  const acceptTerms = async () => {
    setBusy(true);
    try {
      partner.setUser(await partnerApi.post('/accept-terms', { version: PARTNER_TERMS_VERSION }));
      toast.success('Thank you — terms accepted');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const shareText = `Make GST invoices, quotations and receipts in seconds with DocGen — works offline on computer and phone. Try it: ${p.link}`;
  const t = d.stats?.totals;
  const l30 = d.stats?.last30;

  return (
    <div className="site">
      <SiteHeader />
      <main className="partner-dash" data-testid="partner-dashboard">
        <div className="partner-dash-head">
          <div>
            <span className="lp-eyebrow">Partner dashboard</span>
            <h1>Hello, {p.name.split(' ')[0]}</h1>
            <p className="muted">
              {p.company ? `${p.company} · ` : ''}
              <span className={`badge tone-${p.status === 'approved' ? 'good' : p.status === 'pending' ? 'warn' : 'bad'}`} data-testid="partner-status">
                {p.status === 'approved' ? 'Approved partner' : p.status === 'pending' ? 'Application under review' : p.status}
              </span>
            </p>
          </div>
          <button className="btn" onClick={signOut} data-testid="partner-signout">
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>

        {!d.terms.accepted && (
          <div className="card partner-terms-card" data-testid="partner-terms-update">
            <strong>Our partner terms were updated</strong>
            <p className="muted">
              Please read the <a href="/partner-terms" target="_blank" rel="noreferrer">Partner Terms &amp; Conditions</a> (version {d.terms.version}) and
              accept them to continue.
            </p>
            <button className="btn btn-primary" onClick={acceptTerms} disabled={busy} data-testid="partner-accept-terms">
              I accept the updated terms
            </button>
          </div>
        )}

        {p.status === 'pending' && (
          <div className="card" data-testid="partner-pending">
            <strong>Thank you for applying!</strong>
            <p className="muted" style={{ marginBottom: 0 }}>
              We are reviewing your application and will email you at {p.email} when your partner account is approved. You accepted the partner terms
              (version {p.termsVersion}) on {date(p.termsAcceptedAt)}.
            </p>
          </div>
        )}

        {p.status === 'approved' && (
          <div className="card partner-link-card" data-testid="partner-link-card">
            <div className="partner-link-row">
              <div>
                <span className="muted small">Your referral link</span>
                <strong className="mono" data-testid="partner-link">
                  {p.link}
                </strong>
              </div>
              <CopyButton text={p.link} label="Copy link" />
            </div>
            <p className="small muted">
              Your code: <strong className="mono" data-testid="partner-code">{p.code}</strong> · Commission: <strong data-testid="partner-rate">{p.commissionRate}%</strong> of
              every payment by customers you refer
            </p>
            {perms.shareTools !== false && (
              <div className="row wrap-row">
                <a className="btn btn-green" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" data-testid="partner-whatsapp">
                  <Icon name="chat" size={16} /> Share on WhatsApp
                </a>
                <CopyButton text={shareText} label="Copy message" />
              </div>
            )}
          </div>
        )}

        {p.status === 'approved' && !d.stats && (
          <div className="card muted" data-testid="partner-dashboard-off">
            Your statistics are not shown at the moment. Please contact us for your results.
          </div>
        )}

        {t && (
          <>
            <div className="partner-cards" data-testid="partner-stats">
              <div className="card stat">
                <span className="muted small">Clicks</span>
                <strong data-testid="stat-clicks">{t.clicks}</strong>
                <small className="muted">{l30.clicks} in 30 days</small>
              </div>
              <div className="card stat">
                <span className="muted small">Registrations</span>
                <strong data-testid="stat-registrations">{t.registrations}</strong>
                <small className="muted">{l30.registrations} in 30 days</small>
              </div>
              <div className="card stat">
                <span className="muted small">Sales</span>
                <strong data-testid="stat-sales">{t.sales}</strong>
                <small className="muted">{t.salesAmount !== null ? amount(t.salesAmount) : `${t.customers} customers`}</small>
              </div>
              {t.earned !== null && (
                <>
                  <div className="card stat">
                    <span className="muted small">Total earned</span>
                    <strong data-testid="stat-earned">{amount(t.earned)}</strong>
                    <small className="muted">{amount(l30.commission)} in 30 days</small>
                  </div>
                  <div className="card stat">
                    <span className="muted small">Pending</span>
                    <strong data-testid="stat-pending">{amount(t.pending)}</strong>
                    <small className="muted">approved after {HOLD_DAYS} days</small>
                  </div>
                  <div className="card stat">
                    <span className="muted small">Paid to you</span>
                    <strong data-testid="stat-paid">{amount(t.paid)}</strong>
                    <small className="muted">{t.reversed ? `${amount(t.reversed)} reversed` : 'monthly payouts'}</small>
                  </div>
                </>
              )}
            </div>
            <div className="partner-charts" data-testid="partner-30-days">
              <DailyBars daily={d.stats.daily} field="clicks" label="Clicks" />
              <DailyBars daily={d.stats.daily} field="signups" label="Registrations" />
              <DailyBars daily={d.stats.daily} field="sales" label="Sales" />
              {l30.commission !== null && <DailyBars daily={d.stats.daily} field="commission" label="Commission" format={money} />}
            </div>

            <section className="card table-wrap">
              <h2 className="section-title">Customers you referred ({d.referred.length})</h2>
              {d.referred.length === 0 ? (
                <p className="muted">No customers yet. Share your link to get started.</p>
              ) : (
                <table className="table" data-testid="partner-referred">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Joined</th>
                      <th className="num">Purchases</th>
                      {t.salesAmount !== null && <th className="num">Paid</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {d.referred.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{date(c.joinedAt)}</td>
                        <td className="num">{c.purchases}</td>
                        {t.salesAmount !== null && <td className="num">{amount(c.salesAmount)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {perms.commissions !== false && (
              <section className="card table-wrap">
                <h2 className="section-title">Commissions</h2>
                {d.commissions.length === 0 ? (
                  <p className="muted">Commissions appear here when your customers pay.</p>
                ) : (
                  <table className="table" data-testid="partner-commissions">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Customer</th>
                        <th className="num">Sale</th>
                        <th className="num">Commission</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.commissions.map((c) => (
                        <tr key={c.id} data-testid="partner-commission-row">
                          <td>{date(c.createdAt)}</td>
                          <td>{c.clientName}</td>
                          <td className="num">{amount(c.base)}</td>
                          <td className="num">
                            {amount(c.amount)} <span className="muted small">({c.rate}%)</span>
                          </td>
                          <td>
                            <span className={`badge tone-${c.status === 'paid' ? 'good' : c.status === 'reversed' ? 'bad' : 'warn'}`}>{STATUS_TEXT[c.status]}</span>
                            {c.payoutRef && <div className="muted small">Ref {c.payoutRef}</div>}
                            {c.reversalReason && <div className="muted small">{c.reversalReason}</div>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            )}
          </>
        )}

        <PasswordForm />
        <p className="muted small center">
          <Link to="/partner-terms">Partner Terms &amp; Conditions</Link> · accepted version {p.termsVersion || '—'} on {date(p.termsAcceptedAt)}
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
