/**
 * API tests against a real HTTP server and a fresh database.
 * Runs on SQLite by default; set TEST_DATABASE_URL=mysql://… to run the same suite on MySQL.
 */

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgen-test-'));
process.env.NODE_ENV = 'test';
process.env.DATA_DIR = dataDir;
process.env.ENABLE_MOCK_PAYMENTS = 'true';

const { createKnex, migrate, nowIso } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { hashPassword, loadLicenseKeys } = await import('../src/lib/security.js');
const { seedDefaults } = await import('../src/services/common.js');
const { addSamplePlans } = await import('./sample-plans.js');

let knex;
let server;
let base;

async function api(method, url, { body, token } = {}) {
  const res = await fetch(`${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

/** Verify a desktop license token exactly like the Rust client does. */
function verifyToken(token) {
  const [bodyB64, sigB64] = token.split('.');
  const raw = Buffer.from(loadLicenseKeys().publicKeyB64, 'base64');
  const spki = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), raw]);
  const key = crypto.createPublicKey({ key: spki, format: 'der', type: 'spki' });
  assert.ok(crypto.verify(null, Buffer.from(bodyB64), key, Buffer.from(sigB64, 'base64url')), 'signature must verify with public key');
  return JSON.parse(Buffer.from(bodyB64, 'base64url').toString());
}

const device = (n = 1) => ({ deviceId: `test-device-${n}-abcdef`, deviceName: `PC ${n}`, platform: 'windows', appVersion: '1.0.0' });

before(async () => {
  knex = process.env.TEST_DATABASE_URL ? createKnex({ databaseUrl: process.env.TEST_DATABASE_URL }) : createKnex({ databaseUrl: '', sqliteFile: path.join(dataDir, 'test.sqlite') });
  if (process.env.TEST_DATABASE_URL) {
    for (const t of ['country_prices', 'app_data_uploads', 'support_messages', 'support_requests', 'plan_prices', 'audit_log', 'app_config', 'usage_stats', 'ads', 'devices', 'licenses', 'payments', 'clients', 'plans', 'admins', 'knex_migrations', 'knex_migrations_lock']) {
      await knex.schema.dropTableIfExists(t);
    }
  }
  await migrate(knex);
  await seedDefaults(knex);
  await addSamplePlans(knex);
  await knex('admins').insert({ email: 'owner@test.local', name: 'Owner', role: 'owner', password_hash: await hashPassword('owner-password-1'), created_at: nowIso() });
  server = createApp(knex, { logger: { error() {} } }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await knex?.destroy();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('client portal', () => {
  let token;
  test('register validates input', async () => {
    const bad = await api('POST', '/api/portal/auth/register', { body: { name: 'A', email: 'nope', password: 'short' } });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
  });

  test('register, duplicate email, login', async () => {
    const r = await api('POST', '/api/portal/auth/register', { body: { name: 'Asha Traders', email: 'Asha@Example.com', password: 'secret-pass-1' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.client.email, 'asha@example.com');
    const dup = await api('POST', '/api/portal/auth/register', { body: { name: 'Asha', email: 'asha@example.com', password: 'secret-pass-1' } });
    assert.equal(dup.status, 409);
    const wrong = await api('POST', '/api/portal/auth/login', { body: { email: 'asha@example.com', password: 'wrong-password' } });
    assert.equal(wrong.status, 401);
    const ok = await api('POST', '/api/portal/auth/login', { body: { email: 'asha@example.com', password: 'secret-pass-1' } });
    assert.equal(ok.status, 200);
    token = ok.body.token;
  });

  test('business details with GSTIN validation', async () => {
    const bad = await api('PUT', '/api/portal/me', { token, body: { gstin: '12345' } });
    assert.equal(bad.status, 400);
    const ok = await api('PUT', '/api/portal/me', { token, body: { business_name: 'Asha Traders', gstin: '29abcde1234f1z5', state: 'Karnataka' } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.client.gstin, '29ABCDE1234F1Z5');
  });

  test('desktop login without a license is refused with a clear code', async () => {
    const r = await api('POST', '/api/app/login', { body: { email: 'asha@example.com', password: 'secret-pass-1', ...device(1) } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error.code, 'NO_LICENSE');
  });

  test('checkout (mock provider) issues a license; desktop login activates it', async () => {
    const plans = await api('GET', '/api/portal/plans');
    const starter = plans.body.plans.find((p) => p.code === 'STARTER');
    const co = await api('POST', '/api/portal/checkout', { token, body: { acceptTerms: true, planId: starter.id, provider: 'mock' } });
    assert.equal(co.status, 201);
    assert.equal(co.body.payment.status, 'pending');
    assert.equal(co.body.checkout.type, 'mock');
    const paid = await api('POST', `/api/portal/payments/${co.body.payment.id}/confirm`, { token, body: { outcome: 'success' } });
    assert.equal(paid.status, 200);
    assert.equal(paid.body.payment.status, 'paid');
    assert.match(paid.body.license.code, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(paid.body.license.status, 'active', 'a bought license is valid from the payment date');
    assert.equal(paid.body.license.daysLeft, 365);
    // Confirming twice is idempotent.
    const again = await api('POST', `/api/portal/payments/${co.body.payment.id}/confirm`, { token, body: {} });
    assert.equal(again.body.license.id, paid.body.license.id);

    const login = await api('POST', '/api/app/login', { body: { email: 'asha@example.com', password: 'secret-pass-1', ...device(1) } });
    assert.equal(login.status, 200);
    const payload = verifyToken(login.body.token);
    assert.equal(payload.status, 'active');
    assert.equal(payload.did, device(1).deviceId);
    assert.equal(payload.planName, 'Starter');
    const days = (Date.parse(payload.expiresAt) - Date.now()) / 86400000;
    assert.ok(days > 364 && days < 366, `validity starts at activation (${days})`);

    // Starter allows one computer.
    const second = await api('POST', '/api/app/login', { body: { email: 'asha@example.com', password: 'secret-pass-1', ...device(2) } });
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, 'DEVICE_LIMIT');

    // Release the first computer from the portal, then the second can activate.
    const lic = await api('GET', '/api/portal/licenses', { token });
    const dev = lic.body.licenses[0].devices[0];
    assert.equal(dev.name, 'PC 1');
    const rel = await api('POST', `/api/portal/licenses/${lic.body.licenses[0].id}/devices/${dev.id}/release`, { token });
    assert.equal(rel.status, 204);
    const third = await api('POST', '/api/app/login', { body: { email: 'asha@example.com', password: 'secret-pass-1', ...device(2) } });
    assert.equal(third.status, 200);
  });

  test('payment history is paginated', async () => {
    const r = await api('GET', '/api/portal/payments?page=1&pageSize=5', { token });
    assert.equal(r.status, 200);
    assert.equal(r.body.page, 1);
    assert.ok(r.body.total >= 1);
  });
});

describe('activation codes and license refresh', () => {
  let adminToken;
  let code;
  let appToken;
  before(async () => {
    const r = await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } });
    adminToken = r.body.token;
  });

  test('admin generates a batch of codes without payment', async () => {
    const plans = await api('GET', '/api/admin/plans', { token: adminToken });
    const business = plans.body.plans.find((p) => p.code === 'BUSINESS');
    const r = await api('POST', '/api/admin/licenses', { token: adminToken, body: { planId: business.id, count: 3, notes: 'Dealer batch' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.licenses.length, 3);
    code = r.body.licenses[0].code;
    assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  test('code format and unknown codes are rejected', async () => {
    const bad = await api('POST', '/api/app/activate', { body: { code: 'ab12-cd34', ...device(5) } });
    assert.equal(bad.body.error.code, 'INVALID_CODE_FORMAT');
    const unknown = await api('POST', '/api/app/activate', { body: { code: 'ZZZZ-ZZZZ-ZZZZ', ...device(5) } });
    assert.equal(unknown.status, 404);
  });

  test('activate with code; refresh picks up admin extension and suspension', async () => {
    const r = await api('POST', '/api/app/activate', { body: { code: code.toLowerCase().replace(/-/g, ' '), ...device(5) } });
    assert.equal(r.status, 200);
    appToken = r.body.token;
    const first = verifyToken(appToken);
    assert.equal(first.maxDevices, 3);

    const list = await api('GET', `/api/admin/licenses?q=${code}`, { token: adminToken });
    const id = list.body.rows[0].id;
    const ext = await api('POST', `/api/admin/licenses/${id}/extend`, { token: adminToken, body: { days: 30 } });
    assert.equal(ext.status, 200);
    const refreshed = await api('POST', '/api/app/license/refresh', { body: { token: appToken, deviceId: device(5).deviceId } });
    assert.equal(refreshed.status, 200);
    const second = verifyToken(refreshed.body.token);
    assert.ok(Date.parse(second.expiresAt) - Date.parse(first.expiresAt) > 29 * 86400000);

    await api('PUT', `/api/admin/licenses/${id}`, { token: adminToken, body: { status: 'suspended' } });
    const suspended = await api('POST', '/api/app/license/refresh', { body: { token: appToken, deviceId: device(5).deviceId } });
    assert.equal(verifyToken(suspended.body.token).status, 'suspended');
    const blocked = await api('POST', '/api/app/activate', { body: { code, ...device(6) } });
    assert.equal(blocked.body.error.code, 'LICENSE_SUSPENDED');
    await api('PUT', `/api/admin/licenses/${id}`, { token: adminToken, body: { status: 'active', expiresAt: new Date(Date.now() - 86400000).toISOString() } });
    const expired = await api('POST', '/api/app/activate', { body: { code, ...device(7) } });
    assert.equal(expired.body.error.code, 'LICENSE_EXPIRED');
  });

  test('tampered or foreign tokens are rejected', async () => {
    const [b, s] = appToken.split('.');
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b, 'base64url')), maxDevices: 999 })).toString('base64url');
    const r = await api('POST', '/api/app/license/refresh', { body: { token: `${forged}.${s}`, deviceId: device(5).deviceId } });
    assert.equal(r.status, 401);
    const other = await api('POST', '/api/app/license/refresh', { body: { token: appToken, deviceId: device(9).deviceId } });
    assert.equal(other.status, 401);
  });

  test('release frees the device', async () => {
    const r = await api('POST', '/api/app/license/release', { body: { token: appToken, deviceId: device(5).deviceId } });
    assert.equal(r.status, 204);
    const after = await api('POST', '/api/app/license/refresh', { body: { token: appToken, deviceId: device(5).deviceId } });
    assert.equal(after.body.error.code, 'DEVICE_RELEASED');
  });
});

describe('admin', () => {
  let t;
  before(async () => {
    t = (await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } })).body.token;
  });

  test('requires authentication', async () => {
    assert.equal((await api('GET', '/api/admin/clients')).status, 401);
    assert.equal((await api('GET', '/api/admin/clients', { token: 'garbage' })).status, 401);
    const clientToken = (await api('POST', '/api/portal/auth/login', { body: { email: 'asha@example.com', password: 'secret-pass-1' } })).body.token;
    assert.equal((await api('GET', '/api/admin/clients', { token: clientToken })).status, 401, 'client tokens are not admin tokens');
  });

  test('create client manually and activate a license for them without payment', async () => {
    const c = await api('POST', '/api/admin/clients', { token: t, body: { name: 'Ravi Builders', email: 'ravi@example.com', business_name: 'Ravi Builders Pvt Ltd', state: 'Kerala' } });
    assert.equal(c.status, 201);
    assert.ok(c.body.temporaryPassword.length >= 8);
    const plans = (await api('GET', '/api/admin/plans', { token: t })).body.plans;
    const lifetime = plans.find((p) => p.code === 'LIFETIME');
    const l = await api('POST', '/api/admin/licenses', { token: t, body: { planId: lifetime.id, clientId: c.body.client.id, activateNow: true } });
    assert.equal(l.body.licenses[0].status, 'active');
    assert.equal(l.body.licenses[0].lifetime, true);
    const login = await api('POST', '/api/app/login', { body: { email: 'ravi@example.com', password: c.body.temporaryPassword, ...device(11) } });
    assert.equal(login.status, 200);
    assert.equal(verifyToken(login.body.token).expiresAt, null);
    const detail = await api('GET', `/api/admin/clients/${c.body.client.id}`, { token: t });
    assert.equal(detail.body.licenses.length, 1);
    assert.equal(detail.body.licenses[0].devices.length, 1);
  });

  test('manual payment marked paid by admin', async () => {
    const client = (await api('POST', '/api/portal/auth/login', { body: { email: 'asha@example.com', password: 'secret-pass-1' } })).body.token;
    const co = await api('POST', '/api/portal/checkout', { token: client, body: { acceptTerms: true, planId: 1, provider: 'manual' } });
    assert.equal(co.body.checkout.type, 'manual');
    const pending = await api('POST', `/api/portal/payments/${co.body.payment.id}/confirm`, { token: client, body: {} });
    assert.equal(pending.status, 202);
    const mark = await api('POST', `/api/admin/payments/${co.body.payment.id}/mark-paid`, { token: t, body: { reference: 'UTR123' } });
    assert.equal(mark.body.payment.status, 'paid');
    assert.ok(mark.body.license.code);
    const list = await api('GET', '/api/admin/payments?status=paid', { token: t });
    assert.ok(list.body.rows.every((p) => p.status === 'paid'));
  });

  test('plans CRUD with validation', async () => {
    const bad = await api('POST', '/api/admin/plans', { token: t, body: { code: 'x', name: '' } });
    assert.equal(bad.status, 400);
    const ok = await api('POST', '/api/admin/plans', {
      token: t,
      body: { code: 'PRO_MONTHLY', name: 'Pro Monthly', price: 199, durationDays: 30, maxDevices: 2, features: ['2 computers'] },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.plan.pricePaise, 19900);
    assert.equal(ok.body.plan.prices.length, 1, 'a single price + duration becomes the price list');
    const upd = await api('PUT', `/api/admin/plans/${ok.body.plan.id}`, {
      token: t,
      body: { ...ok.body.plan, prices: [{ ...ok.body.plan.prices[0], price: 249 }], isPublic: false },
    });
    assert.equal(upd.body.plan.price, 249);
    const pub = await api('GET', '/api/portal/plans');
    assert.ok(!pub.body.plans.some((p) => p.code === 'PRO_MONTHLY'), 'private plans are hidden from the portal');
  });

  test('ads and app configuration reach the desktop config endpoint', async () => {
    const insecure = await api('POST', '/api/admin/ads', { token: t, body: { title: 'x', linkUrl: 'http://evil.example' } });
    assert.equal(insecure.status, 400);
    const ad = await api('POST', '/api/admin/ads', {
      token: t,
      body: {
        title: 'Festive offer',
        description: '20% off Business plan',
        imageUrl: 'https://cdn.example.com/banner.png',
        linkUrl: 'https://docgen.reyven.in/offer',
        html: '<b>Offer</b>',
        frequencyDays: 10,
        target: { licenseStatus: 'trial', platforms: ['windows'] },
      },
    });
    assert.equal(ad.status, 201);
    const hidden = await api('POST', '/api/admin/ads', { token: t, body: { title: 'Old', endAt: '2020-01-01T00:00:00Z' } });
    assert.equal(hidden.status, 201);
    const cfg = await api('PUT', '/api/admin/config', {
      token: t,
      body: {
        configIntervalDays: 14,
        adPolicy: { minDaysBetweenAds: 5, maxPerMonth: 3, firstOpenDelayDays: 0 },
        defaultAdEnabled: false,
        app: { latestVersion: '1.1.0', downloadUrl: 'https://docgen.reyven.in/docgen', message: '' },
        help: { youtubeChannel: 'https://www.youtube.com/@FlowStack-India', videos: [{ title: 'Create your first invoice', url: 'https://www.youtube.com/watch?v=abcdefghijk' }] },
      },
    });
    assert.equal(cfg.status, 200);
    const app = await api('GET', '/api/app/config');
    assert.equal(app.body.configIntervalDays, 14);
    assert.equal(app.body.defaultAdEnabled, false);
    assert.equal(app.body.ads.length, 1, 'expired ads are not published');
    assert.equal(app.body.ads[0].target.licenseStatus, 'trial');
    assert.equal(app.body.help.videos.length, 1);
    const evt = await api('POST', '/api/app/events', { body: { event: 'AD_SHOWN', adId: ad.body.ad.id } });
    assert.equal(evt.status, 204);
    const ads = await api('GET', '/api/admin/ads', { token: t });
    assert.equal(ads.body.rows.find((a) => a.id === ad.body.ad.id).stats.AD_SHOWN, 1);
    const adminCfg = await api('GET', '/api/admin/config', { token: t });
    assert.ok(adminCfg.body.recentChecks[0].count >= 1);
  });

  test('audit log records admin actions', async () => {
    const r = await api('GET', '/api/admin/audit?pageSize=100', { token: t });
    const actions = r.body.rows.map((x) => x.action);
    for (const a of ['license.create', 'license.extend', 'payment.mark_paid', 'plan.create', 'ad.create', 'config.update']) {
      assert.ok(actions.includes(a), `missing audit ${a}`);
    }
  });

  test('pagination limits are enforced', async () => {
    const r = await api('GET', '/api/admin/licenses?pageSize=1000', { token: t });
    assert.equal(r.status, 400);
    const ok = await api('GET', '/api/admin/licenses?pageSize=2&page=2', { token: t });
    assert.equal(ok.body.rows.length, 2);
    assert.equal(ok.body.page, 2);
  });
});

describe('Android app: license and origin', () => {
  let adminToken;
  let appToken;
  const phone = { ...device(21), deviceKind: 'mobile', platform: 'android' };
  const backup = (docs) => ({
    format: 'docgen-mobile-data',
    version: 1,
    exportedAt: new Date().toISOString(),
    stores: {
      documents: docs,
      parties: [{ id: 1, name: 'Ravi Traders', phone: '9876543210' }, { id: 2, name: 'Sample', is_demo: 1 }],
      products: [{ id: 1, name: 'Rice 5kg' }],
      settings: [],
    },
  });

  before(async () => {
    adminToken = (await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } })).body.token;
    const plans = await api('GET', '/api/admin/plans', { token: adminToken });
    const plan = plans.body.plans.find((p) => p.code === 'BUSINESS');
    const created = await api('POST', '/api/admin/licenses', { token: adminToken, body: { planId: plan.id, count: 1, notes: 'Android upgrade' } });
    const code = created.body.licenses[0].code;
    await knex('licenses').where({ code }).update({ max_mobile_devices: 2 });
    const r = await api('POST', '/api/app/activate', { body: { code, ...phone } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    appToken = r.body.token;
  });

  test('no data upload: the phone keeps its data (the online copy was withdrawn)', async () => {
    const r = await api('POST', '/api/app/migrate', { body: { token: appToken, deviceId: phone.deviceId, data: backup([]) } });
    assert.equal(r.status, 404);
  });

  test('CORS: the app origin may call the app endpoints only', async () => {
    const appCall = await fetch(`${base}/api/app/public-key`, { headers: { Origin: 'http://localhost:47312' } });
    assert.equal(appCall.headers.get('access-control-allow-origin'), 'http://localhost:47312');
    const portal = await fetch(`${base}/api/portal/products`, { headers: { Origin: 'http://localhost:47312' } });
    assert.equal(portal.headers.get('access-control-allow-origin'), null);
  });
});

describe('errors', () => {
  test('unknown endpoint and malformed JSON return friendly JSON errors', async () => {
    const r = await api('GET', '/api/nope');
    assert.equal(r.status, 404);
    assert.equal(r.body.error.code, 'NOT_FOUND');
    const res = await fetch(`${base}/api/portal/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'BAD_JSON');
  });
});

