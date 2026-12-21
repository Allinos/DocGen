# DocGen — Founder review: subscriptions, payments, renewal and partner referrals

*Reviewed 21 Dec 2026 against branch `ccr-ba24d2ab-0zpq6x` (desktop 3.8.7, DocGen Mobile / web app, Android 3.8.7+6, server).
Findings marked **[confirmed]** were reproduced by running the server's own test harness; the rest come from reading the code.*

---

## 1. Verdict in one paragraph

The **back end is solid and commercially ready**. Payments are verified on the server, one payment gives exactly one
license, renewals add time to the current expiry, prices work per country, and partner commissions are tracked per payment.
The weak point is the **moment that makes money: when a trial or a license ends inside the app.** At that point the
apps show *"Log in"* and *"I have a license"*. They do not show *"Buy"* or a price. They send the customer to a website
that asks for a password most customers never created. After payment, the customer has to copy a 12-character key
back into the app. Renewing takes **9 to 12 steps** today. It should take **3**. Two of those paths are actually broken
(section 3). Almost everything needed to fix this already exists on the server.

---

## 2. What happens today, platform by platform

### 2.1 Desktop app (Windows / macOS / Linux)

| Situation | What the user sees | What they must do to continue |
|---|---|---|
| **Trial running (15 days)** | Thin "N Days" bar in the sidebar | Nothing. The bar can't be clicked, and there's no price or Buy button anywhere |
| **Trial over, free docs left (3)** | Popup "Your free trial has ended" with *Login Using Your Account* / *I Have a License* / *Continue with N free documents* | No Buy button. The only way to buy is **Login card → "No account? Create Account"** (a small link) → browser |
| **Trial over, no free docs** | Locked modal "Activation required" (can't be closed) | Same as above, plus email and phone for support. The modal covers the whole app, so past invoices can't be opened or reprinted |
| **New buyer after paying on the web** | Website success page shows the key | Go back to the app → *I Have a License* → **type the 12-character key** → Activate. *Login Using Your Account* **fails** (bug A) |
| **License ≤ 30 days left** | Amber "N Days" in the sidebar, tooltip "Renew it in your account" | Not clickable. Settings has only *Manage in client portal*, with no *Renew* button. **No reminder emails are sent** |
| **License expired** | Locked modal + *Renew online* + *I have renewed — check again* | *Renew online* opens `/account` → **web login** → no password yet → "Email me a link" → wait for email (needs SMTP) → set password → Services → pay → back to app → *check again*. **About 10–12 steps** |
| **Expired, renews via the website's Buy button** | — | Signs in → pays on `/buy` → gets a **second, new license**. The app's *check again* still says expired (bug B) |

What works well: the app checks the license at every start once ≤ 30 days remain, works offline, and *check again* does
pick up a renewal of the **same** license.

### 2.2 Web app (DocGen Mobile in the browser, `/app/`)

- The trial needs an **existing account with a password** (`/api/app/trial/start` uses email + password). "No account?
  Create a free account" goes to `/register`, which redirects to `/buy`, the **paid checkout**. So a visitor who wants the
  free trial is sent to a payment form (bug C).
- When the trial ends, the alert says *"enter a license key to continue"*. *Buy DocGen* → `/account/services` → **sign in
  again**, because the trial sign-in doesn't create a website session even though both are on the same domain → pay → go
  back to `/app/` → type the key or the email and password again.
- Expired license: *Extend license* → `/account/services` (sign in again) → pay → *Check again*. Better than desktop, but
  it still means a second login and a manual check.

### 2.3 Android app (Play Store, Flutter)

- Free plan: 20 documents / 20 payments / 20 parties, with ads. The account is **Firebase (mobile number + 6-digit PIN)**.
  That's a different identity from the DocGen server account (email + password).
- *Upgrade to Premium* opens `/buy?name=…&phone=…&utm_source=android` in the external browser (name and phone are prefilled,
  email is not) → pay → the key arrives by email → **switch back to the app** → *I have a license key* → type it.
- There's no deep link back into the app and no automatic check when the app resumes. The customer ends up with **two accounts
  and two login methods** (PIN in the app, email + password on the website).
- ⚠️ **Policy risk to verify before scaling:** a Play Store app that unlocks features through an external web checkout
  can conflict with Google Play's Payments policy. Some markets allow alternatives (e.g. user-choice billing in India),
  but the rules depend on the country and the programme you enrol in. Confirm in Play Console which programme
  DocGen is enrolled in before running large Android campaigns.

### 2.4 Website / client panel

Works well: one-page checkout, account created automatically, signed in after payment, *Create a password* card in the panel,
Services defaults to **extending** the existing license and shows the new expiry before payment.

Gaps:
- `/buy` for a signed-in customer always creates a **new** license (bug B).
- "Already a customer? **Sign in to renew**" leads to `/account`, not to the renewal screen.
- The **success page** says "Download and install, then enter the code". It never tells a customer who is
  *already using* the app that the app will update itself, because it doesn't.

---

## 3. Bugs found (fix first)

> **Status (21 Dec 2026):** A, B and C are fixed on this branch, with tests. B is fixed twice: the license check moves the
> device to the customer's new license, and a signed-in `/buy` offers "Renew my license" first. E is documented as a
> go-live step in `server/README.md` and has to be done on the hosting side. D (reminder emails) is fixed with P1.
>
> **P1 done (21 Dec 2026):** the purchase hand-off (section 4.1) works on the desktop app and the browser app: Buy /
> Renew with the price on the lock screens, Settings → License and the day counter; the payment page opens for that
> device, signed in by the app's license or trial; after paying the app unlocks by itself, and shows "Waiting for your
> payment" until a bank transfer is confirmed. Renewal reminder emails (30 / 7 / 1 day before, 3 / 14 days after) link
> to a one-click `/renew` page that pays without signing in.
>
> **Android done (21 Dec 2026, part of P2):** Upgrade / Renew Premium with the price opens the phone's own payment page
> (free account's name and mobile filled in, renewal signed in by the phone's license); "Back to DocGen" (or switching
> back) switches Premium on by itself and marks the Firebase account as paid — no key, no password. The server switch
> `ANDROID_WEB_PURCHASE=off` hides buying in the Android app without an app update. **Still open:** confirm the Play
> payments programme (section 2.3); partner referrals for Play installs (Install Referrer, `/r/CODE?to=android`); and a new
> Android release (raise the version in `pubspec.yaml`, `config.dart` and the web app) to ship it.

| # | Bug | Evidence | Impact |
|---|---|---|---|
| **A** | **Buyers can't sign in to the apps with "Login Using Your Account."** Checkout creates the account **without a password**. `/api/app/login` then answers *"Incorrect email or password."* The website returns a clear `NO_PASSWORD` message, but the app API doesn't. | **[confirmed]** `401 INVALID_LOGIN`. The existing test `business-flow.test.js:487` even asserts it | Every new customer who tries the obvious *Login* button thinks DocGen is broken. Leads to support tickets and refund requests |
| **B** | **A customer renewing through `/buy` gets a second license, and the app stays locked.** `ACCOUNT_EXISTS → Sign in` returns to `/login?next=/buy`. `/buy` posts `/checkout` without `renewLicenseId`, so the server creates a new license. The desktop's stored token still points to the old, expired one. | **[confirmed]** license #1 expired, payment created license #2 with a new key, `license/refresh` still returned `expired` | A paying customer stays locked out, holds two keys, and has to contact support. Renewal revenue turns into refund risk |
| **C** | **The web app's "Create a free account" sends people to the paid checkout.** `/register` redirects to `/buy`. | `App.jsx:381`, `Activation.jsx:113` | The web trial can't be started by someone without an account. The free funnel is cut off |
| **D** | **No renewal reminders at all.** `mail.js` sends receipts, password resets and support replies only. | Code search | Renewal depends on the customer noticing a small sidebar bar. Most churn in one-time-payment SaaS happens here |
| **E** | **Old installs depend on the old domain.** Version 3.8.7 (16 Dec) moved from `docgen.reynrel.in` to `docgen.reyven.in`. Desktop and Android builds from before that call the old host for login, refresh and renewal. | commit `72509ab` | If `docgen.reynrel.in` stops serving the API (a redirect isn't enough for `POST`), those customers can't renew or activate. Keep it proxying to the same server until old versions are gone |

> Note on the domain: the brief mentions **reynrel.in**. The code now uses **reyven.in** everywhere (company site
> `https://reyven.in`, product `https://docgen.reyven.in`), and the Android package id stays `in.reynrel.docgen`. Please
> confirm which domain is live. Bug E applies either way. The reyven.in site isn't in this repository and couldn't be
> opened from this environment, so section 5 is based on DocGen's side of the integration only.

---

## 4. The target experience (what "seamless" should mean)

One rule for all three platforms: **the app that is locked is the app that gets unlocked, without a password and
without typing a key.**

```
Trial / license ends
   │
   ▼
[ Continue with DocGen — ₹1,250 / year ]   ← primary, price shown in the user's currency
[ I already paid — sign in ]                ← secondary (email code, no password)
[ I have a license key ]                    ← small link
   │ tap
   ▼
Browser opens straight on the payment screen (plan preselected; if the user is known: name/email filled,
signed in automatically, renewal of *their* license preselected)
   │ pay (UPI / card)
   ▼
"Payment received — you can go back to DocGen."   ← the app has already unlocked itself
```

### 4.1 One mechanism for every platform: the **purchase hand-off**

1. **App → server:** `POST /api/app/purchase-link` with `deviceId`, `deviceKind`, the current license or trial token
   (if any), and the stored partner code (if any). The server stores a **hand-off** (random 128-bit id, valid 30 minutes)
   and returns `https://docgen.reyven.in/pay/<id>`.
2. **Browser `/pay/<id>`:**
   - *Known license (renewal):* the device-bound token proves who the customer is. The server opens a **limited
     session** (checkout and view license only, single use) and shows Services with **that license preselected**.
     No login, no password, no email round-trip.
   - *Trial / unknown user:* opens `/buy` with the plan preselected and a "for this computer / this phone" note.
3. **Payment confirmed** (callback or webhook, as today): the payment row carries the hand-off id. The server records
   which license was paid for.
4. **App polls** `POST /api/app/purchase-status {handoff, deviceId}` every 5 seconds while the hand-off is open (and on
   window focus / app resume). When the payment is in, the server **activates that license on this device** (same
   device-limit rules) and returns the signed token. The app unlocks and shows *"Thank you — DocGen is active until
   12 Jan 2028."*

Platform details:
- **Desktop:** `openExternal(url)` + polling. Show a small "Waiting for payment… [Cancel]" state.
- **Web app (`/app/`):** same origin, so it can also open the checkout in the same tab and come back to `/app/?paid=<id>`.
- **Android:** add an **App Link** (`https://docgen.reyven.in/app/return`) so *"Back to DocGen"* on the success page
  reopens the app. Check on resume too. Pass the Firebase uid in the hand-off so the purchase is **linked to the
  Firebase account**. `account.dart` already syncs a `plan` field, so the server can mark it paid and a reinstall
  restores Premium with mobile + PIN only.

### 4.2 Smaller changes that make it feel professional

- **Show the price inside the app** (from `/api/portal/site`, already per country). People pay more readily
  when they can see the price before they leave the app.
- **Make the sidebar day counter clickable** → the renewal hand-off. At ≤ 7 days, show a dismissible renewal popup
  once a day.
- **Passwordless sign-in** (6-digit email code; later SMS/WhatsApp OTP for India) for the apps and the website. Buyers
  never choose a password at checkout, so password login will keep failing for them. Until then, at least
  return `NO_PASSWORD` from `/api/app/login` with an *"Email me a link"* button (fixes bug A).
- **Server-side safety net for bug B:** in `/api/app/license/refresh`, if the token's license has expired but the same
  customer has another usable license, move this device to it and return that token. In `/buy`, when the signed-in
  customer has an extendable license, default to *"Renew ABCD-…, new expiry …"* (the Services logic already does this).
- **Renewal reminder emails** (bug D) at 30, 7 and 1 days before expiry and 3 and 14 days after. Each has a **one-click renew link**
  (a signed link that opens Services with the license preselected, no password). Admin → Dashboard already lists
  "licenses ending soon". This automates it.
- **Read-only mode after expiry** instead of a full lock: let customers open, print and export the documents they already
  made, and block only *new* documents. It costs nothing, avoids angry customers ("you're holding my invoices
  hostage"), and the renew button stays on every screen.
- **Optional grace period** (e.g. 7 days after expiry with a banner) for offline-first shops that open the app rarely.
  This is a business decision. It usually improves renewal rates.
- **Success page that knows where the buyer came from:** if the purchase started in an app, say *"DocGen on your
  computer is now active — you can close this tab"* instead of *"download and enter the code"*.

---

## 5. Partner Programme and referral links

### 5.1 How it works today

```
Partner applies on reyven.in/partners  ──(manual)──►  Admin → Partners approves in DocGen → code RAVI4821
Partner shares   https://docgen.reyven.in/r/RAVI4821
Visitor clicks → server counts a click → 302 to  /?ref=RAVI4821
Website stores the code in localStorage for 30 days → sent with checkout/start, /checkout and register
Server: clients.partner_id (first partner wins, only before first purchase, never the partner's own email)
        payments.partner_id → one commission per paid payment (renewals included), refunds reverse it
```

This is well built for **"click → buy on the website in the same browser."**

### 5.2 Where referrals get lost (and commissions are disputed)

| Leak | Why | Fix |
|---|---|---|
| **Desktop free download** | Customer downloads the trial, buys inside the app 2–3 weeks later. The app opens `/register` with no ref. Credit survives only if it's the same default browser, within 30 days | The purchase hand-off (4.1) sends the code the app stored. Also set a **first-party cookie** `dg_ref` in the `/r/` redirect so the server can read it |
| **Android / Play Store** | `/r/` lands on the home page. A Play install loses the code completely | `/r/CODE?to=android` → Play URL with `&referrer=ref%3DCODE`. Read it with the **Play Install Referrer API** in the Flutter app and pass it in the upgrade hand-off |
| **Cross-device** (partner sends on WhatsApp, customer buys on the shop PC) | localStorage is per browser | Optional **"Partner code"** field on checkout (prefilled when known). Partners in India often visit shops in person, so a code they can say out loud matters |
| **Only one landing page** | `/r/CODE` always opens `/` | Allow listed destinations: `?to=offer|buy|free-download|mobile|android` |
| **30-day window** | Shorter than a 15-day trial plus the time a small shop takes to decide | 60–90 days. State it in the Partner Terms |
| **Two systems for applications** | Partners apply on reyven.in, but partner accounts live in DocGen Admin. An admin has to retype each one. The DocGen form `/partners/apply` still exists but nothing links to it | Have the reyven.in form post to `/api/partner/register` (same terms version recorded), or treat the partner programme as a **Reyven-level service** shared by future products |
| **No trust signal for the visitor** | Referred visitors see the generic site | Small banner *"Recommended by Ravi — DocGen partner"* (the admin already controls what partners show) and a **QR code** of the link in the partner dashboard for printing |

---

## 6. Business view: what to measure

Add to the admin dashboard (the data is already collected):
- **Trial → paid conversion** by platform (desktop / web / Android) and by source (ad, partner, organic).
- **Renewal rate** = licenses renewed ÷ licenses that expired in the period, and **days from expiry to renewal**.
- **Purchase-handoff funnel:** opened → payment started → paid → app auto-activated (shows where people drop out).
- **Support tickets tagged "login / key / renewal"**. These should fall to almost zero after section 3 and 4.1.

---

## 7. Prioritised plan

| Priority | Work | Size |
|---|---|---|
| **P0 — this week** | Bug A (clear `NO_PASSWORD` in app login + "email me a link"), Bug B (refresh moves to the customer's active license; `/buy` defaults to renewing), Bug C (`/register` → real free sign-up for the web trial), Bug E (keep the old domain serving the API) | Small: about 1–2 days |
| **P1 — done** | Purchase hand-off with auto-activation on desktop and web app; **Buy/Renew button with price** on every lock and trial screen; clickable day counter; renewal reminder emails with one-click renew | Medium: about 1–1.5 weeks |
| **P2** | Android: hand-off + App Link return + Firebase uid link; confirm the Play payments policy; Play Install Referrer for partners; `/r/CODE?to=`; `dg_ref` cookie; partner code field; 60–90 day window | Medium |
| **P3** | Passwordless login (email code, then SMS/WhatsApp OTP); read-only mode after expiry; grace period; reyven.in ↔ DocGen partner sign-up integration; dashboard metrics in section 6 | Medium–large |

Doing P0 and P1 alone turns renewal from **~10 steps with a password reset** into **3 taps with no password and no key**,
on the platform that brings the most revenue.
