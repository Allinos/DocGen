---
title: Standard vs Simplified Tax Invoice in Saudi Arabia: Which One and When
description: Standard vs simplified tax invoices under ZATCA: B2B vs B2C, required fields, clearance vs reporting, QR codes, and credit and debit notes.
date: 2027-01-10
category: VAT & Sales Tax
country: SA
tags: standard tax invoice, simplified tax invoice, ZATCA, Saudi VAT invoice, Fatoora, B2B B2C invoice
---
Saudi Arabia's VAT rules have two types of tax invoice: the **standard tax invoice** and the **simplified tax invoice**. Since e-invoicing, the difference matters even more, because the two are handled differently by ZATCA's systems. Using the wrong one is a common reason for rejected invoices.

This is general information based on ZATCA's rules. Check ZATCA's current guidance and your e-invoicing solution provider for specifics.

## The short version

| | Standard tax invoice | Simplified tax invoice |
|---|---|---|
| Used for | Sales to **VAT-registered businesses** (B2B), and B2G | Sales to **consumers** (B2C) |
| Buyer details | Full: name, address, VAT number | Usually not required |
| Phase 2 handling | **Cleared** by ZATCA before sharing with the buyer | **Reported** to ZATCA within 24 hours |
| QR code | Yes | Yes |

## Standard tax invoice

Issued when you sell to a VAT-registered business, so they can claim input VAT. It includes, among other fields:

- the words "Tax Invoice" in Arabic and usually English,
- invoice date and a unique sequential number,
- date of supply, if different,
- your name, address and VAT registration number,
- the buyer's name, address and VAT registration number,
- a description of the goods or services, quantity, unit price,
- the VAT rate applied (15%, 0% or exempt) and the VAT amount,
- totals in SAR, including a VAT total,
- a QR code.

In Phase 2, the invoice's XML is sent to ZATCA for **clearance**. ZATCA validates it and stamps it, and only then is it shared with the buyer.

## Simplified tax invoice

Issued for sales to consumers, typically at retail counters, restaurants, salons and online stores selling to individuals. It needs fewer details:

- "Simplified Tax Invoice",
- date and sequential number,
- your name, address and VAT number,
- description of goods or services,
- the total amount including VAT and the VAT amount (or the rate),
- a QR code.

In Phase 2, simplified invoices are **reported** to ZATCA within 24 hours of issue, rather than cleared beforehand. That's why a POS can print and hand over a receipt immediately.

## What if a business customer buys at the counter?

If a VAT-registered business buys from you and wants to claim input VAT, they need a **standard** tax invoice with their VAT number. Your POS or invoicing solution should let you switch to a standard invoice and enter the buyer's details. A simplified invoice doesn't let them claim.

## Credit and debit notes

When you adjust an invoice, for returns, discounts or corrections, you issue an electronic credit note or debit note. It follows the same type as the original: a credit note against a standard invoice is cleared; against a simplified invoice, reported. It must refer to the original invoice and state the reason.

## Language

Tax invoices must be in **Arabic**, and may also be in another language. Most businesses print bilingual Arabic-English invoices.

## Rejections to watch for

- Missing or wrong **buyer VAT number** on standard invoices.
- **Buyer's national address** fields missing.
- Using a **simplified invoice for a B2B sale**.
- **Totals that don't add up** because of rounding.
- **Gaps in the invoice counter** or wrong previous-invoice hash (Phase 2 solutions chain invoices together).

## Which documents are not tax invoices?

Quotations, proforma invoices, delivery notes, purchase orders and statements of account are not tax invoices, so they aren't cleared or reported. You can make them however you like, as long as they're not presented as tax invoices.

## Where DocGen fits

DocGen doesn't meet ZATCA's e-invoicing requirements and doesn't connect to Fatoora, so it can't issue standard or simplified tax invoices in Saudi Arabia. If you're VAT registered there, use a ZATCA-compliant solution for tax invoices. DocGen is useful for everything around them: quotations, proforma invoices, delivery notes, purchase orders, receipts and around 97 letters and agreements, in SAR. See [ZATCA Wave 25](/articles/zatca-wave-25-what-to-do) and [DocGen in Saudi Arabia](/vat-invoice-software-saudi-arabia).

## Frequently asked questions

### What is the difference between a standard and simplified tax invoice?

A standard tax invoice is for sales to VAT-registered businesses and includes the buyer's VAT details; it's cleared by ZATCA in Phase 2. A simplified tax invoice is for sales to consumers, has fewer details, and is reported within 24 hours.

### Do simplified tax invoices need a QR code?

Yes. Both standard and simplified tax invoices carry a QR code.

### Can a business claim VAT on a simplified invoice?

Generally no. A VAT-registered buyer needs a standard tax invoice with its VAT number to claim input VAT.

### Must Saudi tax invoices be in Arabic?

Yes. They must be in Arabic, and can also include another language such as English.
