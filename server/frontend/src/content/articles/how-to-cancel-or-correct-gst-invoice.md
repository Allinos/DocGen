---
title: How to Cancel or Correct a GST Invoice the Right Way
description: Wrong GSTIN, wrong rate, wrong amount, or a cancelled order. How to fix a GST invoice using credit notes, GSTR-1A, amendments and e-invoice cancellation.
date: 2026-12-21
category: GST & Tax
country: IN
tags: cancel GST invoice, correct invoice, credit note, GSTR-1A, amend GSTR-1, e-invoice cancel
---
Sooner or later every business issues a wrong invoice. The rate was 18% when it should have been 5%. The buyer's GSTIN had two digits swapped. The customer returned half the goods. The order was cancelled after the bill was printed.

Under GST you can't just tear up the invoice or delete it from the software. Once an invoice number is issued, it's part of your series. What you do depends on two questions: **has it been reported in GSTR-1 yet?** and **is it an e-invoice?**

## Case 1: You caught it before filing GSTR-1

This is the easy case. If the invoice hasn't been reported yet:

- **If the supply didn't happen at all** (order cancelled, goods never left), mark the invoice as cancelled in your records and keep the copy. Don't reuse the number. In GSTR-1, the document summary (Table 13) shows how many invoices were issued and how many were cancelled.
- **If the details are wrong** (amount, rate, GSTIN), correct the invoice and send the corrected copy to the buyer before you file. Many businesses prefer to cancel the wrong one and issue a fresh invoice with a new number, which leaves a cleaner trail.

## Case 2: Already in GSTR-1, but GSTR-3B not filed

Since 2024 there's **GSTR-1A**, an optional form that lets you amend or add invoices for the same tax period after filing GSTR-1 but before filing GSTR-3B. If you notice a wrong GSTIN or value on the 15th of the month, when GSTR-1 is filed but GSTR-3B isn't, GSTR-1A is the cleanest route. The corrected liability flows into GSTR-3B for that same month.

## Case 3: Already reported and the period is closed

Now you fix it in a later return. You have two tools.

### Amendment in GSTR-1 (Table 9A)

Use this for **errors in the invoice details**, such as a wrong GSTIN, wrong invoice number, wrong place of supply or wrong taxable value. You report the original invoice details and the corrected details in a later month's GSTR-1. The buyer's GSTR-2B updates.

### Credit note or debit note

Use this when the **value of the supply changes**:

- **Credit note** when the value or tax goes down: goods returned, a post-sale discount agreed in the contract, the rate charged was too high, or the goods were deficient.
- **Debit note** when the value or tax goes up: you undercharged, or the price was revised upwards.

Our guide on [credit notes vs debit notes](/articles/credit-note-vs-debit-note) has examples. A credit note should refer to the original invoice number and date.

**Time limit:** a credit note has to be declared in a return by 30 November following the end of the financial year in which the original supply was made, or the date you file the annual return, whichever comes first. After that, you can still issue a commercial credit note to settle with the customer, but you can't reduce your GST liability with it.

## Special case: wrong tax type (IGST vs CGST + SGST)

If you charged CGST + SGST on a sale that was inter-state, or IGST on a local sale, you can't move the tax from one head to the other with an amendment. You pay the correct tax and claim a refund of the tax paid under the wrong head. In practice: issue a credit note against the wrong invoice, issue a fresh invoice with the correct tax type, and file the refund. Talk to your CA; this one has paperwork. See [Assam state code 18 and IGST](/articles/assam-state-code-18-cgst-sgst-igst) for how to avoid it in the first place.

## Special case: e-invoices

If your business is covered by e-invoicing (aggregate turnover above ₹5 crore in any year since 2017-18), the rules are stricter:

- You can **cancel an e-invoice on the IRP within 24 hours** of generating the IRN. It must be a full cancellation; you can't edit it.
- After 24 hours, the IRN can't be cancelled on the IRP. You correct it through a credit note (also reported as an e-invoice) or an amendment in GSTR-1.
- You **cannot reuse the invoice number** of a cancelled e-invoice.

If you've generated an e-way bill against the invoice, cancel the e-way bill first (allowed within 24 hours if the goods haven't moved). See [e-invoicing and e-way bill basics](/articles/e-invoicing-and-e-way-bill-basics).

## Which tool for which mistake

| Mistake | Fix |
|---|---|
| Order cancelled before reporting | Mark invoice cancelled, keep the number in your records |
| Wrong GSTIN, same period, GSTR-3B not filed | GSTR-1A |
| Wrong GSTIN, earlier period | Amendment in a later GSTR-1 |
| Goods returned or price reduced | Credit note |
| Undercharged | Debit note or supplementary invoice |
| CGST + SGST instead of IGST | Credit note, fresh invoice, refund of wrong tax |
| E-invoice within 24 hours | Cancel IRN on IRP |

## Good habits that prevent most corrections

- Save regular customers with their GSTIN once, and pick them from a list instead of typing.
- Keep item rates up to date. Many corrections we see are leftover 12% and 28% rates; see [GST rate changes](/articles/gst-rate-changes-2025-update-billing).
- Check the place of supply before saving.
- Use a [clean invoice numbering system](/articles/invoice-numbering-best-practices) so a cancelled number is never reused.

## Corrections in DocGen

DocGen has Credit Note and Debit Note as separate documents, and you can make one from an existing invoice so the reference to the original invoice number and date is filled in. If an invoice was cancelled, it stays in your list with its number, so your series never has gaps you can't explain. DocGen doesn't file returns or generate IRNs; it gives your CA a clean sales and credit note list to work from.

[Download DocGen free](/free-download).

## Frequently asked questions

### Can I delete a GST invoice?

No. Once issued, an invoice number is part of your record. Cancel it (if the supply didn't happen) or correct it with an amendment, credit note or debit note.

### How do I correct a wrong GSTIN on an invoice?

If GSTR-3B for that month isn't filed yet, use GSTR-1A. Otherwise, amend the invoice in Table 9A of a later GSTR-1.

### What is the time limit for issuing a GST credit note?

It must be declared by 30 November after the end of the financial year of the original supply, or the date of filing the annual return, whichever is earlier.

### Can I cancel an e-invoice after 24 hours?

Not on the IRP. After 24 hours, issue a credit note or amend the details in GSTR-1.