describe('free trial download (/free-download)', () => {
  let t;
  const upload = (url, name, bytes = 'trial build') => {
    const form = new FormData();
    form.append('file', new Blob([bytes]), name);
    return fetch(`${base}/api/admin${url}`, { method: 'POST', headers: { Authorization: `Bearer ${t}` }, body: form });
  };
  before(async () => {
    t = (await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } })).body.token;
  });

  test('nothing uploaded: the list is empty ("coming soon") and no file is served', async () => {
    const r = await api('GET', '/api/free-download');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.files, []);
    assert.deepEqual((await api('GET', '/api/portal/site')).body.freeTrial, []);
    assert.equal((await fetch(`${base}/api/free-download/windows`)).status, 404);
  });

  test('only admins (owner/admin) upload a trial; the file type is checked', async () => {
    const form = new FormData();
    form.append('file', new Blob(['x']), 'DocGen-trial.exe');
    assert.equal((await fetch(`${base}/api/admin/downloads/free-trial/windows`, { method: 'POST', body: form })).status, 401);
    assert.equal((await upload('/downloads/free-trial/windows', 'notes.txt')).status, 400);
    assert.equal((await upload('/downloads/free-trial/android', 'DocGen.exe')).status, 400);
  });

  test('the trial file is public; the licensed installer never is', async () => {
    assert.equal((await upload('/downloads/windows', 'DocGen_licensed_setup.exe', 'LICENSED BUILD')).status, 201);
    // Licensed installer only: the public endpoint still has nothing to give.
    assert.equal((await fetch(`${base}/api/free-download/windows`)).status, 404);
    assert.deepEqual((await api('GET', '/api/free-download')).body.files, []);

    const up = await upload('/downloads/free-trial/windows', 'DocGen_Trial_30days_setup.exe', 'TRIAL BUILD');
    assert.equal(up.status, 201);
    assert.equal((await up.json()).installer.fileName, 'DocGen_Trial_30days_setup.exe');
    const list = (await api('GET', '/api/free-download')).body.files;
    assert.equal(list.length, 1);
    assert.deepEqual({ platform: list[0].platform, type: list[0].type, url: list[0].url }, { platform: 'windows', type: 'file', url: '/api/free-download/windows' });
    const site = (await api('GET', '/api/portal/site')).body;
    assert.equal(site.freeTrial[0].fileName, 'DocGen_Trial_30days_setup.exe', 'the website data lists the trial at once');

    // Without the form: the old address opens the form on the website, no file.
    const direct = await fetch(`${base}/api/free-download/windows`, { redirect: 'manual' });
    assert.equal(direct.status, 302);
    assert.equal(direct.headers.get('location'), '/free-download?platform=windows');
    // Name, email and mobile number → a personal link that gives the file.
    const lead = await api('POST', '/api/free-download/lead', { body: { name: 'Asha Verma', email: 'Asha@Example.com', phone: '+91 98765 43210', platform: 'windows' } });
    assert.equal(lead.status, 201);
    assert.match(lead.body.url, /^\/api\/free-download\/windows\?t=/);
    const res = await fetch(`${base}${lead.body.url}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-disposition'), /DocGen_Trial_30days_setup\.exe/);
    assert.equal(await res.text(), 'TRIAL BUILD', 'the trial file, not the licensed installer');

    // The admin panel shows both slots separately.
    const admin = (await api('GET', '/api/admin/downloads', { token: t })).body;
    assert.equal(admin.installers.find((i) => i.platform === 'windows').fileName, 'DocGen_licensed_setup.exe');
    assert.equal(admin.trialInstallers.find((i) => i.platform === 'windows').fileName, 'DocGen_Trial_30days_setup.exe');
  });

  test('the form checks name, email and mobile number; the link is for one platform; sign-ups are listed for admins', async () => {
    const bad = [
      [{ name: 'A', email: 'a@b.co', phone: '9876543210' }, 'name'],
      [{ name: 'Ravi', email: 'not-an-email', phone: '9876543210' }, 'email'],
      [{ name: 'Ravi', email: 'ravi@example.com', phone: '12' }, 'phone'],
      [{ name: 'Ravi', email: 'ravi@example.com', phone: 'call me' }, 'phone'],
      [{ name: 'Ravi', email: 'ravi@example.com' }, 'phone'],
    ];
    for (const [body, field] of bad) {
      const r = await api('POST', '/api/free-download/lead', { body: { platform: 'windows', ...body } });
      assert.equal(r.status, 400, field);
      assert.ok(r.body.error.details.fields[field], field);
    }
    assert.equal((await api('POST', '/api/free-download/lead', { body: { name: 'Ravi', email: 'ravi@example.com', phone: '9876543210', platform: 'macos' } })).status, 404, 'no macOS trial uploaded');

    const lead = (await api('POST', '/api/free-download/lead', { body: { name: 'Ravi Kumar', email: 'ravi@example.com', phone: '98765-43210', platform: 'windows', partner: 'RAVI4821' } })).body;
    const token = lead.url.split('t=')[1];
    assert.equal((await fetch(`${base}/api/free-download/linux?t=${token}`, { redirect: 'manual' })).status, 404, 'no Linux trial');
    assert.equal((await fetch(`${base}/api/free-download/windows?t=forged`, { redirect: 'manual' })).status, 302, 'a made-up link opens the form');
    // The same person again: one row, counted twice, details updated.
    await api('POST', '/api/free-download/lead', { body: { name: 'Ravi Kumar', email: 'RAVI@example.com', phone: '9876543210', platform: 'windows' } });
    // A spam robot fills the hidden field: nothing is kept.
    assert.equal((await api('POST', '/api/free-download/lead', { body: { name: 'Bot', email: 'bot@spam.test', phone: '9876543210', platform: 'windows', website: 'http://spam' } })).status, 201);

    assert.equal((await api('GET', '/api/admin/download-leads')).status, 401, 'admins only');
    const list = (await api('GET', '/api/admin/download-leads', { token: t })).body;
    assert.deepEqual(list.rows.map((l) => l.email).sort(), ['asha@example.com', 'ravi@example.com']);
    const ravi = list.rows.find((l) => l.email === 'ravi@example.com');
    assert.deepEqual([ravi.name, ravi.phone, ravi.platform, ravi.downloads, ravi.partnerCode], ['Ravi Kumar', '9876543210', 'windows', 2, 'RAVI4821']);
    assert.equal((await api('GET', '/api/admin/download-leads?q=asha', { token: t })).body.rows.length, 1);
    const csv = await fetch(`${base}/api/admin/download-leads.csv`, { headers: { Authorization: `Bearer ${t}` } });
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    const text = await csv.text();
    assert.match(text, /Name,Email,Mobile,Platform/);
    assert.match(text, /Asha Verma,asha@example.com,'\+91 98765 43210,windows/);
  });

  test('sign-ups are copied to Firebase (Firestore) once a service account is set, and again after Firebase was down', async () => {
    const { config } = await import('../src/config.js');
    const http = await import('node:http');
    // A stand-in for Google: the OAuth token endpoint and Firestore's REST API.
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const docs = new Map();
    let firestoreDown = false;
    const google = http.createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const reply = (status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
      if (req.url === '/token') {
        const assertion = new URLSearchParams(raw).get('assertion') || '';
        const [h, c, sig] = assertion.split('.');
        const ok = crypto.verify('RSA-SHA256', Buffer.from(`${h}.${c}`), publicKey, Buffer.from(sig || '', 'base64url'));
        const claims = JSON.parse(Buffer.from(c || 'e30', 'base64url').toString());
        return ok && claims.scope === 'https://www.googleapis.com/auth/datastore' && claims.iss === 'docgen@docgen-test.iam.gserviceaccount.com'
          ? reply(200, { access_token: 'ya29.test', expires_in: 3600 })
          : reply(400, { error: 'invalid_grant' });
      }
      if (req.headers.authorization !== 'Bearer ya29.test') return reply(401, { error: { status: 'UNAUTHENTICATED' } });
      if (firestoreDown) return reply(503, { error: { status: 'UNAVAILABLE' } });
      const m = decodeURIComponent(req.url).match(/^\/v1\/projects\/docgen-test\/databases\/\(default\)\/documents\/free_downloads\/(.+)$/);
      if (req.method !== 'PATCH' || !m) return reply(404, { error: { status: 'NOT_FOUND' } });
      docs.set(m[1], JSON.parse(raw).fields);
      return reply(200, {});
    });
    await new Promise((r) => google.listen(0, '127.0.0.1', r));
    const g = `http://127.0.0.1:${google.address().port}`;
    const saved = { ...config.firebase };
    try {
      let list = (await api('GET', '/api/admin/download-leads', { token: t })).body;
      assert.equal(list.firebase.configured, false, 'no service account yet');
      assert.ok(list.rows.every((l) => !l.inFirebase));

      config.firebase.serviceAccount = Buffer.from(JSON.stringify({
        type: 'service_account', project_id: 'docgen-test', client_email: 'docgen@docgen-test.iam.gserviceaccount.com',
        private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: `${g}/token`,
      })).toString('base64');
      config.firebase.firestoreBase = `${g}/v1`;

      // The sign-ups made before Firebase was set up are copied with "Sync now".
      assert.equal((await api('POST', '/api/admin/download-leads/sync')).status, 401);
      const sync = (await api('POST', '/api/admin/download-leads/sync', { token: t })).body;
      assert.equal(sync.pending, 0);
      assert.equal(sync.firebase.projectId, 'docgen-test');
      const ravi = docs.get('ravi@example.com');
      assert.deepEqual([ravi.name.stringValue, ravi.phone.stringValue, ravi.platform.stringValue, ravi.downloads.integerValue, ravi.partnerCode.stringValue, ravi.source.stringValue],
        ['Ravi Kumar', '9876543210', 'windows', '2', 'RAVI4821', 'website']);
      assert.ok(docs.has('asha@example.com'));
      assert.ok(!docs.has('bot@spam.test'), 'spam is never kept, so never copied');

      // A new sign-up goes to Firebase by itself, in the background.
      await api('POST', '/api/free-download/lead', { body: { name: 'Sunita Rao', email: 'sunita@example.com', phone: '9000012345', platform: 'windows' } });
      for (let i = 0; i < 50 && !docs.has('sunita@example.com'); i++) await new Promise((r) => setTimeout(r, 40));
      assert.equal(docs.get('sunita@example.com')?.name.stringValue, 'Sunita Rao');

      // Firebase down: the download still works; the sign-up waits and is copied later.
      firestoreDown = true;
      const lead = await api('POST', '/api/free-download/lead', { body: { name: 'Imran Shaikh', email: 'imran@example.com', phone: '9000054321', platform: 'windows' } });
      assert.equal((await fetch(`${base}${lead.body.url}`)).status, 200);
      const down = (await api('POST', '/api/admin/download-leads/sync', { token: t })).body;
      assert.equal(down.pending, 1);
      assert.match(down.firebase.lastError, /503/);
      list = (await api('GET', '/api/admin/download-leads', { token: t })).body;
      assert.equal(list.rows.find((l) => l.email === 'imran@example.com').inFirebase, false);
      firestoreDown = false;
      const again = (await api('POST', '/api/admin/download-leads/sync', { token: t })).body;
      assert.deepEqual([again.pending, again.firebase.lastError], [0, '']);
      assert.ok(docs.has('imran@example.com'));
      list = (await api('GET', '/api/admin/download-leads', { token: t })).body;
      assert.ok(list.rows.every((l) => l.inFirebase));
    } finally {
      Object.assign(config.firebase, saved);
      google.close();
    }
  });

  test('unknown platforms and path tricks get 404', async () => {
    for (const p of ['android', '__proto__', 'constructor', '..', '..%2Fwindows', '%2E%2E%2F%2E%2E%2Fdocgen.sqlite', 'windows%2F..%2F..%2Fwindows']) {
      const res = await fetch(`${base}/api/free-download/${p}`);
      assert.equal(res.status, 404, p);
      assert.doesNotMatch(await res.text(), /LICENSED BUILD|SQLite/, p);
    }
    // Deeper paths are not routes at all.
    assert.equal((await fetch(`${base}/api/free-download/windows/x`)).status, 404);
  });

  test('a trial link instead of a file; removing the trial file', async () => {
    const settings = (await api('GET', '/api/admin/downloads', { token: t })).body.settings;
    settings.macos.trialUrl = 'https://downloads.example.com/DocGen-trial.dmg';
    assert.equal((await api('PUT', '/api/admin/downloads/settings', { token: t, body: settings })).status, 200);
    let files = (await api('GET', '/api/free-download')).body.files;
    assert.deepEqual(files.map((f) => `${f.platform}:${f.type}`), ['windows:file', 'macos:link']);
    assert.equal(files[1].url, 'https://downloads.example.com/DocGen-trial.dmg');

    const del = await fetch(`${base}/api/admin/downloads/free-trial/windows`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } });
    assert.equal(del.status, 204);
    assert.equal((await fetch(`${base}/api/free-download/windows`)).status, 404);
    files = (await api('GET', '/api/free-download')).body.files;
    assert.deepEqual(files.map((f) => f.platform), ['macos']);
    // The licensed installer is untouched.
    assert.equal((await api('GET', '/api/admin/downloads', { token: t })).body.installers.find((i) => i.platform === 'windows').fileName, 'DocGen_licensed_setup.exe');
  });
});

