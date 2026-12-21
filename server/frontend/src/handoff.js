/**
 * The app's payment link (/pay/<id>, backend services/handoffs.js): remembered for this browser tab (Session
 * Storage, 2 hours — the link's own limit) so checkout and Services send it with the payment, whatever page the
 * buyer passes through (sign-in included). The app then activates the license by itself.
 */

const KEY = 'docgen.handoff';
const MAX_MS = 2 * 3600000;

/** @param {{id: string, source: string, deviceName: string, platform: string, renewal: boolean}} h */
export function saveHandoff(h) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...h, at: Date.now() }));
  } catch {
    /* storage unavailable: the purchase still works, the app shows "Check again" */
  }
}

/** The current hand-off, or null. */
export function getHandoff() {
  try {
    const h = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (h?.id && Date.now() - h.at < MAX_MS) return h;
  } catch {
    /* ignore */
  }
  return null;
}

export function clearHandoff() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** "DocGen on Front Desk PC", "DocGen in this browser", "DocGen on your phone" … for the notes on the page. */
export const deviceText = (h) =>
  h.source === 'web' ? 'DocGen in this browser' : h.source === 'android' ? 'DocGen on your phone' : `DocGen on ${h.deviceName || 'your computer'}`;

/**
 * "Back to DocGen" in the Android app: an intent link (Chrome and most Android browsers) that brings the app to the
 * front (android-app AndroidManifest: docgen://purchase); the app then picks the license up by itself.
 */
export const ANDROID_RETURN = 'intent://purchase#Intent;scheme=docgen;package=in.reynrel.docgen;end';
