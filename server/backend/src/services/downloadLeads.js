/**
 * Free download sign-ups (/free-download): a visitor gives name, email and mobile number, the sign-up is kept
 * (Admin → Downloads → Free download sign-ups) and a personal download link is returned. The trial installer is
 * served only with such a link (GET /api/free-download/:platform?t=…), valid for a few hours.
 */

import { z } from 'zod';
import { nowIso } from '../db.js';
import { signPurposeToken, verifyPurposeToken } from '../lib/security.js';

const TOKEN_KIND = 'free-download';
const TOKEN_LIFETIME = '6h';

/** 7 to 15 digits, with an optional leading + and spaces, dashes, dots or brackets between them. */
export const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine((v) => /^\+?[\d\s\-().]+$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15, 'please enter a valid mobile number');

export const leadSchema = z.object({
  name: z.string().trim().min(2, 'please enter your name').max(120),
  email: z.string().trim().toLowerCase().email('please enter a valid email').max(190),
  phone: phoneSchema,
  platform: z.string().trim().max(20),
  partner: z.string().trim().max(40).optional().default('').catch(''),
  // Hidden field that people never fill in; spam robots do.
  website: z.string().max(500).optional().default(''),
});

/** Keep the sign-up: one row per email, a repeat download updates the details and the count. */
export async function recordLead(knex, { name, email, phone, platform, partner = '', ip = '' }) {
  const ts = nowIso();
  const existing = await knex('download_leads').where({ email }).first();
  if (existing) {
    await knex('download_leads')
      .where({ id: existing.id })
      .update({ name, phone, platform, partner_code: partner || existing.partner_code, ip, downloads: existing.downloads + 1, last_download_at: ts });
    return knex('download_leads').where({ id: existing.id }).first();
  }
  await knex('download_leads').insert({ name, email, phone, platform, partner_code: partner, ip, downloads: 1, created_at: ts, last_download_at: ts });
  return knex('download_leads').where({ email }).first();
}

export const downloadToken = (lead, platform) => signPurposeToken(TOKEN_KIND, { lead: lead.id, platform }, TOKEN_LIFETIME);

/** Is `token` a download link for `platform`? */
export function validDownloadToken(token, platform) {
  const payload = verifyPurposeToken(token, TOKEN_KIND);
  return !!payload && payload.platform === platform;
}

export const publicLead = (l) => ({
  id: l.id,
  name: l.name,
  email: l.email,
  phone: l.phone,
  platform: l.platform,
  partnerCode: l.partner_code || null,
  downloads: l.downloads,
  createdAt: l.created_at,
  lastDownloadAt: l.last_download_at,
  inFirebase: !!l.firebase_synced_at && l.firebase_synced_at >= l.last_download_at,
});

const csvCell = (v) => {
  const s = String(v ?? '');
  // Cells that start like a formula are prefixed so spreadsheets never run them.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function leadsCsv(rows) {
  const head = ['Name', 'Email', 'Mobile', 'Platform', 'Partner code', 'Downloads', 'First download', 'Last download'];
  const lines = rows.map((l) => [l.name, l.email, l.phone, l.platform, l.partner_code, l.downloads, l.created_at, l.last_download_at].map(csvCell).join(','));
  return `\uFEFF${[head.join(','), ...lines].join('\r\n')}\r\n`;
}