describe('search engines', () => {
  test('robots.txt keeps panels and the API out and lists the sitemap', async () => {
    const text = await (await fetch(`${base}/robots.txt`)).text();
    for (const line of ['Disallow: /admin', 'Disallow: /account', 'Disallow: /api/', `Sitemap: ${base}/sitemap.xml`]) assert.ok(text.includes(line), line);
  });

  test('sitemap entries carry their last-modified date', async () => {
    const { sitemapXml, withHead } = await import('../src/services/ssr.js');
    const xml = sitemapXml('https://docgen.reyven.in', ['/', { path: '/articles/x', lastmod: '2026-12-10' }]);
    assert.ok(xml.includes('<loc>https://docgen.reyven.in/</loc></url>'));
    assert.ok(xml.includes('<loc>https://docgen.reyven.in/articles/x</loc><lastmod>2026-12-10</lastmod>'));
    const head = withHead('<html><head><title>x</title><meta name="description" content="d" /></head></html>', {
      title: 'T',
      description: 'D',
      canonical: 'https://docgen.reyven.in/a',
      origin: 'https://docgen.reyven.in',
      og: { type: 'article' },
      jsonLd: { '@context': 'https://schema.org', name: '</script><script>alert(1)</script>' },
    });
    assert.ok(head.includes('<link rel="canonical" href="https://docgen.reyven.in/a" />'));
    assert.ok(head.includes('<meta property="og:image" content="https://docgen.reyven.in/og-image.png" />'));
    assert.ok(head.includes('<meta name="twitter:card" content="summary_large_image" />'));
    assert.ok(head.includes('<meta property="og:type" content="article" />'));
    assert.ok(!head.includes('</script><script>'), 'JSON-LD cannot end its element');
    const noindex = withHead('<head></head>', { title: 'T', canonical: 'https://docgen.reyven.in/x', noindex: true });
    assert.ok(noindex.includes('noindex') && !noindex.includes('rel="canonical"'));
  });
});

