/**
 * Homepage sections: what DocGen covers in numbers, "what DocGen does" in one picture, the three steps to the first
 * invoice, "made for your business" tabs, the illustrated features and the partner band. Only facts about the
 * product itself — no customer counts or ratings. The drawings are in components/Illustrations.jsx.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icons.jsx';
import {
  Connector,
  DocThumb,
  LedgerArt,
  OfflineArt,
  ReportsArt,
  StepBusinessArt,
  StepDevicesArt,
  StepShareArt,
  TaxArt,
  TONES,
} from '../../components/Illustrations.jsx';
import { DOC_COUNT } from './Showcase.jsx';

/** [icon, number, label, hint]; the document count follows the list in Showcase.jsx. */
export const stats = () => [
  ['file', String(DOC_COUNT), 'document types', 'Invoices, quotations, challans, receipts, notes…'],
  ['printer', '10', 'invoice designs', 'With your logo, signature, bank and UPI QR'],
  ['mail', '97', 'business letters', 'Offer letters, forwarding letters, notices…'],
  ['globe', '30+', 'countries', 'GST, VAT or sales tax set up for you'],
  ['offline', '0', 'internet needed', 'Works offline; your data stays on your device'],
];

/** The numbers band under the hero. */
export function StatStrip() {
  return (
    <section className="lp-section stat-strip" data-testid="stat-strip" aria-label="DocGen at a glance">
      {stats().map(([icon, n, label, hint]) => (
        <div key={label} className="stat">
          <span className="stat-icon">
            <Icon name={icon} size={18} />
          </span>
          <strong>{n}</strong>
          <span className="stat-label">{label}</span>
          <span className="stat-hint">{hint}</span>
        </div>
      ))}
    </section>
  );
}

const INPUTS = [
  ['home', 'Your business', 'Logo, tax number, bank and UPI'],
  ['users', 'Customers & vendors', 'Name, address, phone, tax number'],
  ['box', 'Products & services', 'Price, unit, HSN/SAC and tax rate'],
];
const AUTOMATIC = ['Tax worked out — GST, VAT or none', 'Totals and amount in words', 'Numbering for every series', 'Your design, logo and UPI QR'];
const OUTPUTS = [
  ['file', 'Professional documents', 'Print, save as PDF, WhatsApp or email'],
  ['users', 'Who owes you', 'Paid, part-paid and due — with reminders'],
  ['chart', 'Reports for your accountant', 'Monthly PDF, CSV and GST register'],
];

const ExplainItem = ([icon, title, text]) => (
  <div className="explain-item" key={title}>
    <span className="explain-icon">
      <Icon name={icon} size={20} />
    </span>
    <div>
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  </div>
);

