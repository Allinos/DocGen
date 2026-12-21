/**
 * Endpoints used by the DocGen desktop application and DocGen Mobile (deviceKind: 'mobile').
 * Computers and phones/tablets count against separate limits of a license (enforced here).
 *
 * The desktop app never sends business data. It sends only what is needed for
 * licensing (email/password or activation code, an anonymous device id,
 * device name, platform, app version) and anonymous ad counters.
 */

import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { nowIso, parseJson } from '../db.js';
import { ApiError, clientIp, parse } from '../lib/http.js';
import { limits } from '../lib/auth.js';
import { CODE_PATTERN, burnPasswordCheck, loadLicenseKeys, normaliseCode, signLicenseToken, verifyLicenseToken, verifyPassword } from '../lib/security.js';
import { audit, bumpStat, getAppConfig } from '../services/common.js';
import { activateOnDevice, daysLeft, effectiveStatus, getLicenseWithPlan, licenseForClient, licenseToken } from '../services/licenses.js';
import { claimableHandoff, createHandoff, paidPaymentFor } from '../services/handoffs.js';
import { detectCountry, siteForCountry } from '../services/pricing.js';
import { cachedSitePayload } from './portal.js';

const device = {
  deviceId: z.string().trim().min(8).max(80).regex(/^[A-Za-z0-9_-]+$/, 'invalid device id'),
  deviceName: z.string().trim().max(120).optional().default(''),
  platform: z.string().trim().max(20).optional().default(''),
  appVersion: z.string().trim().max(20).optional().default(''),
  /** 'mobile' for DocGen Mobile; the desktop app does not send it. */
  deviceKind: z.enum(['desktop', 'mobile']).optional().default('desktop'),
};

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email().max(190), password: z.string().min(1).max(200), ...device });
const activateSchema = z.object({ code: z.string().trim().max(20), ...device });
const tokenSchema = z.object({ token: z.string().max(4000), deviceId: device.deviceId, deviceKind: device.deviceKind });

/** Ads published to the app: active, inside their date window, newest first. */
async function publishedAds(knex) {
  const now = nowIso();
  const rows = await knex('ads')
    .where({ is_active: true })
    .andWhere((q) => q.whereNull('start_at').orWhere('start_at', '<=', now))
    .andWhere((q) => q.whereNull('end_at').orWhere('end_at', '>=', now))
    .orderBy([{ column: 'priority', order: 'desc' }, { column: 'id', order: 'desc' }])
    .limit(20);
  return rows.map((a) => ({
    id: a.id,
    version: a.version,
    title: a.title,
    description: a.description,
    imageUrl: a.image_url,
    html: a.html,
    linkUrl: a.link_url,
    ctaText: a.cta_text,
    frequencyDays: a.frequency_days,
    maxPerMonth: a.max_per_month,
    priority: a.priority,
    startAt: a.start_at,
    endAt: a.end_at,
    target: parseJson(a.target, {}),
  }));
}

