/**
 * /free-download: the public 15-day free trial of DocGen Desktop. Only the trial installers the admin uploads in
 * Admin → Downloads → "Free trial" (or a trial link) are offered here — never the licensed installers of the client
 * panel. The files come from GET /api/free-download/:platform (backend/src/app.js); the list is part of the website
 * data (sitePayload → freeTrial), so the page is complete in the server-rendered HTML. Nothing uploaded yet →
 * "coming soon" with a link to Help & Support.
 *
 * Free Download asks for name, email and mobile number first (POST /api/free-download/lead, kept in Admin →
 * Downloads → Free download sign-ups); the answer is a personal download link. An old direct link
 * (/api/free-download/windows) comes back here as ?platform=windows and opens the form.
 */

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { bootSite, clientApi, money, request } from '../../api.js';
import { ErrorText, Field, Input, Modal, useLoad } from '../../components/ui.jsx';
import { getReferralCode } from '../../attribution.js';
import Icon from '../../components/Icons.jsx';
import { fileSize, PLATFORM_INFO } from '../../components/Downloads.jsx';
import { SiteFooter, SiteHeader } from '../../App.jsx';
import { PLAY_STORE_URL } from '../../constants.js';

export const TRIAL_DAYS = 15;
/** Documents that can still be created after the trial, in total (deleting one does not give it back). */
export const FREE_DOCS_AFTER_TRIAL = 3;

const INCLUDED = [
  [
    'zap',
    `${TRIAL_DAYS} days free`,
    'The full desktop software: GST invoices, quotations, delivery challans, receipts, letters and every other document type, with the templates.',
  ],
  [
    'monitor',
    'Works offline',
    'No internet needed to create, print or save documents as PDF. Your business data stays on your computer — never uploaded.',
  ],
  ['lock', 'No payment details', 'Download and install without a card or UPI. Nothing renews automatically.'],
  [
    'key',
    'Then a license — only if you like it',
    'After the trial, buy a license (pay once for the period you choose) and sign in with your account to keep using DocGen.',
  ],
];

const REQUIREMENTS = [
  ['windows', 'Windows', 'Windows 10 or 11, 64-bit. The installer adds Microsoft Edge WebView2 when it is missing (needs internet once).'],
  ['macos', 'macOS', 'macOS 10.15 (Catalina) or later, Apple Silicon or Intel.'],
  ['linux', 'Linux', '64-bit Ubuntu, Debian, Fedora and similar distributions (AppImage, .deb or .rpm).'],
];

const STEPS = {
  windows: [
    'Download the installer (.exe) and open it.',
    'If Windows SmartScreen says “Windows protected your PC”, click More info → Run anyway. It appears for new installers that few people have downloaded yet.',
    'Follow the installer (it installs for your Windows user and needs no administrator rights).',
    'Open DocGen from the Start menu, add your business details and create your first document.',
  ],
  macos: [
    'Download the .dmg file and open it.',
    'Drag DocGen into the Applications folder.',
    'The first time, Control-click (right-click) DocGen → Open. If macOS still blocks it, open System Settings → Privacy & Security → Open Anyway.',
    'Add your business details and create your first document.',
  ],
  linux: [
    'AppImage: make it executable (chmod +x DocGen*.AppImage) and double-click it.',
    '.deb (Ubuntu, Debian): sudo apt install ./DocGen*.deb',
    '.rpm (Fedora): sudo dnf install ./DocGen*.rpm',
    'Open DocGen from your applications menu.',
  ],
};

export const FREE_DOWNLOAD_FAQ = [
  [
    'Is the DocGen free trial really free?',
    `Yes. The trial is free for ${TRIAL_DAYS} days, with no payment details and no automatic renewal. You pay only if you decide to buy a license.`,
  ],
  [
    `What happens after ${TRIAL_DAYS} days?`,
    `You can still create ${FREE_DOCS_AFTER_TRIAL} more documents for free (in total — deleting a document does not give it back). After that DocGen asks you to buy a license or sign in with an account that has one. Your documents, customers and products stay on your computer, so you continue right where you left off.`,
  ],
  [
    'Do I need internet?',
    'Only to download and install DocGen (and, after the trial, to activate your license). Creating, printing and saving documents works offline.',
  ],
  [
    'Windows says “Windows protected your PC”. Is DocGen safe?',
    'This SmartScreen message appears for new installers that have not been downloaded by many people yet. Click More info → Run anyway. Download DocGen only from this website.',
  ],
  [
    'Can I use DocGen on my phone?',
    'Yes. DocGen for Android is free to start on Google Play. Customers with a license can also use DocGen Mobile on Android and iPhone.',
  ],
  [
    'The download is not available yet. How do I get it?',
    'Leave your email or phone number in Help & Support and we will send you the link as soon as the free version is ready.',
  ],
];

