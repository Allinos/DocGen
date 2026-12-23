/**
 * Firebase (Firestore) for the free download sign-ups, through Google's REST API with a service account — the same
 * Firebase project as DocGen for Android (docgen-9f00b) or any other. Only the server writes; visitors' browsers never
 * talk to Firestore, so the Firestore rules can keep denying all client access to the collection.
 *
 * Each sign-up is one document, free_downloads/<email>: name, email, phone, platform, partnerCode, downloads,
 * firstDownloadAt, lastDownloadAt, source. The server's own database stays the first copy (Admin → Downloads);
 * a sign-up not yet copied (Firebase not set up yet, or unreachable for a while) is copied the next time.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import { config } from '../config.js';
import { nowIso } from '../db.js';

const SCOPE = 'https://www.googleapis.com/auth/datastore';
const state = { lastError: '', lastErrorAt: '', lastSyncedAt: '' };
let token = { value: '', expires: 0, for: '' };

/** The service account from FIREBASE_SERVICE_ACCOUNT (JSON or base64) or FIREBASE_SERVICE_ACCOUNT_FILE; null if not set. */
export function serviceAccount() {
  const { serviceAccount: raw, serviceAccountFile } = config.firebase;
  let text = raw.trim();
  if (!text && serviceAccountFile) {
    try {
      text = fs.readFileSync(serviceAccountFile, 'utf8');
    } catch {
      return null;
    }
  }
  if (!text) return null;
  if (!text.startsWith('{')) text = Buffer.from(text, 'base64').toString('utf8');
  try {
    const sa = JSON.parse(text);
    if (!sa.client_email || !sa.private_key || !sa.project_id) return null;
    return { ...sa, private_key: String(sa.private_key).replace(/\\n/g, '\n'), token_uri: sa.token_uri || 'https://oauth2.googleapis.com/token' };
  } catch {
    return null;
  }
}

export const firebaseConfigured = () => !!serviceAccount();

/** Is Firebase set up, and did the last copy work? For Admin → Downloads. */
export function firebaseStatus() {
  const sa = serviceAccount();
  return { configured: !!sa, projectId: sa?.project_id || null, collection: config.firebase.collection, ...state };
}

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (token.value && token.for === sa.client_email && token.expires - 60 > now) return token.value;
  const head = b64url({ alg: 'RS256', typ: 'JWT' });
  const claims = b64url({ iss: sa.client_email, scope: SCOPE, aud: sa.token_uri, iat: now, exp: now + 3600 });
  const signature = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${claims}`), sa.private_key).toString('base64url');
  const res = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${signature}` }),
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new Error(`Google sign-in for Firebase failed (${res.status} ${body.error || ''})`.trim());
  token = { value: body.access_token, expires: now + Number(body.expires_in || 3600), for: sa.client_email };
  return token.value;
}

const fields = (lead) => ({
  name: { stringValue: lead.name },
  email: { stringValue: lead.email },
  phone: { stringValue: lead.phone },
  platform: { stringValue: lead.platform },
  partnerCode: { stringValue: lead.partner_code || '' },
  downloads: { integerValue: String(lead.downloads) },
  firstDownloadAt: { timestampValue: lead.created_at },
  lastDownloadAt: { timestampValue: lead.last_download_at },
  source: { stringValue: 'website' },
});

/** Write one sign-up to Firestore (create or replace free_downloads/<email>). */
async function writeLead(sa, lead) {
  const name = `projects/${sa.project_id}/databases/(default)/documents/${config.firebase.collection}/${encodeURIComponent(lead.email)}`;
  const res = await fetch(`${config.firebase.firestoreBase}/${name}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${await accessToken(sa)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: fields(lead) }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) token = { value: '', expires: 0, for: '' };
    throw new Error(`Firestore refused the sign-up (${res.status} ${body.error?.status || ''})`.trim());
  }
}

let running = null;
/**
 * Copy the sign-ups that are new or changed since their last copy (up to 50 at a time). Never throws: a problem is
 * kept in firebaseStatus() and logged, and those sign-ups are copied next time. Calls while one runs share it.
 */
export function syncDownloadLeads(knex, logger = console) {
  if (running) return running;
  running = (async () => {
    const sa = serviceAccount();
    if (!sa) return { synced: 0, configured: false };
    const rows = await knex('download_leads')
      .where((q) => q.whereNull('firebase_synced_at').orWhereRaw('firebase_synced_at < last_download_at'))
      .orderBy('id')
      .limit(50);
    let synced = 0;
    for (const lead of rows) {
      try {
        await writeLead(sa, lead);
        const ts = nowIso();
        await knex('download_leads').where({ id: lead.id }).update({ firebase_synced_at: ts });
        state.lastSyncedAt = ts;
        state.lastError = '';
        synced += 1;
      } catch (e) {
        state.lastError = e.message;
        state.lastErrorAt = nowIso();
        logger.error?.(`[firebase] ${e.message}`);
        break; // Firebase is down or the key is wrong: try again with the next sign-up
      }
    }
    return { synced, configured: true };
  })().finally(() => {
    running = null;
  });
  return running;
}