export function appRoutes(knex) {
  const r = Router();

  r.get('/public-key', (_req, res) => res.json({ algorithm: 'Ed25519', publicKey: loadLicenseKeys().publicKeyB64 }));

  /** Remote configuration: check interval, ads, help videos, latest version. */
  r.get('/config', limits.app, async (_req, res) => {
    const { config, updatedAt, version } = await getAppConfig(knex);
    await bumpStat(knex, 'config_check');
    const intervalDays = Math.max(1, Math.min(365, Number(config.configIntervalDays) || 30));
    res.set('Cache-Control', 'no-store');
    res.json({
      version,
      updatedAt,
      serverTime: nowIso(),
      configIntervalDays: intervalDays,
      nextCheckAt: new Date(Date.now() + intervalDays * 86400000).toISOString(),
      adPolicy: config.adPolicy,
      defaultAdEnabled: config.defaultAdEnabled !== false,
      ads: await publishedAds(knex),
      help: config.help,
      app: config.app,
    });
  });

  /** Anonymous ad counters: { event, adId }. */
  r.post('/events', limits.app, async (req, res) => {
    const body = parse(
      z.object({ event: z.enum(['AD_SHOWN', 'AD_CLICKED', 'AD_CLOSED']), adId: z.coerce.number().int().min(0).max(1e9).optional().default(0) }),
      req.body,
    );
    await bumpStat(knex, `ad:${body.adId}:${body.event}`);
    res.status(204).end();
  });

  /** Sign in from the desktop app with the portal account and activate this computer. */
  r.post('/login', limits.auth, async (req, res) => {
    const body = parse(loginSchema, req.body);
    const client = await knex('clients').where({ email: body.email }).first();
    const ok = client ? await verifyPassword(body.password, client.password_hash) : await burnPasswordCheck(body.password);
    if (client && !client.password_hash) throw noPassword();
    if (!client || !ok) throw new ApiError(401, 'INVALID_LOGIN', 'Incorrect email or password.');
    if (client.status !== 'active') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact support.');

    const result = await knex.transaction(async (trx) => {
      const candidates = await licenseForClient(trx, client.id, body.deviceId);
      if (!candidates) throw await noUsableLicense(trx, client.id);
      let lastError;
      for (const candidate of candidates) {
        try {
          return await activateOnDevice(trx, candidate, body);
        } catch (e) {
          lastError = e;
          if (e.code !== 'DEVICE_LIMIT') throw e;
        }
      }
      throw lastError;
    });
    await logActivation(knex, client, result, body, req, 'app.login');
    res.json(licenseResponse(result, client, body.deviceId, body.deviceKind));
  });

  /** Activate this computer with an activation code (AB12-CD34-EF56). */
  r.post('/activate', limits.auth, async (req, res) => {
    const body = parse(activateSchema, req.body);
    const code = normaliseCode(body.code);
    if (!CODE_PATTERN.test(code)) throw new ApiError(400, 'INVALID_CODE_FORMAT', 'Activation codes look like AB12-CD34-EF56.');
    const license = await knex('licenses').where({ code }).first();
    if (!license) throw new ApiError(404, 'INVALID_CODE', 'This activation code is not valid. Please check it and try again.');
    const owner = license.client_id ? await knex('clients').where({ id: license.client_id }).first() : null;
    if (owner && owner.status !== 'active') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Please contact support.');
    const result = await knex.transaction((trx) => activateOnDevice(trx, license, body));
    const client = owner;
    await logActivation(knex, client, result, body, req, 'app.activate');
    res.json(licenseResponse(result, client, body.deviceId, body.deviceKind));
  });

  /** Refresh a stored license (picks up renewals, extensions, suspensions). */
  r.post('/license/refresh', limits.app, async (req, res) => {
    const body = parse(tokenSchema, req.body);
    const payload = verifyLicenseToken(body.token);
    if (!payload || payload.typ === 'trial' || payload.did !== body.deviceId) throw new ApiError(401, 'INVALID_TOKEN', 'This license could not be verified. Please sign in again.');
    const license = await getLicenseWithPlan(knex, payload.lid);
    if (!license) throw new ApiError(404, 'LICENSE_NOT_FOUND', 'This license no longer exists. Please contact support.');
    const deviceRow = await knex('devices').where({ license_id: license.id, device_id: body.deviceId }).first();
    if (!deviceRow || deviceRow.released_at) {
      throw new ApiError(403, 'DEVICE_RELEASED', 'This computer was removed from the license. Please sign in or activate again.');
    }
    await knex('devices').where({ id: deviceRow.id }).update({ last_seen_at: nowIso() });
    const client = license.client_id ? await knex('clients').where({ id: license.client_id }).first() : null;
    // The customer renewed by buying a new license instead of extending this one: move this device to it, so
    // "I have renewed — check again" works without signing in again or typing the new key.
    if (client && client.status === 'active' && effectiveStatus(license) === 'expired') {
      const renewed = await moveToRenewedLicense(knex, client, license, deviceRow);
      if (renewed) {
        await logActivation(knex, client, renewed, { deviceId: body.deviceId, deviceName: deviceRow.device_name, platform: deviceRow.platform, appVersion: deviceRow.app_version }, req, 'app.renewed_license');
        return res.json(licenseResponse(renewed, client, body.deviceId, deviceRow.kind));
      }
    }
    res.json(licenseResponse(license, client, body.deviceId, deviceRow.kind));
  });

  /** Sign out / release this computer so the license can be used elsewhere. */
  r.post('/license/release', limits.app, async (req, res) => {
    const body = parse(tokenSchema, req.body);
    const payload = verifyLicenseToken(body.token);
    if (!payload || payload.did !== body.deviceId) throw new ApiError(401, 'INVALID_TOKEN', 'This license could not be verified.');
    await knex('devices').where({ license_id: payload.lid, device_id: body.deviceId }).update({ released_at: nowIso() });
    await audit(knex, { actorType: 'app', action: 'app.release', entity: 'license', entityId: payload.lid, details: { deviceId: body.deviceId }, ip: clientIp(req) });
    res.status(204).end();
  });

  // ------------------------------------------------------------------ buying from inside the app
  // services/handoffs.js: the app gets a payment link for this device, the website takes the payment, and the app
  // picks the license up by itself — no key to type, no password.

  /**
   * What DocGen costs for the app's Buy / Renew buttons: the product's prices in the country's currency (the
   * company's country in the app, else the same detection as the website), and the option to show first.
   */
  r.get('/offer', limits.app, async (req, res) => {
    // ?app=android: nothing to sell when Buy is switched off for the Android app (config.androidWebPurchase).
    if (req.query.app === 'android' && !config.androidWebPurchase) return res.set('Cache-Control', 'no-cache').json({ product: null, purchase: false });
    const country = String(req.query.country || '').toUpperCase().slice(0, 2);
    const site = siteForCountry(await cachedSitePayload(knex), detectCountry(req, country));
    const product = site.products?.[0];
    if (!product) return res.json({ product: null, purchase: true });
    const prices = product.prices.map((p) => ({ id: p.id, durationDays: p.durationDays, period: p.period, label: p.label, price: p.price }));
    const pick = prices.find((p) => p.durationDays === 365) || prices[0];
    res.set('Cache-Control', 'no-cache').json({ product: { id: product.id, name: product.name, currency: product.currency, prices, recommendedPriceId: pick?.id ?? null }, purchase: true });
  });

  /** A payment link for this device (and the account the app knows, from its license or trial token). */
  r.post('/purchase-link', limits.app, async (req, res) => {
    const body = parse(
      z.object({
        ...device,
        token: z.string().max(4000).optional().default(''),
        source: z.enum(['desktop', 'web', 'android']).optional().default('desktop'),
        // Android: the free account (Firebase) — fills in the checkout.
        contact: z.object({ name: z.string().trim().max(120).optional().default(''), phone: z.string().trim().max(30).optional().default('') }).optional().default({}),
      }),
      req.body,
    );
    if (body.source === 'android' && !config.androidWebPurchase) throw new ApiError(403, 'PURCHASE_OFF', 'Buying is not available in the Android app. Enter your license key instead.');
    const h = await createHandoff(knex, { device: body, source: body.source, token: body.token, contact: body.contact });
    await audit(knex, { actorType: 'app', actorId: h.client_id, action: 'app.purchase_link', entity: 'handoff', details: { deviceId: body.deviceId, renewal: !!h.license_id, source: h.source }, ip: clientIp(req) });
    // utm_source=android: the website counts Android upgrades as before (they used to open /buy?utm_source=android).
    const url = `${config.portalUrl}/pay/${h.id}${h.source === 'android' ? '?utm_source=android' : ''}`;
    res.status(201).json({ handoff: h.id, url, renewal: !!h.license_id });
  });

  /**
   * Has the payment of this device's link been made? Then activate its license here and return the token, like a
   * sign-in. Asked by the app every few seconds while the payment page is open, and again at the next start.
   */
  r.post('/purchase-status', limits.app, async (req, res) => {
    const body = parse(z.object({ handoff: z.string().max(40), deviceId: device.deviceId }), req.body);
    const h = await claimableHandoff(knex, body.handoff, body.deviceId);
    const payment = await paidPaymentFor(knex, h.id);
    if (!payment) return res.json({ status: 'waiting' });
    const license = await getLicenseWithPlan(knex, payment.license_id);
    const client = license?.client_id ? await knex('clients').where({ id: license.client_id }).first() : null;
    if (!license || (client && client.status !== 'active')) throw new ApiError(403, 'LICENSE_SUSPENDED', 'This license is not active. Please contact support.');
    const target = { deviceId: h.device_id, deviceName: h.device_name, platform: h.platform, appVersion: h.app_version, deviceKind: h.device_kind };
    const result = await knex.transaction(async (trx) => {
      const activated = await activateOnDevice(trx, license, target);
      // Bought as a new license while the app was on another one: free that place.
      if (h.license_id && h.license_id !== activated.id) {
        await trx('devices').where({ license_id: h.license_id, device_id: h.device_id }).whereNull('released_at').update({ released_at: nowIso() });
      }
      if (!h.claimed_at) await trx('purchase_handoffs').where({ id: h.id }).update({ claimed_at: nowIso() });
      return activated;
    });
    if (!h.claimed_at) await logActivation(knex, client, result, target, req, 'app.purchase_activated');
    res.json({ status: 'active', ...licenseResponse(result, client, h.device_id, h.device_kind) });
  });

  // ------------------------------------------------------------------ web app trial
  // The DocGen web app (the browser app at /app/; not the Android app, which has its own free plan) can be tried
  // free with a customer account: WEB_TRIAL_DAYS days, then WEB_FREE_DOCS more documents in total. Both are kept on
  // the account, so a new browser or cleared site data does not start again, and deleting a document does not give
  // it back. The answer is a signed token (status 'trial', never 'active') the app checks offline.

  /** Start (or resume) the trial on this browser. */
  r.post('/trial/start', limits.auth, async (req, res) => {
    const body = parse(loginSchema, req.body);
    const client = await knex('clients').where({ email: body.email }).first();
    const ok = client ? await verifyPassword(body.password, client.password_hash) : await burnPasswordCheck(body.password);
    if (client && !client.password_hash) throw noPassword();
    if (!client || !ok) throw new ApiError(401, 'INVALID_LOGIN', 'Incorrect email or password.');
    if (client.status !== 'active') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact support.');
    if (!client.web_trial_started_at) {
      await knex('clients').where({ id: client.id }).whereNull('web_trial_started_at').update({ web_trial_started_at: nowIso() });
      await audit(knex, { actorType: 'client', actorId: client.id, action: 'app.trial_start', entity: 'client', entityId: client.id, details: { deviceId: body.deviceId }, ip: clientIp(req) });
    }
    res.json(trialResponse(await knex('clients').where({ id: client.id }).first(), body.deviceId));
  });

  /** The trial as it is now (documents used on other browsers, a suspended account). */
  r.post('/trial/refresh', limits.app, async (req, res) => {
    const { client, deviceId } = await trialClient(knex, req.body);
    res.json(trialResponse(client, deviceId));
  });

  /**
   * Before a new document is saved after the trial: uses one of the free documents (refused when none is left).
   * During the trial nothing is counted.
   */
  r.post('/trial/document', limits.app, async (req, res) => {
    const { client, deviceId } = await trialClient(knex, req.body);
    if (Date.now() >= trialEnds(client)) {
      const used = await knex('clients').where({ id: client.id }).where('web_free_docs_used', '<', WEB_FREE_DOCS).increment('web_free_docs_used', 1);
      if (!used) {
        throw new ApiError(
          403,
          'FREE_LIMIT',
          `Your ${WEB_TRIAL_DAYS}-day trial has ended and the ${WEB_FREE_DOCS} free documents are used. Buy DocGen on our website, then enter your license key.`,
        );
      }
    }
    res.json(trialResponse(await knex('clients').where({ id: client.id }).first(), deviceId));
  });

  return r;
}

