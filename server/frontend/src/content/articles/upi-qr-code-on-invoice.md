---
title: How to Add a UPI QR Code to Your Invoice (and Get Paid Faster)
description: Why a UPI QR code on the invoice gets you paid sooner, static vs amount-filled QR, what to check before printing it, and how to match payments to bills.
date: 2026-12-21
category: Invoicing
country: IN
tags: UPI QR code invoice, UPI payment, get paid faster, QR on bill, payment collection
---
Here's a small change that gets many businesses paid faster: print your UPI QR code on the invoice itself.

Think about what happens without it. A customer gets your bill on WhatsApp. They want to pay. They have to find your UPI ID, which is in another chat from four months ago, or call you, or ask for your bank details again. Each step is a chance to put it off. With a QR code on the bill, they open their UPI app, scan, check the amount and pay. The whole thing takes ten seconds.

## Two kinds of UPI QR code

**1. A plain QR with your UPI ID.** The same code you have on the counter stand. The customer scans and types the amount. Simple, works everywhere, but the customer can type the wrong amount.

**2. A QR with the amount filled in.** The QR carries your UPI ID, your name, the exact amount and a note such as the invoice number. The customer scans, sees "₹12,450 to Sharma Hardware, INV-0342", and taps pay. Less room for mistakes, and the invoice number shows up in your bank statement or UPI app, which makes matching easier.

The second kind is generated per invoice. Under the hood it's a standard UPI link of the form `upi://pay?pa=yourid@bank&pn=Your%20Name&am=12450&cu=INR&tn=INV-0342` turned into a QR code. You don't need to build it yourself; good billing software does it when you save the invoice.

## Where to put it on the invoice

- **Bottom right**, near the total and your bank details, is the most common spot and where people look for "how to pay".
- Make it at least 2.5 cm square on A4, so a phone camera can read it from a printed copy.
- On a thermal receipt, put it after the total. On 58mm paper it'll be small but readable.
- Add one line of text under it: "Scan to pay with any UPI app."

## Check these before you print it on every bill

1. **Scan it yourself** with two different UPI apps. Check the name that appears is your business name, not an old personal name.
2. **Use your business account's UPI ID** if you have one. Mixing business receipts into a personal savings account makes your books messy, and banks can ask questions about high volumes of business payments into a savings account.
3. **Don't use a payment link that expires** if the bill might be paid weeks later.
4. **Keep bank details too.** Larger buyers often pay by NEFT or RTGS from their company account, and UPI has transaction limits that a big invoice can exceed.

## Matching payments to invoices

The hidden cost of UPI is matching. At month-end you have forty credits of different amounts and need to know which invoice each one paid. A few habits help:

- Put the invoice number in the QR note so it appears with the payment.
- Ask customers who pay several bills at once to send a message with the invoice numbers.
- Record each payment against the invoice as soon as it arrives, and give a [payment receipt](/articles/how-to-create-a-payment-receipt) when the customer asks.
- Keep a [customer ledger](/articles/how-to-manage-customer-ledger) so you can see at a glance who still owes what.

## On reminders and credit customers

For regular customers who buy on credit, the QR on the bill works together with a reminder. When the due date comes, send a polite message with the amount and the UPI ID, and attach the bill again. Our guide on [writing a payment reminder](/articles/how-to-write-a-payment-reminder) has wording you can copy. There's also [managing udhaar (credit) customers](/articles/managing-credit-customers-udhaar) for shops.

## Does a QR code change anything for GST?

No. A UPI QR code for payment is optional and isn't a GST field. Don't confuse it with:

- the **e-invoice QR code**, which comes from the IRP and carries the IRN, for businesses covered by e-invoicing,
- the **B2C dynamic QR code** that very large businesses (turnover above ₹500 crore) must print on consumer invoices.

A small business doesn't need either of those, but can still print a UPI QR to get paid.

## UPI QR in DocGen

In DocGen you enter your UPI ID once in Settings, along with your bank details. Every invoice, proforma and quotation can then print a QR code that carries the amount of that document, so the customer only has to scan and approve. On Android, the app also lets you send WhatsApp or SMS payment reminders with the amount due and your UPI ID filled in. Record the payment when it comes in, and the customer's ledger updates.

[Download DocGen free](/free-download), or see [how to get paid faster](/articles/how-to-get-paid-faster) for more ideas.

## Frequently asked questions

### Can I put a UPI QR code on a GST invoice?

Yes. It's optional and doesn't affect GST compliance. Many businesses print it near the total so customers can pay by scanning.

### Can the QR code include the invoice amount?

Yes. A UPI QR can carry the amount and a note such as the invoice number. The customer sees the amount filled in when they scan.

### Is UPI enough for large invoices?

Not always. UPI apps and banks apply per-transaction and daily limits, so keep your bank account details on the invoice for NEFT or RTGS payments.

### Is it safe to print my UPI ID on invoices?

Yes. A UPI ID can only receive money. Never share your UPI PIN, and don't approve collect requests you didn't expect.