/** "What DocGen does", as one picture: what you add once → what DocGen does → what you get. */
export function Explainer() {
  return (
    <section className="lp-section" id="what-it-does" data-testid="explainer">
      <div className="lp-head">
        <span className="lp-eyebrow">What DocGen does</span>
        <h2 className="lp-title">You add a few details. DocGen does the rest.</h2>
        <p className="lp-lead">
          Save your business, customers and products once. After that every invoice, quotation or receipt takes a few clicks — the tax, totals and
          layout are done for you.
        </p>
      </div>
      <div className="explain">
        <span className="explain-label in">You add once</span>
        <span className="explain-label hub">DocGen, automatically</span>
        <span className="explain-label out">You get</span>
        <div className="explain-col in">{INPUTS.map(ExplainItem)}</div>
        <div className="explain-link in">
          <Connector dir="in" />
          <span className="explain-down" aria-hidden="true">
            ↓
          </span>
        </div>
        <div className="explain-hub" data-testid="explainer-hub">
          <span className="explain-logo">
            <img src="/logo.png" alt="" width="52" height="52" />
          </span>
          <strong>DocGen does the work</strong>
          <ul>
            {AUTOMATIC.map((t) => (
              <li key={t}>
                <Icon name="check" size={16} strokeWidth={2.6} /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="explain-link out">
          <Connector dir="out" />
          <span className="explain-down" aria-hidden="true">
            ↓
          </span>
        </div>
        <div className="explain-col out">{OUTPUTS.map(ExplainItem)}</div>
      </div>
    </section>
  );
}

export const BUSINESS_TYPES = [
  {
    id: 'retail',
    icon: 'box',
    label: 'Shops & retail',
    title: 'Quick bills at the counter, clear dues in the ledger',
    points: [
      'Pick a saved product, the price and tax fill in — a bill in under a minute',
      'Cash, UPI or credit: see who still owes you and send a WhatsApp reminder',
      'A compact retail design that fits on a single page',
      'Works without internet, even when the network drops',
    ],
    docs: ['Tax Invoice', 'Bill of Supply', 'Payment Receipt', 'Credit Note'],
  },
  {
    id: 'wholesale',
    icon: 'share',
    label: 'Wholesale & distributors',
    title: 'From order to delivery to payment, in one place',
    points: [
      'Turn a quotation or sales order into an invoice without retyping',
      'Delivery challans for goods sent ahead of the invoice',
      'Purchase orders and purchase invoices for your suppliers',
      'Party ledgers: what you will get and what you will give',
    ],
    docs: ['Sales Order', 'Delivery Challan', 'Purchase Order', 'Debit Note'],
  },
  {
    id: 'services',
    icon: 'user',
    label: 'Services & freelancers',
    title: 'Look professional from the first quotation',
    points: [
      'Estimates and quotations your client can approve in one read',
      'Service invoices with SAC codes, or simple invoices without tax',
      'Part payments and dues tracked against each bill',
      'Ten designs, so your documents match your brand',
    ],
    docs: ['Quotation', 'Estimate', 'Service Invoice', 'Payment Receipt'],
  },
  {
    id: 'makers',
    icon: 'settings',
    label: 'Manufacturers & contractors',
    title: 'Paperwork for jobs, materials and staff',
    points: [
      'Work orders and proforma invoices before the final bill',
      'Purchase orders and delivery challans for materials',
      'Offer, joining and experience letters for your team (desktop)',
      'Monthly PDF, CSV or GST register for your accountant',
    ],
    docs: ['Proforma Invoice', 'Work Order', 'Goods Receipt Note', 'Offer Letter'],
  },
  {
    id: 'offices',
    icon: 'file',
    label: 'Offices & consultants',
    title: 'Letters and notices on your letterhead',
    points: [
      '97 ready letters: HR, payments, compliance, agreements and notices',
      'Fill a short form; the letter writes itself — change any wording you like',
      'Reference numbers and dates added for you, saved for later',
      'Print or save as PDF with your logo, stamp and signature',
    ],
    docs: ['Forwarding Letter', 'Authorisation Letter', 'Payment Reminder', 'Office Notice'],
  },
];

const DOC_TONES = [TONES.blue, TONES.orange, TONES.green, TONES.purple];

/** "Made for your kind of business" — tabs by business type. */
export function BusinessTypes() {
  const [active, setActive] = useState(BUSINESS_TYPES[0].id);
  const t = BUSINESS_TYPES.find((b) => b.id === active);
  return (
    <section className="lp-section" id="for-you" data-testid="biz-types">
      <div className="lp-head">
        <span className="lp-eyebrow">Made for your business</span>
        <h2 className="lp-title">One app for the paperwork your business actually does</h2>
        <p className="lp-lead">Pick your kind of business to see how DocGen fits into your day.</p>
      </div>
      <div className="biz-tabs" role="tablist" aria-label="Business types">
        {BUSINESS_TYPES.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            id={`biz-tab-${b.id}`}
            aria-selected={b.id === active}
            aria-controls="biz-panel"
            className={b.id === active ? 'biz-tab active' : 'biz-tab'}
            onClick={() => setActive(b.id)}
            data-testid={`biz-tab-${b.id}`}
          >
            <Icon name={b.icon} size={18} /> {b.label}
          </button>
        ))}
      </div>
      <div className="biz-panel" id="biz-panel" role="tabpanel" aria-labelledby={`biz-tab-${t.id}`} data-testid="biz-panel">
        <div>
          <h3>{t.title}</h3>
          <ul className="partner-list">
            {t.points.map((p) => (
              <li key={p}>
                <Icon name="check" size={18} /> {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="biz-docs">
          <span className="muted small">Documents you will use most</span>
          <div className="biz-doc-grid">
            {t.docs.map((d, i) => (
              <span key={d} className="biz-doc">
                <DocThumb tone={DOC_TONES[i % DOC_TONES.length]} kind={/Letter|Notice|Reminder/.test(d) ? 'letter' : /Receipt/.test(d) ? 'receipt' : 'bill'} />
                {d}
              </span>
            ))}
          </div>
          <a className="btn btn-primary" href="#pricing">
            Get DocGen
          </a>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  [StepDevicesArt, 'Download or open the app', 'Windows, Mac, Android or iPhone. Install in a minute — or start with the free trial.'],
  [StepBusinessArt, 'Add your business once', 'Choose your country, add your logo, tax number and bank details. Taxes are set for you.'],
  [StepShareArt, 'Send your first invoice', 'Pick a customer and products, choose a design, then print it, save a PDF or share it on WhatsApp.'],
];

/** Three steps to the first invoice. */
export function HowItWorks() {
  return (
    <div className="lp-band">
      <section className="lp-section" id="how-it-works" data-testid="how-it-works">
        <div className="lp-head">
          <span className="lp-eyebrow">How it works</span>
          <h2 className="lp-title">Your first invoice in three steps</h2>
        </div>
        <ol className="steps-art">
          {STEPS.map(([Art, title, text], i) => (
            <li className="step-art" key={title}>
              <div className="step-art-pic">
                <Art />
              </div>
              <div className="step-art-text">
                <span className="step-art-no">{i + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p className="muted">{text}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="hero-cta" style={{ justifyContent: 'center', marginTop: 28 }}>
          <Link className="btn btn-lg" to="/free-download" data-testid="how-free-download">
            <Icon name="download" size={18} /> Try it free
          </Link>
        </div>
      </section>
    </div>
  );
}

const SHOWCASE = [
  {
    id: 'tax',
    Art: TaxArt,
    icon: 'rupee',
    title: 'Tax worked out for you',
    text: 'GST in India, VAT or sales tax in 30+ countries — or a simple bill with no tax at all. DocGen picks the right tax and adds it up.',
    points: ['CGST + SGST or IGST, chosen from the buyer’s state', 'HSN/SAC codes and the tax summary on every invoice', 'Totals, round-off and the amount in words'],
  },
  {
    id: 'ledger',
    Art: LedgerArt,
    icon: 'users',
    title: 'Know who owes you',
    text: "Mark each bill paid, part-paid or on credit. Every customer and supplier gets a simple ledger: I'll get and I'll give — no accounting to learn.",
    points: ['Record a payment in two taps — the oldest bills are cleared first', 'Send a reminder with a due date by WhatsApp or SMS', 'Filter the ledger by date, see the running balance'],
  },
  {
    id: 'offline',
    Art: OfflineArt,
    icon: 'shield',
    title: 'Works offline. Your data stays with you.',
    text: 'Make bills when the network is down. Your documents, customers and prices are kept on your own computer or phone — never uploaded.',
    points: ['No internet needed to make documents', 'Back up to a file whenever you like', 'One license for your computer and your phone'],
  },
  {
    id: 'reports',
    Art: ReportsArt,
    icon: 'chart',
    title: 'Reports for your accountant',
    text: 'See your sales month by month, and send the whole month to your CA in a click.',
    points: ['All documents of a month as one PDF', 'A CSV list for Excel', 'The GST sales register for your returns'],
  },
];

/** The main features, each with its picture (alternating sides). */
export function FeatureShowcase() {
  return (
    <div className="showcase" data-testid="feature-showcase">
      {SHOWCASE.map(({ id, Art, icon, title, text, points }, i) => (
        <div key={id} className={`showcase-row ${i % 2 ? 'reverse' : ''}`} data-testid={`showcase-${id}`}>
          <div className="showcase-text">
            <span className="frow-icon">
              <Icon name={icon} size={20} />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
            <ul className="frow-points">
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div className="showcase-art">
            <Art />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Partner programme teaser near the end of the homepage. */
export function PartnerBand() {
  return (
    <section className="lp-section">
      <div className="partner-band" data-testid="partner-band">
        <div>
          <span className="lp-eyebrow">Partner Programme</span>
          <h2 className="lp-title">Accountant, IT shop or distributor? Earn with DocGen.</h2>
          <p className="lp-lead">
            Recommend DocGen to the businesses you already serve and earn a commission on every license they buy through your link — renewals included.
          </p>
          <ul className="partner-band-points">
            <li>
              <Icon name="check" size={16} /> Free to join
            </li>
            <li>
              <Icon name="check" size={16} /> Your own link and code
            </li>
            <li>
              <Icon name="check" size={16} /> Monthly payouts by UPI or bank
            </li>
          </ul>
        </div>
        <div className="partner-band-cta">
          <Link className="btn btn-primary btn-lg" to="/partners" data-testid="home-partners">
            Become a partner
          </Link>
          <Link className="btn btn-lg" to="/partners/login">
            Partner login
          </Link>
        </div>
      </div>
    </section>
  );
}