export const WEB_TRIAL_DAYS = 15;
export const WEB_FREE_DOCS = 3;
const trialEnds = (client) => Date.parse(client.web_trial_started_at) + WEB_TRIAL_DAYS * 86400000;

async function trialClient(knex, input) {
  const body = parse(z.object({ token: z.string().max(4000), deviceId: device.deviceId }), input);
  const payload = verifyLicenseToken(body.token);
  if (!payload || payload.typ !== 'trial' || payload.did !== body.deviceId) {
    throw new ApiError(401, 'INVALID_TOKEN', 'This trial could not be verified. Please sign in again.');
  }
  const client = await knex('clients').where({ id: payload.cid }).first();
  if (!client || !client.web_trial_started_at) throw new ApiError(401, 'INVALID_TOKEN', 'This trial could not be verified. Please sign in again.');
  if (client.status !== 'active') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact support.');
  return { client, deviceId: body.deviceId };
}

/** Signed trial token for the web app plus a readable summary. `status: 'trial'` keeps it from ever passing as a license. */
function trialResponse(client, deviceId) {
  const trial = {
    startedAt: new Date(Date.parse(client.web_trial_started_at)).toISOString(),
    endsAt: new Date(trialEnds(client)).toISOString(),
    days: WEB_TRIAL_DAYS,
    freeDocsLimit: WEB_FREE_DOCS,
    freeDocsUsed: Math.min(WEB_FREE_DOCS, Number(client.web_free_docs_used) || 0),
  };
  const token = signLicenseToken({
    v: 1,
    typ: 'trial',
    status: 'trial',
    cid: client.id,
    email: client.email,
    name: client.name,
    business: client.business_name || '',
    did: deviceId,
    kind: 'web',
    ...trial,
    iat: new Date().toISOString(),
  });
  return { token, trial: { ...trial, account: { name: client.name, email: client.email } } };
}

