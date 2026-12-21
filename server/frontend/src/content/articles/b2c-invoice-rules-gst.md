---
title: B2C Invoice Rules Under GST: What a Bill to a Consumer Must Show
description: GST rules for B2C bills: when you need the buyer's name and address, the ₹50,000 and ₹200 limits, B2C large invoices, and how B2C sales go into GSTR-1.
date: 2026-12-21
category: GST & Tax
country: IN
tags: B2C invoice, GST bill for consumers, unregistered buyer, B2C large, consolidated invoice
---
Most GST guides are written for B2B invoices, because that's where the input tax credit fights happen. But for a shop, a restaurant, a clinic or a tuition centre, most bills go to ordinary people who don't have a GSTIN. Those are B2C bills, and the rules for them are a bit lighter, with a few traps.

## What counts as B2C

A sale is B2C when the buyer is **not registered under GST**. That includes:

- consumers buying for themselves,
- small businesses below the registration limit,
- anyone who doesn't give you a GSTIN.

If a buyer has a GSTIN but forgets to give it, the sale goes in as B2C and they lose the credit. That's their problem, but it's polite to ask: "Do you want a GST bill in your company's name?"

## What a B2C tax invoice must show

A registered seller gives a tax invoice even to a consumer. Rule 46 of the CGST Rules lists what goes on it. For a B2C invoice, the main fields are:

- your name, address and GSTIN,
- a unique serial number (up to 16 characters) and the date,
- description of goods or services, HSN or SAC code,
- quantity and unit,
- taxable value and any discount,
- GST rate and amount, split into CGST + SGST or IGST,
- total value,
- your signature or digital signature.

What you **don't need** for small B2C sales is the buyer's name and address.

## The ₹50,000 rule

If the invoice value is **₹50,000 or more** and the buyer is unregistered, the invoice must also show:

- the buyer's name and address,
- the delivery address,
- the place of supply, with the state name and code.

A furniture shop selling a ₹65,000 sofa set to a family needs their name and address on the bill. A grocery bill of ₹1,800 doesn't.

## The ₹200 rule: consolidated invoice

For each sale under ₹200 to an unregistered buyer who doesn't ask for a bill, you're allowed to skip the individual tax invoice and make **one consolidated invoice at the end of the day** for all such sales. This is useful for tea stalls, small kirana shops and photocopy counters. If a customer asks for a bill, you still have to give one.

## Place of supply on B2C sales

For goods handed over at your counter, the place of supply is your state. You charge CGST + SGST, even if the buyer lives in another state.

If you ship goods to a consumer in another state, the place of supply is the delivery address. That's IGST, and the bill must show the buyer's state. Our guide on [state codes and IGST](/articles/assam-state-code-18-cgst-sgst-igst) has examples.

## How B2C sales go into GSTR-1

In GSTR-1, B2C sales are reported in two ways:

- **B2C (Others), Table 7:** a summary by state and rate. You don't list each bill.
- **B2C (Large), Table 5:** inter-state invoices to unregistered buyers above **₹1 lakh** are reported invoice by invoice. The limit used to be ₹2.5 lakh; it was lowered to ₹1 lakh in 2024.

So your billing software should be able to give you a state-wise, rate-wise summary of B2C sales, and a separate list of large inter-state B2C invoices. If it can't, your accountant ends up adding up bills by hand. Our article on [GSTR-1 and GSTR-3B for shop owners](/articles/gstr-1-and-gstr-3b-for-shop-owners) explains the tables.

## Thermal receipts are fine, if they have the fields

A thermal printer receipt is a valid tax invoice if it carries the required details. Problems start when the receipt is too narrow to show the GST split, or when the HSN code is missing. On a 58mm roll, keep item names short and let the tax summary go at the bottom. An 80mm roll gives you more room. See [58mm vs 80mm thermal printers](/articles/thermal-printer-58mm-vs-80mm-billing).

## Dynamic QR codes are only for very large businesses

You may have heard that B2C invoices need a QR code. That rule applies to businesses with an aggregate turnover above ₹500 crore, who must print a dynamic QR code on B2C invoices. A small shop doesn't have to. Many still print a UPI QR code so customers can pay from the bill, which is a good idea for a different reason. See [UPI QR on invoices](/articles/upi-qr-code-on-invoice).

## Common B2C mistakes

- **Missing serial numbers** because bills are made on two counters without a prefix per counter.
- **No buyer details on bills of ₹50,000 and above.**
- **Charging IGST to an out-of-state customer who bought at the counter.**
- **Rounding off the tax instead of the total.** Round the final amount, not each tax line.
- **Writing "inclusive of all taxes" without showing the tax.** You can sell at a tax-inclusive price, but the invoice still has to show the taxable value and tax separately.

## Making B2C bills in DocGen

In DocGen, a B2C sale is a tax invoice with no customer GSTIN. Pick a saved customer, or leave the buyer as walk-in. When you do enter a buyer, choose their state, and the app picks CGST + SGST or IGST accordingly. Item prices can be entered with or without tax, and the invoice shows the taxable value and the split either way. The Android app prints the same invoice to a 58mm or 80mm Bluetooth thermal printer, and the desktop app prints A4 or A5. The sales CSV includes the place of supply on each invoice, so your CA can build Tables 5 and 7 of GSTR-1 from it.

[Download DocGen free](/free-download) to try it.

## Frequently asked questions

### Is the customer's name mandatory on a GST bill?

Only if the invoice value is ₹50,000 or more and the customer is unregistered, or if the buyer is registered (B2B). Below ₹50,000 for a consumer, it's optional.

### What is a B2C large invoice?

An inter-state invoice to an unregistered buyer with a value above ₹1 lakh. These are reported invoice by invoice in Table 5 of GSTR-1.

### Can I skip giving a bill for small sales?

For sales under ₹200 to unregistered buyers who don't ask for a bill, you can make one consolidated tax invoice at the end of the day. If the customer asks, you must give a bill.

### Is a thermal printer bill valid under GST?

Yes, if it shows all the required details, such as your GSTIN, serial number, HSN code, taxable value and the GST split.