/** The trial installers from the website data: [{ platform, label, type: 'file'|'link', url, fileName?, size? }]. */
const trialFiles = (data) => (Array.isArray(data?.freeTrial) ? data.freeTrial : []);

const CONTACT_KEY = 'docgen-download-contact';
const savedContact = () => {
  try {
    return JSON.parse(localStorage.getItem(CONTACT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};

/** The visitor's computer (in the browser; the page rendered on the server assumes Windows). */
const guessOs = () => {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent || '';
  if (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad/i.test(ua)) return 'macos';
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'linux';
  return 'windows';
};

const PLATFORM_NOTE = {
  windows: 'Windows 10 & 11 · 64-bit',
  macos: 'macOS 10.15 or later · Apple Silicon & Intel',
  linux: '64-bit · AppImage, .deb, .rpm',
};

const TRUST = [
  ['zap', `${TRIAL_DAYS} days, every feature`],
  ['lock', 'No card or UPI needed'],
  ['monitor', 'Works offline'],
  ['shield', 'Your data stays on your PC'],
];

/** Name, email and mobile number, then the download starts and the installation steps are shown. */
function DownloadForm({ file, onClose }) {
  const [form, setForm] = useState(() => ({
    name: '',
    email: '',
    phone: '',
    ...savedContact(),
    website: '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    // A corrected field drops its message.
    setError((err) =>
      err?.details?.fields?.[k]
        ? {
            ...err,
            details: {
              ...err.details,
              fields: { ...err.details.fields, [k]: undefined },
            },
          }
        : err,
    );
  };
  const fieldError = (k) => error?.details?.fields?.[k];
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await request(null, 'POST', '/api/free-download/lead', {
        ...form,
        platform: file.platform,
        partner: getReferralCode() || '',
      });
      try {
        localStorage.setItem(
          CONTACT_KEY,
          JSON.stringify({
            name: form.name,
            email: form.email,
            phone: form.phone,
          }),
        );
      } catch {
        /* private browsing: nothing to remember */
      }
      setDone(r);
      if (r.type === 'link') window.open(r.url, '_blank', 'noopener');
      else window.location.assign(r.url);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const first = form.name.trim().split(/\s+/)[0];
  return (
    <Modal title={done ? 'Your download has started' : `Download DocGen for ${file.label}`} onClose={onClose}>
      {done ? (
        <div className="dl-done" data-testid="free-download-started">
          <div className="dl-done-head">
            <span className="dl-done-icon">
              <Icon name="check" size={26} strokeWidth={2.6} />
            </span>
            <div>
              <strong>Thank you{first ? `, ${first}` : ''}!</strong>
              <span className="muted small">
                {file.fileName ? `${file.fileName} is downloading.` : 'DocGen is downloading.'} We have also noted your email for help.
              </span>
            </div>
          </div>
          <h4>Next steps</h4>
          <ol className="dl-steps">
            {(STEPS[file.platform] || []).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="dl-done-actions">
            <a
              className="btn"
              href={done.url}
              {...(done.type === 'link' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              data-testid="free-download-again"
            >
              <Icon name="download" size={16} /> Download again
            </a>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="dl-form" data-testid="free-download-form" noValidate>
          <div className="dl-file">
            <span className="dl-file-icon">
              <Icon name={PLATFORM_INFO[file.platform]?.icon || 'monitor'} size={22} />
            </span>
            <span>
              <strong>
                DocGen for {file.label} — {TRIAL_DAYS}-day free trial
              </strong>
              <span className="muted small">
                {[PLATFORM_NOTE[file.platform], file.size ? fileSize(file.size) : null].filter(Boolean).join(' · ')}
              </span>
            </span>
          </div>
          <p className="muted small dl-why">Tell us who you are so we can help you get started. The download begins right after.</p>
          <Field label="Your name" error={fieldError('name')}>
            <span className="dl-input">
              <Icon name="user" size={16} />
              <Input
                value={form.name}
                onChange={set('name')}
                autoComplete="name"
                required
                maxLength={120}
                placeholder="Ravi Sharma"
                data-testid="lead-name"
              />
            </span>
          </Field>
          <Field label="Email" error={fieldError('email')}>
            <span className="dl-input">
              <Icon name="mail" size={16} />
              <Input
                type="email"
                value={form.email}
                onChange={set('email')}
                autoComplete="email"
                required
                maxLength={190}
                placeholder="you@business.com"
                data-testid="lead-email"
              />
            </span>
          </Field>
          <Field label="Mobile number" error={fieldError('phone')}>
            <span className="dl-input">
              <Icon name="phone" size={16} />
              <Input
                type="tel"
                value={form.phone}
                onChange={set('phone')}
                autoComplete="tel"
                required
                maxLength={30}
                placeholder="+91 98765 43210"
                data-testid="lead-phone"
              />
            </span>
          </Field>
          {/* Hidden from people; spam robots fill it in. */}
          <input
            type="text"
            name="website"
            value={form.website}
            onChange={(e) => set('website')(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: 'absolute', left: '-9999px' }}
          />
          {error && !error.details?.fields && <ErrorText error={error} />}
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy} data-testid="lead-submit">
            <Icon name="download" size={18} /> {busy ? 'Starting your download…' : 'Download free'}
          </button>
          <p className="dl-privacy">
            <Icon name="lock" size={13} />
            <span>
              No spam. We use these details to help you with DocGen and to send updates and offers — <Link to="/privacy">Privacy Policy</Link>.
            </span>
          </p>
        </form>
      )}
    </Modal>
  );
}

export default function FreeDownloadPage() {
  const { data } = useLoad(() => clientApi.get('/site'), [], bootSite());
  const files = trialFiles(data);
  const [chosen, setChosen] = useState(null);
  const [os, setOs] = useState('windows');
  useEffect(() => setOs(guessOs()), []);
  const [params] = useSearchParams();
  // An old direct download address (or a shared one) arrives as ?platform=windows: open its form.
  const wanted = params.get('platform');
  useEffect(() => {
    const file = wanted && files.find((f) => f.platform === wanted);
    if (file) setChosen(file);
  }, [wanted, files.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const product = data?.products?.[0];
  const from = product?.prices?.length ? Math.min(...product.prices.map((p) => p.price)) : null;
  const androidUrl = data?.site?.androidAppUrl || PLAY_STORE_URL;
  const main = files.find((f) => f.platform === os) || files[0];
  const others = files.filter((f) => f !== main);
  return (
    <div className="site">
      <SiteHeader nav />
      <main data-testid="free-download-page">
        <section className="lp-section free-hero dl-hero">
          <div className="dl-hero-text">
            <span className="lp-eyebrow">Free Download</span>
            <h1>Download DocGen free for {TRIAL_DAYS} days</h1>
            <p className="lp-lead">
              GST invoices, quotations, delivery challans and every business document — on your computer, offline. Try every feature for {TRIAL_DAYS}{' '}
              days, without payment details.
            </p>
            {main ? (
              <div className="dl-cta" data-testid="free-download-list">
                <div data-testid={`free-tile-${main.platform}`}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg dl-main"
                    onClick={() => setChosen(main)}
                    data-testid={`free-download-${main.platform}`}
                  >
                    <Icon name="download" size={20} />
                    <span>
                      Download for {main.label}
                      <small>{[PLATFORM_NOTE[main.platform], main.size ? fileSize(main.size) : null].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                  {main.fileName && <p className="dl-file-name">{main.fileName}</p>}
                </div>
                {others.length > 0 && (
                  <p className="dl-others small">
                    Also for{' '}
                    {others.map((f, i) => (
                      <span key={f.platform}>
                        {i > 0 ? (i === others.length - 1 ? ' and ' : ', ') : ''}
                        <button type="button" className="link-button" onClick={() => setChosen(f)} data-testid={`free-download-${f.platform}`}>
                          {f.label}
                        </button>
                      </span>
                    ))}
                  </p>
                )}
              </div>
            ) : (
              <div className="card free-soon" data-testid="free-download-soon">
                <Icon name="clock" size={22} />
                <div>
                  <h2>The free version is coming soon</h2>
                  <p>
                    We are preparing the {TRIAL_DAYS}-day trial download. Leave your email or phone number in{' '}
                    <Link to="/support">Help &amp; Support</Link> (topic “Installing DocGen”) and we will send you the link as soon as it is ready.
                  </p>
                  <div className="hero-cta">
                    <Link className="btn btn-primary" to="/support" data-testid="free-download-notify">
                      Notify me — Help &amp; Support
                    </Link>
                    <a className="btn" href="/#pricing">
                      {from !== null ? `Buy a license — from ${money(from, product.currency)}` : 'See pricing'}
                    </a>
                  </div>
                </div>
              </div>
            )}
            <ul className="dl-trust">
              {TRUST.map(([icon, text]) => (
                <li key={text}>
                  <Icon name={icon} size={16} />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <figure className="dl-shot">
            <div className="dl-shot-bar">
              <span />
              <span />
              <span />
            </div>
            <img src="/screenshots/dashboard.png" width="1280" height="820" alt="DocGen on a computer: the dashboard with every document type" />
          </figure>
        </section>

        <section className="lp-section tight dl-how">
          <ol className="dl-how-steps">
            <li>
              <b>1</b>
              <span>
                <strong>Download</strong>
                <span className="muted small">Enter your name, email and mobile number — no payment.</span>
              </span>
            </li>
            <li>
              <b>2</b>
              <span>
                <strong>Install</strong>
                <span className="muted small">Open the file and follow the installer. It takes a minute.</span>
              </span>
            </li>
            <li>
              <b>3</b>
              <span>
                <strong>Make your first invoice</strong>
                <span className="muted small">Add your business details and logo, then create any document.</span>
              </span>
            </li>
          </ol>
        </section>

        <div className="lp-band">
          <section className="lp-section">
            <div className="lp-head">
              <h2 className="lp-title">What the free version includes</h2>
            </div>
            <div className="features features-2">
              {INCLUDED.map(([icon, title, text]) => (
                <div key={title} className="feature">
                  <span className="feature-icon">
                    <Icon name={icon} size={20} />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="lp-section" id="requirements">
          <div className="lp-head">
            <h2 className="lp-title">System requirements &amp; installation</h2>
          </div>
          <div className="install-grid">
            {REQUIREMENTS.map(([id, label, text]) => (
              <section key={id} className="card install-card" id={`install-${id}`}>
                <h3>{label}</h3>
                <p className="muted small">{text}</p>
                <ol>
                  {STEPS[id].map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </section>

        <div className="lp-band">
          <section className="lp-section mobile-options">
            <div className="lp-head">
              <h2 className="lp-title">On your phone</h2>
              <p className="lp-lead">DocGen for Android is free to start on Google Play.</p>
            </div>
            <div className="install-grid">
              <section className="card install-card">
                <h3>DocGen for Android — free to start</h3>
                <p className="muted small">
                  The Google Play app: bills, payments, a customer ledger and reminders, with a free account. Android 7 or newer.
                </p>
                <a className="btn btn-primary" href={androidUrl} target="_blank" rel="noopener noreferrer" data-testid="free-android">
                  <Icon name="phone" size={16} /> Get it on Google Play
                </a>
              </section>
            </div>
          </section>
        </div>

        <section className="lp-section narrow" id="faq">
          <div className="lp-head">
            <h2 className="lp-title">Free download — questions</h2>
          </div>
          <div className="faq">
            {FREE_DOWNLOAD_FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <p className="center muted" style={{ marginTop: 20 }}>
            More help: <Link to="/articles">Articles &amp; guides</Link> · <Link to="/support">Help &amp; Support</Link>
          </p>
        </section>
      </main>
      {chosen && <DownloadForm file={chosen} onClose={() => setChosen(null)} />}
      <SiteFooter />
    </div>
  );
}