/** Signed token for the app plus a readable summary (the apps trust only the signed token). */
function licenseResponse(license, client, deviceId, kind = 'desktop') {
  return {
    token: licenseToken(license, client, deviceId, kind),
    license: {
      key: license.code,
      product: license.plan_name || '',
      status: client && client.status !== 'active' ? 'suspended' : effectiveStatus(license),
      startedAt: license.activated_at,
      expiresAt: license.expires_at,
      daysLeft: daysLeft(license),
      lifetime: !license.expires_at && license.duration_days === 0,
      maxDevices: license.max_devices,
      maxMobileDevices: license.max_mobile_devices ?? 0,
      account: client ? { name: client.name, email: client.email, business: client.business_name } : null,
    },
    /** Dashboard → Share: the website (download) link the customer can pass on. Referral codes are for partners only. */
    share: { link: config.portalUrl, mobileLink: `${config.portalUrl}/mobile` },
  };
}

/**
 * Accounts made at checkout have no password until the customer creates one. Say so (the website does the same)
 * instead of "Incorrect email or password", and point to what works right away: the key from the purchase email.
 */
function noPassword() {
  return new ApiError(
    401,
    'NO_PASSWORD',
    `This account has no password yet. Enter the license key from your purchase email instead, or create a password at ${config.portalUrl}/forgot-password and sign in again.`,
  );
}