describe('the web app is for customers with a license (no free trial)', () => {
  const web = { deviceId: 'm-webtrial-device-0001', deviceName: 'Browser', platform: 'web', appVersion: '3.8.7', deviceKind: 'mobile' };
  test('an account without a license cannot open the web app', async () => {
    await api('POST', '/api/portal/auth/register', { body: { name: 'Trial Person', email: 'trial@example.com', password: 'secret-pass-1' } });
    const r = await api('POST', '/api/app/login', { body: { email: 'trial@example.com', password: 'secret-pass-1', ...web } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error.code, 'NO_LICENSE');
    assert.equal((await knex('clients').where({ email: 'trial@example.com' }).first()).web_trial_started_at, null);
  });

  test('the old trial addresses refuse: older copies of the web app ask for a license', async () => {
    const start = await api('POST', '/api/app/trial/start', { body: { email: 'trial@example.com', password: 'secret-pass-1', ...web } });
    assert.equal(start.status, 403);
    assert.equal(start.body.error.code, 'PAID_ONLY');
    assert.match(start.body.error.message, /customers with a license/);
    const doc = await api('POST', '/api/app/trial/document', { body: { token: 'x', deviceId: web.deviceId } });
    assert.equal(doc.body.error.code, 'PAID_ONLY');
    // INVALID_TOKEN makes an older copy forget its stored trial (lib/license.js refreshTrial until 3.8.7).
    const refresh = await api('POST', '/api/app/trial/refresh', { body: { token: 'x', deviceId: web.deviceId } });
    assert.equal(refresh.status, 401);
    assert.equal(refresh.body.error.code, 'INVALID_TOKEN');
  });
});

describe('prices by country', () => {
  const site = async (headers = {}, q = '') => {
    const res = await fetch(`${base}/api/portal/site${q}`, { headers });
    return res.json();
  };
  const docgen = (s) => s.products.find((p) => p.code === 'DOCGEN');

  test('India and unknown countries see INR; detected countries see their own currency', async () => {
    const india = await site();
    assert.equal(india.pricing.country, 'IN');
    assert.equal(docgen(india).currency, 'INR');
    assert.equal(india.countryPrices, undefined, 'the full price table is not sent');
    assert.ok(india.pricing.countries.some((c) => c.code === 'US' && c.currency === 'USD'));

    const enUs = await site({ 'Accept-Language': 'en-US,en;q=0.9' });
    assert.equal(docgen(enUs).currency, 'INR', 'the browser language alone does not change the currency');
    const us = await site({ 'CF-IPCountry': 'US' });
    assert.equal(us.pricing.country, 'US');
    assert.equal(docgen(us).currency, 'USD');
    assert.deepEqual(docgen(us).prices.map((p) => p.price), [29, 49, 99]);
    assert.deepEqual(docgen(us).prices.map((p) => p.inrPrice), [1250, 2250, 4999]);

    const ca = await site({ 'CloudFront-Viewer-Country': 'CA' });
    assert.equal(docgen(ca).currency, 'CAD');
    const asked = await site({}, '?country=AU');
    assert.equal(docgen(asked).currency, 'AUD', 'the website may ask for the device’s country');
    const chosen = await site({ Cookie: 'dg_country=GB', 'CF-IPCountry': 'CA' });
    assert.equal(docgen(chosen).currency, 'GBP', 'the visitor’s own choice wins');
    const om = await site({ Cookie: 'dg_country=OM' });
    assert.equal(docgen(om).prices[0].price, 10, 'three-decimal currencies');
    const jp = await site({ Cookie: 'dg_country=JP' });
    assert.equal(jp.pricing.country, 'IN');
    assert.equal(docgen(jp).currency, 'INR', 'a country without prices pays INR');
  });

  test('checkout charges the country price and keeps the INR value for reports', async () => {
    const token = (await api('POST', '/api/portal/auth/login', { body: { email: 'asha@example.com', password: 'secret-pass-1' } })).body.token;
    const plan = (await api('GET', '/api/portal/plans')).body.plans.find((p) => p.code === 'DOCGEN');
    const co = await api('POST', '/api/portal/checkout', { token, body: { acceptTerms: true, planId: plan.id, priceId: plan.prices[1].id, provider: 'mock', country: 'US' } });
    assert.equal(co.status, 201);
    const row = await knex('payments').where({ id: co.body.payment.id }).first();
    assert.equal(row.currency, 'USD');
    assert.equal(Number(row.amount_paise), 4900);
    assert.equal(Number(row.inr_paise), 225000);
    const inr = await api('POST', '/api/portal/checkout', { token, body: { acceptTerms: true, planId: plan.id, priceId: plan.prices[0].id, provider: 'mock', country: 'IN' } });
    const r2 = await knex('payments').where({ id: inr.body.payment.id }).first();
    assert.equal(r2.currency, 'INR');
    assert.equal(Number(r2.amount_paise), 125000);
    assert.equal(Number(r2.inr_paise), 125000);
  });

  test('admin edits prices by country; incomplete countries are refused', async () => {
    const t = (await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } })).body.token;
    const plan = (await api('GET', '/api/admin/plans', { token: t })).body.plans.find((p) => p.code === 'DOCGEN');
    const cur = await api('GET', `/api/admin/plans/${plan.id}/country-prices`, { token: t });
    assert.equal(cur.status, 200);
    assert.equal(cur.body.prices.length, 3);
    const us = cur.body.countries.find((c) => c.country === 'US');
    assert.equal(us.amounts[cur.body.prices[0].id], 29);
    const ids = cur.body.prices.map((p) => p.id);
    const missing = await api('PUT', `/api/admin/plans/${plan.id}/country-prices`, { token: t, body: { countries: [{ country: 'JP', currency: 'USD', amounts: { [ids[0]]: 20 } }] } });
    assert.equal(missing.status, 400);
    const india = await api('PUT', `/api/admin/plans/${plan.id}/country-prices`, { token: t, body: { countries: [{ country: 'IN', currency: 'USD', amounts: Object.fromEntries(ids.map((id) => [id, 1])) }] } });
    assert.equal(india.status, 400);
    const countries = [...cur.body.countries.map(({ country, currency, isActive, amounts }) => ({ country, currency, isActive, amounts })), { country: 'JP', currency: 'USD', amounts: Object.fromEntries(ids.map((id, i) => [id, 25 + i * 20])) }];
    const ok = await api('PUT', `/api/admin/plans/${plan.id}/country-prices`, { token: t, body: { countries } });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.countries.some((c) => c.country === 'JP'));
    const jp = await (await fetch(`${base}/api/portal/site`, { headers: { Cookie: 'dg_country=JP' } })).json();
    assert.deepEqual(docgen(jp).prices.map((p) => p.price), [25, 45, 65]);
  });
});

