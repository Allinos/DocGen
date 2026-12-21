/**
 * Renewal reminders by email: 30, 7 and 1 day(s) before a license ends, and 3 and 14 days after. Each stage is sent
 * once per expiry date (license_reminders), so a renewal — which moves the date — starts the series again. A license
 * first seen late gets only the latest stage that applies (never three emails at once). Nothing is sent for lifetime,
 * suspended or revoked licenses, suspended accounts, or when the customer already has another license that runs
 * longer. Started hourly by index.js (RENEWAL_REMINDERS=off switches it off); needs email (SMTP).
 *
 * The button is a renewal link (/renew?token=…, 21 days): it shows that license and its prices and takes the payment
 * without signing in — a forwarded email lets someone pay for your renewal, nothing more.
 */

import { config } from '../config.js';
import { nowIso } from '../db.js';
import { signPurposeToken } from '../lib/security.js';
import { audit } from './common.js';
import { mailEnabled, sendRenewalReminder } from './mail.js';

const DAY = 86400000;
/** No more reminders this long after the end. */
const LAST_DAYS_AFTER = 30;

/**
 * The stage a license is in now (d30, d7, d1 before the end; a3, a14 after it), or null. The day it ends and the two
 * days after send nothing: the apps show it themselves, and the email follows on day 3.
 */
export function reminderStage(expiresAt, now = Date.now()) {
  const left = (Date.parse(expiresAt) - now) / DAY;
  if (left > 30 || left < -LAST_DAYS_AFTER) return null;
  if (left <= -14) return 'a14';
  if (left <= -3) return 'a3';
  if (left <= 0) return null;
  if (left <= 1) return 'd1';
  if (left <= 7) return 'd7';
  return 'd30';
}

/** Link in the email: renews this license, no sign-in (POST /api/portal/renew-link/…). */
export const renewLink = (license) =>
  `${config.portalUrl}/renew?token=${encodeURIComponent(signPurposeToken('renew', { sub: String(license.client_id), lid: license.id }, '21d'))}`;

/** Send the reminders that are due. Returns how many were sent. */
export async function sendRenewalReminders(knex, now = Date.now()) {
  if (!mailEnabled()) return 0;
  const from = new Date(now - LAST_DAYS_AFTER * DAY).toISOString();
  const to = new Date(now + 30 * DAY).toISOString();
  const rows = await knex('licenses')
    .join('clients', 'clients.id', 'licenses.client_id')
    .where('licenses.status', 'active')
    .where('clients.status', 'active')
    .whereNotNull('licenses.expires_at')
    .where('licenses.expires_at', '>=', from)
    .where('licenses.expires_at', '<=', to)
    .select('licenses.*', 'clients.name as client_name', 'clients.email as client_email');
  let sent = 0;
  for (const license of rows) {
    const stage = reminderStage(license.expires_at, now);
    if (!stage || !license.client_email) continue;
    // Already covered by another license of theirs that runs longer (e.g. bought new instead of renewing).
    const longer = await knex('licenses')
      .where({ client_id: license.client_id, status: 'active' })
      .whereNot({ id: license.id })
      .where((q) => q.whereNull('expires_at').orWhere('expires_at', '>', license.expires_at))
      .first('id');
    if (longer) continue;
    // Claim the stage first (unique per license, stage and end date), so two server processes never both send it.
    try {
      await knex('license_reminders').insert({ license_id: license.id, stage, expires_at: license.expires_at, sent_at: nowIso() });
    } catch {
      continue;
    }
    try {
      await sendRenewalReminder({ name: license.client_name, email: license.client_email }, license, stage, renewLink(license), now);
      sent += 1;
      await audit(knex, { actorType: 'system', action: 'license.reminder', entity: 'license', entityId: license.id, details: { stage } });
    } catch (e) {
      // Not sent: free the stage so the next run tries again.
      await knex('license_reminders').where({ license_id: license.id, stage, expires_at: license.expires_at }).del();
      console.error('Renewal reminder failed:', e.message);
    }
  }
  return sent;
}

/** Hourly, starting a minute after the server starts. */
export function startRenewalReminders(knex) {
  if (!config.renewalReminders || !mailEnabled()) return null;
  const run = () => sendRenewalReminders(knex).catch((e) => console.error('Renewal reminders:', e.message));
  setTimeout(run, 60_000).unref();
  return setInterval(run, 3600_000).unref();
}