/**
 * An expired license whose owner has another usable license (bought as a new one rather than as an extension):
 * activate that one on the same device and free the old place. Null when there is none or its device limit is full.
 */
async function moveToRenewedLicense(knex, client, expired, deviceRow) {
  const device = { deviceId: deviceRow.device_id, deviceName: deviceRow.device_name, platform: deviceRow.platform, appVersion: deviceRow.app_version, deviceKind: deviceRow.kind };
  return knex.transaction(async (trx) => {
    const candidates = (await licenseForClient(trx, client.id, deviceRow.device_id)) || [];
    for (const candidate of candidates.filter((l) => l.id !== expired.id)) {
      try {
        const moved = await activateOnDevice(trx, candidate, device);
        await trx('devices').where({ id: deviceRow.id }).update({ released_at: nowIso() });
        return moved;
      } catch (e) {
        if (e.code !== 'DEVICE_LIMIT') throw e;
      }
    }
    return null;
  });
}

/** Why an account cannot activate DocGen: an expired or blocked license, or none bought yet. */
async function noUsableLicense(knex, clientId) {
  const rows = await knex('licenses').where({ client_id: clientId }).orderBy('expires_at', 'desc');
  const expired = rows.find((l) => effectiveStatus(l) === 'expired');
  if (expired) {
    const day = new Date(expired.expires_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    return new ApiError(403, 'LICENSE_EXPIRED', `Your DocGen license expired on ${day}. Renew it in your account on our website, then sign in again.`);
  }
  if (rows.some((l) => l.status === 'suspended' || l.status === 'revoked')) {
    return new ApiError(403, 'LICENSE_SUSPENDED', 'Your DocGen license is not active. Please contact support.');
  }
  return new ApiError(403, 'NO_LICENSE', 'This account has no DocGen license yet. Buy DocGen on our website, or enter your license code.');
}

async function logActivation(knex, client, license, body, req, action) {
  await audit(knex, {
    actorType: 'app',
    actorId: client?.id ?? null,
    action,
    entity: 'license',
    entityId: license.id,
    details: { deviceId: body.deviceId, deviceName: body.deviceName, platform: body.platform, appVersion: body.appVersion },
    ip: clientIp(req),
  });
}