// ------------------------------------------------------------------ MSIX packages (Windows Store and signed .msix)

const { makeZip, appxManifest } = await import('./msix-fixture.js');

describe('MSIX packages: Microsoft Store slot and signed .msix installers', () => {
  let t;
  const upload = (url, name, bytes) => {
    const form = new FormData();
    form.append('file', new Blob([bytes]), name);
    return fetch(`${base}/api/admin${url}`, { method: 'POST', headers: { Authorization: `Bearer ${t}` }, body: form });
  };
  let storeMsix;
  let testMsix;
  let signedMsix;
  before(async () => {
    t = (await api('POST', '/api/admin/auth/login', { body: { email: 'owner@test.local', password: 'owner-password-1' } })).body.token;
    const exe = { name: 'DocGen.exe', data: 'MZ fake program', deflate: false };
    storeMsix = makeZip([{ name: 'AppxManifest.xml', data: appxManifest('12345ReyvenTechnologies.DocGenDesktop', 'CN=1A2B3C4D-AAAA-BBBB-CCCC-123456789ABC') }, exe]);
    testMsix = makeZip([{ name: 'AppxManifest.xml', data: appxManifest('ReyvenTechnologies.DocGenDesktop.Test', 'CN=00000000-0000-0000-0000-000000000000') }, exe]);
    signedMsix = makeZip([{ name: 'AppxManifest.xml', data: appxManifest('ReyvenTechnologies.DocGen', 'CN=Reyven Technologies, O=Reyven Technologies, C=IN'), deflate: false }, exe, { name: 'AppxSignature.p7x', data: 'PKCX signature' }]);
  });

  test('reads identity, version, signature and the TEST identity from the package itself', async () => {
    const { readMsixInfo } = await import('../src/services/msix.js');
    const file = (buf) => {
      const p = path.join(dataDir, `probe-${crypto.randomUUID()}.msix`);
      fs.writeFileSync(p, buf);
      return p;
    };
    const store = readMsixInfo(file(storeMsix));
    assert.deepEqual(
      [store.identityName, store.publisher, store.version, store.architecture, store.displayName, store.publisherDisplayName, store.signed, store.test, store.bundle],
      ['12345ReyvenTechnologies.DocGenDesktop', 'CN=1A2B3C4D-AAAA-BBBB-CCCC-123456789ABC', '3.9.0.0', 'x64', 'DocGen Desktop', 'Reyven Technologies', false, false, false],
    );
    assert.equal(readMsixInfo(file(testMsix)).test, true);
    const signed = readMsixInfo(file(signedMsix));
    assert.equal(signed.signed, true);
    assert.equal(signed.publisher, 'CN=Reyven Technologies, O=Reyven Technologies, C=IN', 'stored (not deflated) manifest too');
    const bundle = readMsixInfo(file(makeZip([{ name: 'AppxMetadata/AppxBundleManifest.xml', data: appxManifest('Reyven.Bundle', 'CN=X', '3.9.1.0') }])));
    assert.deepEqual([bundle.identityName, bundle.version, bundle.bundle], ['Reyven.Bundle', '3.9.1.0', true]);
    assert.ok(readMsixInfo(file(Buffer.from('MZ not a zip at all'))).error);
    assert.ok(readMsixInfo(file(makeZip([{ name: 'readme.txt', data: 'hello' }]))).error);
  });

  test('Microsoft Store slot: upload, identity shown, admin-only download, never public', async () => {
    assert.equal((await upload('/downloads/microsoft-store', 'DocGen.exe', 'MZ')).status, 400, 'only .msix / .msixbundle');
    assert.equal((await upload('/downloads/microsoft-store', 'DocGen.msix', 'not a package')).status, 400, 'must be a real MSIX');
    const up = await upload('/downloads/microsoft-store', 'DocGen_3.9.0_x64.msix', storeMsix);
    assert.equal(up.status, 201);
    const pkg = (await up.json()).storePackage;
    assert.deepEqual([pkg.fileName, pkg.msix.identityName, pkg.msix.version, pkg.msix.signed, pkg.msix.test], ['DocGen_3.9.0_x64.msix', '12345ReyvenTechnologies.DocGenDesktop', '3.9.0.0', false, false]);
    assert.equal((await api('GET', '/api/admin/downloads', { token: t })).body.storePackage.msix.identityName, '12345ReyvenTechnologies.DocGenDesktop');

    assert.equal((await fetch(`${base}/api/admin/downloads/microsoft-store/file`)).status, 401, 'not without signing in');
    const got = await fetch(`${base}/api/admin/downloads/microsoft-store/file`, { headers: { Authorization: `Bearer ${t}` } });
    assert.equal(got.status, 200);
    assert.match(got.headers.get('content-disposition'), /DocGen_3\.9\.0_x64\.msix/);
    assert.ok(Buffer.from(await got.arrayBuffer()).equals(storeMsix));
    // Not a platform: no customer or public route serves it.
    assert.equal((await fetch(`${base}/api/free-download/microsoft-store`)).status, 404);
    assert.ok(!(await api('GET', '/api/free-download')).body.files.some((f) => /\.msix$/.test(f.fileName || '')));

    // The TEST package (no Partner Center identity) is accepted but flagged.
    const test = await (await upload('/downloads/microsoft-store', 'DocGen_3.9.0_x64-TEST.msix', testMsix)).json();
    assert.equal(test.storePackage.msix.test, true);
    assert.equal(fs.readdirSync(path.join(dataDir, 'downloads', 'microsoft-store')).length, 1, 'a new upload replaces the old one');

    const del = await fetch(`${base}/api/admin/downloads/microsoft-store`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } });
    assert.equal(del.status, 204);
    assert.equal((await api('GET', '/api/admin/downloads', { token: t })).body.storePackage, null);
    assert.equal((await fetch(`${base}/api/admin/downloads/microsoft-store/file`, { headers: { Authorization: `Bearer ${t}` } })).status, 404);
  });

  test('Windows installer and free trial take a signed .msix; an unsigned one is refused (Windows would not install it)', async () => {
    const unsigned = await upload('/downloads/windows', 'DocGen.msix', storeMsix);
    assert.equal(unsigned.status, 400);
    assert.equal((await unsigned.json()).error.code, 'MSIX_UNSIGNED');
    assert.equal((await upload('/downloads/free-trial/windows', 'DocGen-trial.msix', 'junk')).status, 400);

    const up = await upload('/downloads/windows', 'DocGen_3.9.0_x64.msix', signedMsix);
    assert.equal(up.status, 201);
    assert.equal((await up.json()).installer.msix.signed, true);
    const trial = await upload('/downloads/free-trial/windows', 'DocGen_Trial.msix', signedMsix);
    assert.equal(trial.status, 201);
    const { url } = (await api('POST', '/api/free-download/lead', { body: { name: 'Meera Shah', email: 'meera@example.com', phone: '9123456780', platform: 'windows' } })).body;
    const res = await fetch(`${base}${url}`);
    assert.match(res.headers.get('content-disposition'), /DocGen_Trial\.msix/);
    const admin = (await api('GET', '/api/admin/downloads', { token: t })).body;
    assert.ok(admin.platforms.find((p) => p.id === 'windows').extensions.includes('.msix'));
    assert.equal(admin.installers.find((i) => i.platform === 'windows').msix.identityName, 'ReyvenTechnologies.DocGen');
  });
});
