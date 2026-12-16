/**
 * Screenshots of the real desktop app for the website's "A look inside" section
 * (server/frontend/public/screenshots/dashboard.png, invoice.png and documents.png, 1280 × 820).
 *
 * Starts DocGen offline on an empty data folder of its own, goes through the setup (Sharma Furniture Works,
 * Modern template, 15-day trial), makes a GST invoice in the editor and adds a few more documents, then takes
 * the three screens with the pop-up messages hidden. Your own DocGen data is not touched.
 *
 * Build first:  npx tauri build --debug --no-bundle
 * Run:          xvfb-run -a node e2e/site-shots.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DOCGEN_BINARY || path.join(root, 'src-tauri/target/debug/docgen');
const OUT = path.resolve(root, '../server/frontend/public/screenshots');
const DRIVER = 'http://127.0.0.1:4444';
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecc';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let session = null;

async function wd(method, url, body) {
  const res = await fetch(`${DRIVER}${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${JSON.stringify(json.value || json).slice(0, 300)}`);
  return json.value;
}
const s = (url) => `/session/${session}${url}`;
const exec = (script, args = []) => wd('POST', s('/execute/sync'), { script, args });
const invoke = (cmd, args = {}) =>
  wd('POST', s('/execute/async'), {
    script: `const done = arguments[arguments.length - 1];
      window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1]).then(done, (e) => done({ __error: String(e?.message || e) }));`,
    args: [cmd, args],
  });
async function find(css, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      const el = await wd('POST', s('/element'), { using: 'css selector', value: css });
      return el[ELEMENT] ?? Object.values(el)[0];
    } catch {
      await sleep(150);
    }
  }
  throw new Error(`Element not found: ${css}`);
}
async function clickCss(css) {
  await wd('POST', s(`/element/${await find(css)}/click`), {});
  await sleep(250);
}
async function clickText(text, selector = 'button, a, li, label') {
  const end = Date.now() + 8000;
  while (Date.now() < end) {
    const ok = await exec(
      `const els=[...document.querySelectorAll(arguments[1])].filter(e=>e.offsetParent!==null && e.textContent.trim().includes(arguments[0]));
       if(!els.length) return false; els.sort((a,b)=>a.textContent.length-b.textContent.length); els[0].click(); return true;`,
      [text, selector],
    );
    if (ok) return sleep(250);
    await sleep(150);
  }
  throw new Error(`Text not found: ${text}`);
}
async function type(css, text) {
  const id = await find(css);
  await wd('POST', s(`/element/${id}/clear`), {});
  await wd('POST', s(`/element/${id}/value`), { text });
  await sleep(150);
}
/** Type into the n-th element matching `css` (item rows repeat the same fields). */
async function typeNth(css, n, text) {
  const els = await wd('POST', s('/elements'), { using: 'css selector', value: css });
  const id = els[n][ELEMENT] ?? Object.values(els[n])[0];
  await wd('POST', s(`/element/${id}/clear`), {});
  await wd('POST', s(`/element/${id}/value`), { text });
  await sleep(150);
}
async function waitForText(text, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if ((await exec('return document.body.innerText')).includes(text)) return;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for: ${text}`);
}
const go = (hash) => exec('window.location.hash = arguments[0]', [hash]).then(() => sleep(900));
async function shot(name) {
  // No pop-up messages or tooltips on the website's pictures.
  await exec(`let st=document.getElementById('site-shot-css'); if(!st){st=document.createElement('style'); st.id='site-shot-css';
    st.textContent='.toasts,.help-tip-pop{display:none!important}'; document.head.appendChild(st);}`);
  await sleep(400);
  writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(await wd('GET', s('/screenshot')), 'base64'));
  console.log(`  saved ${name}.png`);
}

/** A saved document without tax (enough for the lists; the invoice is made in the editor). */
const plain = (type, party, date, status, amount, item) =>
  invoke('document_save', {
    payload: {
      defaultPrefix: { QUOTATION: 'QTN', DELIVERY_CHALLAN: 'DC', PURCHASE_ORDER: 'PO', PAYMENT_RECEIPT: 'RCT', SALES_ORDER: 'SO' }[type],
      document: {
        document_type: type, document_number: '', status, party_name: party, issue_date: date, currency: 'INR', currency_symbol: '₹',
        currency_decimals: 2, exchange_rate: '1', tax_mode: 'NONE', subtotal: amount, taxable: amount, grand_total: amount, meta: '{}',
      },
      items: [{ position: 0, name: item, quantity: '1', unit: 'Nos', unit_price: amount, tax_rate: '0', taxable_amount: amount, total_amount: amount }],
      taxes: [],
    },
  });

const xdg = mkdtempSync(path.join(tmpdir(), 'docgen-site-shots-'));
const driver = spawn('tauri-driver', ['--port', '4444'], { stdio: 'ignore', env: { ...process.env, XDG_DATA_HOME: xdg, DOCGEN_SERVER_URL: 'offline' } });
try {
  await sleep(1500);
  session = (await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'wry', 'tauri:options': { application: APP } } } })).sessionId;
  await sleep(1500);

  console.log('Setup');
  await waitForText('Welcome to DocGen');
  await clickCss('[data-testid="setup-next"]');
  await type('[data-testid="setup-company"]', 'Sharma Furniture Works');
  await type('[data-testid="setup-gstin"]', '27AAPFU0939F1ZV');
  await clickCss('[data-testid="business-trading"]');
  await clickCss('[data-testid="setup-next"]');
  await waitForText('Pick an invoice template');
  await clickCss('[data-testid="template-modern"]');
  await clickCss('[data-testid="setup-next"]');
  await waitForText('Activate DocGen');
  await clickCss('[data-testid="license-skip"]');
  await find('[data-testid="type-cards"]');
  await go('#/settings/company');
  await type('[data-testid="company-bank-name"]', 'HDFC Bank');
  await type('[data-testid="company-account-number"]', '50200012345678');
  await type('[data-testid="company-ifsc"]', 'HDFC0000123');
  await type('[data-testid="company-upi"]', 'sharmafurniture@hdfcbank');
  await clickText('Save changes');
  await sleep(600);

  console.log('Documents');
  await plain('PURCHASE_ORDER', 'Kaveri Timber Traders', '2026-12-02', 'ISSUED', '42480.00', 'Teak wood planks');
  await plain('QUOTATION', 'Rao Constructions', '2026-12-04', 'ACCEPTED', '75520.00', 'Office furniture set');
  await plain('SALES_ORDER', 'Rao Constructions', '2026-12-06', 'ISSUED', '75520.00', 'Office furniture set');
  await plain('DELIVERY_CHALLAN', 'Rao Constructions', '2026-12-09', 'COMPLETED', '75520.00', 'Office furniture set');
  await plain('PAYMENT_RECEIPT', 'Mehta Interiors', '2026-12-12', 'ISSUED', '18880.00', 'Payment received');
  await go('#/dashboard');
  await clickCss('[data-testid="create-TAX_INVOICE"]');
  await waitForText('New Tax Invoice');
  await type('[data-testid="party-name"]', 'ABC Construction Pvt Ltd');
  await type('[data-testid="party-gstin"]', '29ABCDE1234F1Z5');
  const items = [
    ['Teak Dining Table', '9403', '2', '25000'],
    ['Office Chair', '9401', '4', '3500'],
    ['Teak Bookshelf', '9403', '1', '18000'],
  ];
  for (const [i, [name, hsn, qty, rate]] of items.entries()) {
    if (i > 0) await clickCss('[data-testid="add-item"]');
    await type(`[data-testid="item-name-${i}"]`, name);
    await typeNth('[aria-label="HSN/SAC"]', i, hsn);
    await type(`[data-testid="item-qty-${i}"]`, qty);
    await type(`[data-testid="item-rate-${i}"]`, rate);
  }
  await clickCss('[data-testid="more-details"]');
  await type('[data-testid="meta-buyerOrderNo"]', 'PO/ABC/118');
  await type('[data-testid="meta-dispatchedThrough"]', 'Own vehicle');
  await type('[data-testid="meta-vehicleNo"]', 'MH12AB1234');
  await sleep(400);
  await clickCss('[data-testid="save-doc"]');
  await waitForText('INV-00001');
  await find('.doc');
  const hash = await exec('return location.hash');
  await invoke('document_set_status', { id: Number(hash.split('/').pop()), status: 'ISSUED' });
  await go('#/dashboard');
  await go(hash);
  await find('.doc');
  await sleep(1500);
  await shot('invoice');

  console.log('Lists');
  await go('#/manager');
  await waitForText('Document Manager');
  await sleep(800);
  await shot('documents');
  await go('#/dashboard');
  await find('[data-testid="type-cards"]');
  await sleep(800);
  await shot('dashboard');
} finally {
  if (session) await wd('DELETE', `/session/${session}`).catch(() => {});
  driver.kill();
  rmSync(xdg, { recursive: true, force: true });
}
