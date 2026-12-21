/**
 * Buying or renewing from inside an app, without typing a key or a password (migration 010).
 *
 *   app ── POST /api/app/purchase-link ──► hand-off (random id, this device) ──► https://…/pay/<id>
 *   browser /pay/<id> ── POST /api/portal/handoff/<id>/open ──► signed in when the app knew the customer,
 *                                                                 then Services (renewal) or /buy
 *   checkout carries the id ──► payments.handoff_id
 *   app ── POST /api/app/purchase-status (id + its device id) ──► once that payment is paid: the license is
 *                                                                  activated on the device, token returned
 *
 * Who can do what with an id:
 *  - Paying with it: anyone (it only says which device the purchase is for; the page shows that device's name).
 *  - Signing in with it: only the first time it is opened, within OPEN_MS, and only when the app proved the customer
 *    with its device-bound license or trial token. The session is the ordinary client session.
 *  - Getting the license onto a device: only the device that asked for the id (its device id is needed too).
 */

import crypto from 'node:crypto';
import { nowIso } from '../db.js';
import { ApiError } from '../lib/http.js';
import { verifyLicenseToken } from '../lib/security.js';

/** Opening the payment page (and the sign-in it gives) works this long after the app asked. */
export const OPEN_MS = 2 * 3600000;
/** The app may pick up the license this long after asking (it is checked again at the next start). */
export const CLAIM_MS = 7 * 86400000;

const age = (h) => Date.now() - Date.parse(h.created_at);

/**
 * A new hand-off for a device. `token`: the license or trial token the app holds (optional); a token that is not
 * valid for this device is ignored, so the purchase is simply not linked to an account.
 */
export async function createHandoff(knex, { device, source, token, contact = {} }) {
  let clientId = null;
  let licenseId = null;
  const payload = token ? verifyLicenseToken(token) : null;
  if (payload && payload.did === device.deviceId) {
    if (payload.typ === 'trial') clientId = Number(payload.cid) || null;
    else if (payload.lid) {
      const license = await knex('licenses').where({ id: payload.lid }).first('id', 'client_id');
      if (license) [licenseId, clientId] = [license.id, license.client_id ?? null];
    }
  }
  const id = crypto.randomBytes(16).toString('hex');
  const row = {
    id,
    source,
    device_id: device.deviceId,
    device_kind: device.deviceKind === 'mobile' ? 'mobile' : 'desktop',
    device_name: (device.deviceName || '').slice(0, 120),
    platform: (device.platform || '').slice(0, 20),
    app_version: (device.appVersion || '').slice(0, 20),
    contact_name: String(contact.name || '').slice(0, 120),
    contact_phone: String(contact.phone || '').slice(0, 30),
    client_id: clientId,
    license_id: licenseId,
    created_at: nowIso(),
  };
  await knex('purchase_handoffs').insert(row);
  return row;
}

const ID = /^[a-f0-9]{32}$/;

/** A hand-off that can still be paid (null when unknown or too old). */
export async function payableHandoff(knex, id) {
  if (!ID.test(String(id || ''))) return null;
  const h = await knex('purchase_handoffs').where({ id }).first();
  return h && age(h) < OPEN_MS ? h : null;
}

/** The hand-off of a device, while the app may still pick up its license. */
export async function claimableHandoff(knex, id, deviceId) {
  const h = ID.test(String(id || '')) ? await knex('purchase_handoffs').where({ id, device_id: deviceId }).first() : null;
  if (!h || age(h) >= CLAIM_MS) throw new ApiError(404, 'HANDOFF_EXPIRED', 'This payment link has expired. Please start again from DocGen.');
  return h;
}

/** Shown on the website: which device the purchase is for. */
export const publicHandoff = (h) => ({
  source: h.source,
  deviceName: h.device_name,
  platform: h.platform,
  renewal: !!h.license_id,
  // Android: the free account's name and mobile number, for the checkout form.
  name: h.contact_name || '',
  phone: h.contact_phone || '',
});

/** The paid payment of a hand-off (the latest, if a customer paid twice), or null. */
export const paidPaymentFor = (knex, id) => knex('payments').where({ handoff_id: id, status: 'paid' }).whereNotNull('license_id').orderBy('id', 'desc').first();
