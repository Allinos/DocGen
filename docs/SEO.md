# DocGen website SEO: what's in place and what to do next

Website: https://docgen.reyven.in · Sitemap: https://docgen.reyven.in/sitemap.xml

This file explains how search is set up on the website, how articles are published, and the work outside the code
that ranking depends on. Update it when you change any of these.

## 1. What the website does for search

Every public page is rendered on the server (`server/frontend/src/entry-server.jsx`), so search engines, link
previews and AI assistants get the full text and these tags without running JavaScript:

- **Title and meta description** per page. Article titles get " · DocGen" only when they're 58 characters or shorter;
  longer titles are left as they are, because search results show about 60 characters.
- **Canonical URL**, **Open Graph / Twitter** tags, and **og:locale** per country (en_IN, en_AE, en_GB…).
- **Structured data (JSON-LD)**: Organization (with address and the countries served), WebSite, SoftwareApplication,
  Article (with `inLanguage` per country), WebPage for country pages, BreadcrumbList, and **FAQPage** for any page
  with a "Frequently asked questions" section.
- **sitemap.xml** lists the pages, the 14 country pages, the article categories and the **live** articles, each
  with its last-modified date. **robots.txt** points to it.

### Fill in the business address

The Organization structured data uses the business address from **Admin → Website**. Fill it in (street, city,
state, PIN code) so Google can connect the website with the business, especially for searches in Assam.

## 2. Country pages

14 landing pages, one per market, written from `server/frontend/src/content/regions/*.md`:

| Path | Title |
|---|---|
| /gst-billing-software-india | GST Billing Software for Small Business in India |
| /gst-billing-software-assam | GST Billing Software in Assam for Shops & Traders |
| /vat-invoice-software-uae | VAT Invoice & Quotation Software for UAE Businesses |
| /vat-invoice-software-saudi-arabia | Quotation & Invoice Software for Saudi Arabia SMEs |
| /invoice-software-oman-bahrain-qatar-kuwait | Invoice Software for Oman, Bahrain, Qatar & Kuwait |
| /invoice-software-uk | Invoice Software for UK Sole Traders & Small Businesses |
| /invoice-software-usa | Invoice & Estimate Software for US Small Businesses |
| /invoice-software-canada | GST/HST Invoice Software for Canadian Small Businesses |
| /invoice-software-australia | Tax Invoice & Quote Software for Australian Small Business |
| /invoice-software-new-zealand | GST Invoice Software for New Zealand Small Businesses |
| /invoice-software-singapore | GST Invoice & Quotation Software for Singapore SMEs |
| /invoice-software-malaysia | Invoice & Quotation Software for Malaysian SMEs |
| /invoice-software-south-africa | Tax Invoice & Quote Software for South African Businesses |
| /billing-software-nepal-bangladesh-sri-lanka | Billing & VAT Invoice Software for Nepal, Bangladesh & Sri Lanka |

Each page lists the guides written for its country automatically (articles with a matching `country:`).
The footer links to all of them.

## 3. Articles

Articles are Markdown files in `server/frontend/src/content/articles/`. The file name is the address:
`invoice-numbering-best-practices.md` → `/articles/invoice-numbering-best-practices`.

```markdown
---
title: Invoice Numbering Best Practices        # the page title and H1; aim for 60 characters or fewer
description: One or two sentences, 160 characters or fewer, shown in search results.
date: 2026-12-21                               # publishing date (see below)
updated: 2027-03-02                            # optional: when you last changed the facts
category: Invoicing                            # one of the categories in content/frontmatter.js
country: IN                                    # optional: IN, IN-AS (Assam), AE, GB, US … ; leave out for global
tags: invoice numbering, GST invoice number    # keywords, comma-separated
---
Article text in Markdown…

## Frequently asked questions

### A question people search for?

The answer. Every ### under this heading becomes part of the FAQ structured data.
```

### Scheduled publishing

An article with a `date` in the future is **not published** until that day (India time): it isn't in the article
list, the sitemap or country pages, and its address returns "not found". It appears by itself on the morning of its
date, with no deploy needed.

- To publish sooner, change `date:` to today (or earlier) and deploy.
- Links from a live article to an article that isn't live yet are shown as plain text, and become links on the
  day the target goes live. So you can link freely between articles.
- `draft: true` hides an article whatever its date.

Why schedule? A site that adds a steady stream of useful pages looks healthier to search engines than one that
adds 100 pages in a day, and each new article gives you something to share on WhatsApp, Facebook and LinkedIn.

On 21 December 2026 there are 144 articles: 75 live and 69 scheduled, one a day from 22 December 2026 to
28 February 2027. The calendar is at the end of this file.

### Writing rules used for these articles

- Plain, specific language, short paragraphs, real examples. Example businesses in sample tables and letters are
  fictional and say so. No invented testimonials or statistics.
- Every tax figure, threshold and date was checked against official or professional sources in December 2026, with
  a link to the official source in the article. Where sources disagreed, the article says to check.
- Each article has an honest DocGen section: what DocGen does for that problem, and what it doesn't do (for example,
  no e-invoice IRN, no ZATCA or Peppol integration, no tax returns).
- Each article has a FAQ section with the questions people actually type into Google.
- Comparison articles ("best … software", "alternatives to …") don't quote competitors' prices, which change often.

The articles were drafted with AI help in a plain, human voice. Before or soon after each one goes live, have
someone who knows the subject read it, add a real example from your own customers if you can, and fix anything that
doesn't sound like you. Google ranks pages on whether they're helpful and accurate, not on who typed them, but a
human edit makes them better and safer.

### Facts that go out of date

Check these every year (or when the law changes) and set `updated:` when you edit:

- India: GST rates (changed September 2025), e-invoicing threshold (₹5 crore), e-way bill limits, composition
  limits, the new Income-tax Act from April 2026, MSME 45-day rule.
- UAE: e-invoicing dates (2027) and penalties; VAT thresholds. Saudi Arabia: ZATCA waves. Oman: Fawtara dates.
  Qatar and Kuwait: whether VAT has been introduced.
- UK: MTD for Income Tax thresholds (£50k → £30k → £20k), VAT threshold (£90,000), e-invoicing 2029.
- Malaysia: e-invoice exemption (RM3 million from September 2026). Singapore: InvoiceNow phases.
- South Africa: VAT threshold (R2.3 million from April 2026). Kenya: eTIMS. Nigeria: 2026 tax reforms.
- Nepal, Bangladesh, Sri Lanka: thresholds and invoice formats change with almost every budget.
- Germany and the EU: e-invoicing dates (2027, 2028, ViDA 2030).

## 4. Work outside the website (this is most of ranking)

### Do these this week (free)

1. **Google Search Console** (https://search.google.com/search-console). Add the domain `docgen.reyven.in`
   (or `reyven.in` as a Domain property), verify with the DNS TXT record at your domain registrar, then
   **Sitemaps → submit `https://docgen.reyven.in/sitemap.xml`**. Use **URL Inspection → Request indexing** for the
   home page, /buy, /mobile, /free-download and the India and Assam country pages. Check the Pages and Performance
   reports every week: they show which searches bring visitors and which pages Google hasn't indexed.
2. **Bing Webmaster Tools** (https://www.bing.com/webmasters). Sign in and **import from Google Search Console**:
   one click, and it covers Bing, Yahoo and DuckDuckGo, and AI search tools that draw on Bing's index.
3. **Google Business Profile** (https://business.google.com). Create a profile for Reyven Technologies with the
   real address, phone, website, category "Software company", photos and the products. This is what makes you show
   up for "billing software Guwahati" and "GST software Assam" on Google Maps. Ask happy customers for Google reviews.

### Analytics (optional, doesn't affect ranking)

Google Analytics 4 doesn't change your ranking. Search Console already shows searches, clicks and positions. GA4
is useful if you want to see what visitors do on the site (which pages lead to downloads or purchases). If you want
it, create a GA4 property and the measurement ID can be added to the site the same way as the Meta Pixel.

### Links from other websites (the biggest ranking factor you control)

- **Software directories**: list DocGen on SoftwareSuggest, Techjockey, Capterra, G2, GetApp and Software Advice
  (free basic listings). For India also IndiaMART and JustDial.
- **Your partners**: CAs, tax consultants and computer shops who join the partner programme can link to DocGen
  from their websites and Google Business profiles.
- **Local Assam sites**: chambers of commerce, trade associations, the Assam startup ecosystem, college
  entrepreneurship cells, local news sites (a short story about a Northeast software product is newsworthy).
- **Answer questions** on Quora and Reddit (r/IndiaTax, r/smallbusiness) where a DocGen article genuinely answers
  the question. Link only when it helps; spam links do nothing.
- **Guest posts** on small business and CA blogs, using the articles here as a starting point.

### Content beyond the website

- **YouTube**: short videos ("How to make a GST invoice in 1 minute", "Delivery challan format", "Quotation on
  your phone"), each linking to the matching article. YouTube is the second-biggest search engine, and videos often
  appear in Google results.
- **Share each new article** on the day it goes live: WhatsApp status, Facebook page, LinkedIn.
- **Reviews**: ask every satisfied customer for a Google review and a review on one software directory.

### What to watch in Search Console

- **Impressions rising** for articles: Google is testing them. Improve the ones with impressions but few clicks by
  rewriting the title and description.
- **"Crawled, currently not indexed"**: usually thin or duplicate pages. Improve or merge them.
- **Country pages**: check which countries' searches you appear in, and put more effort into the ones that work.

## 5. Publishing calendar

Articles that go live after 21 December 2026, one a day:

| Date | Article | Country |
|---|---|---|
| 2026-12-22 | [Export Invoice Under LUT: Format, Wording and Time Limits](https://docgen.reyven.in/articles/export-invoice-under-lut) | IN |
| 2026-12-23 | [UAE VAT Registration Threshold: AED 375,000, AED 187,500 and What Counts](https://docgen.reyven.in/articles/uae-vat-registration-threshold) | AE |
| 2026-12-24 | [58mm vs 80mm Thermal Printer for Billing: Which Should You Buy?](https://docgen.reyven.in/articles/thermal-printer-58mm-vs-80mm-billing) | IN |
| 2026-12-25 | [How Long to Keep Invoices and Business Records in the US](https://docgen.reyven.in/articles/how-long-to-keep-invoices-irs) | US |
| 2026-12-26 | [Managing Udhaar (Credit) Customers Without Losing Money or Friends](https://docgen.reyven.in/articles/managing-credit-customers-udhaar) | IN |
| 2026-12-27 | [GST, HST, PST or QST: Which Sales Tax to Charge in Canada](https://docgen.reyven.in/articles/pst-gst-hst-which-tax-to-charge-canada) | CA |
| 2026-12-28 | [Selling from Assam to Other Northeast States: GST, E-Way Bills and Paperwork](https://docgen.reyven.in/articles/selling-from-assam-to-northeast-states) | IN-AS |
| 2026-12-29 | [SST Invoices in Malaysia: Sales Tax and Service Tax for Small Businesses](https://docgen.reyven.in/articles/malaysia-sst-invoice-guide) | MY |
| 2026-12-30 | [Reverse Charge Under GST: What Goes on the Invoice and Who Pays](https://docgen.reyven.in/articles/reverse-charge-under-gst-invoice) | IN |
| 2026-12-31 | [Invoicing Without GST Registration in Australia: What Your Invoice Needs](https://docgen.reyven.in/articles/invoicing-without-gst-registration-australia) | AU |
| 2027-01-01 | [Vyapar Alternatives: 8 Billing Apps Worth Comparing in India](https://docgen.reyven.in/articles/vyapar-alternatives) | IN |
| 2027-01-02 | [Full vs Abridged Tax Invoices in South Africa: What SARS Requires](https://docgen.reyven.in/articles/south-africa-tax-invoice-full-vs-abridged) | ZA |
| 2027-01-03 | [Receipt Voucher for Advance Payment Under GST: Format and Rules](https://docgen.reyven.in/articles/receipt-voucher-advance-payment-gst) | IN |
| 2027-01-04 | [Quotes and Invoices for Tradies in Australia: A Practical Guide](https://docgen.reyven.in/articles/quotes-and-invoices-for-tradies-australia) | AU |
| 2027-01-05 | [Starting a Business in Assam: Registrations and Documents You'll Need](https://docgen.reyven.in/articles/starting-a-business-in-assam-documents) | IN-AS |
| 2027-01-06 | [Estimate vs Quote vs Bid vs Proposal: What's the Difference?](https://docgen.reyven.in/articles/estimate-vs-quote-vs-bid) | US |
| 2027-01-07 | [Best Quotation Software for Contractors in India: What to Look For](https://docgen.reyven.in/articles/best-quotation-software-for-contractors) | IN |
| 2027-01-08 | [Late Payment Interest in the UK: How to Claim 8% Plus Base Rate](https://docgen.reyven.in/articles/late-payment-interest-uk) | GB |
| 2027-01-09 | [Salary Certificate Format: What to Include, With a Sample](https://docgen.reyven.in/articles/salary-certificate-format) | all |
| 2027-01-10 | [Standard vs Simplified Tax Invoice in Saudi Arabia: Which One and When](https://docgen.reyven.in/articles/saudi-standard-vs-simplified-tax-invoice) | SA |
| 2027-01-11 | [Billing for Hardware, Electrical and Sanitary Shops: A Practical Setup](https://docgen.reyven.in/articles/billing-for-hardware-and-electrical-shops) | IN |
| 2027-01-12 | [Singapore Tax Invoice Requirements: Full vs Simplified, and When to Issue One](https://docgen.reyven.in/articles/singapore-tax-invoice-requirements) | SG |
| 2027-01-13 | [Invoices for Handloom and Silk Sellers in Assam: GST, Online Orders and Shipping](https://docgen.reyven.in/articles/handloom-silk-sellers-assam-invoices) | IN-AS |
| 2027-01-14 | [Germany's E-Invoicing Rules for Small Businesses: 2025, 2027 and 2028](https://docgen.reyven.in/articles/germany-e-invoicing-2027-small-business) | DE |
| 2027-01-15 | [Quotations and Invoices for Interior Designers: Fees, Stages and GST](https://docgen.reyven.in/articles/quotation-and-invoice-for-interior-designers) | IN |
| 2027-01-16 | [QuickBooks Alternatives for Small Businesses: 8 Options Compared](https://docgen.reyven.in/articles/quickbooks-alternatives-small-business) | all |
| 2027-01-17 | [How to Write a Warning Letter to an Employee (Fair, Clear and Firm)](https://docgen.reyven.in/articles/warning-letter-to-employee) | all |
| 2027-01-18 | [Oman VAT Invoices and Fawtara E-Invoicing: What Small Businesses Need to Know](https://docgen.reyven.in/articles/oman-vat-invoice-and-fawtara) | OM |
| 2027-01-19 | [Fee Receipts for Coaching Centres and Tuition Classes: Format and GST](https://docgen.reyven.in/articles/fee-receipt-for-coaching-centres) | IN |
| 2027-01-20 | [Resale Certificates and Sales Tax Exemptions: A Guide for US Sellers](https://docgen.reyven.in/articles/resale-certificate-sales-tax-exemption) | US |
| 2027-01-21 | [Supplying Tea Estates in Assam: The Documents That Get You Paid](https://docgen.reyven.in/articles/tea-estate-suppliers-assam-documents) | IN-AS |
| 2027-01-22 | [Taxable Supply Information in New Zealand: What Replaced the Tax Invoice](https://docgen.reyven.in/articles/nz-taxable-supply-information-explained) | NZ |
| 2027-01-23 | [Job Cards and Service Invoices for Repair Shops: Mobile, Electronics and Garages](https://docgen.reyven.in/articles/job-card-and-service-invoice-for-repair-shops) | IN |
| 2027-01-24 | [UK E-Invoicing from April 2029: What Small Businesses Should Know Now](https://docgen.reyven.in/articles/uk-e-invoicing-2029) | GB |
| 2027-01-25 | [NOC for Employee: Format, Uses and a Sample Letter](https://docgen.reyven.in/articles/noc-for-employee-format) | all |
| 2027-01-26 | [Quotation Format in the UAE: What to Include, From Quote to LPO to Tax Invoice](https://docgen.reyven.in/articles/quotation-format-uae) | AE |
| 2027-01-27 | [Proof of Delivery (POD): Format, Why It Matters and How to Get It Signed](https://docgen.reyven.in/articles/proof-of-delivery-format) | all |
| 2027-01-28 | [Top 10 Invoice Software for Freelancers in 2027](https://docgen.reyven.in/articles/top-10-invoice-software-for-freelancers) | all |
| 2027-01-29 | [Quotations and Bills for Contractors in Assam: Private and Government Work](https://docgen.reyven.in/articles/contractors-assam-quotations-bills) | IN-AS |
| 2027-01-30 | [KRA eTIMS for Small Businesses in Kenya: Who Needs It and How to Comply](https://docgen.reyven.in/articles/kenya-etims-small-business-guide) | KE |
| 2027-01-31 | [Goods Receipt Note (GRN): What It Is and How to Use One](https://docgen.reyven.in/articles/goods-receipt-note-explained) | all |
| 2027-02-01 | [Small Supplier Rule in Canada: When You Must Register for GST/HST](https://docgen.reyven.in/articles/small-supplier-gst-registration-canada) | CA |
| 2027-02-02 | [QRMP Scheme Under GST: Quarterly Returns, Monthly Payments Explained](https://docgen.reyven.in/articles/qrmp-scheme-explained) | IN |
| 2027-02-03 | [Bahrain VAT Invoice Requirements: 10% VAT, BHD Thresholds and Tax Invoices](https://docgen.reyven.in/articles/bahrain-vat-invoice-requirements) | BH |
| 2027-02-04 | [Authorisation Letter Format: Samples for Banks, GST, Documents and Goods](https://docgen.reyven.in/articles/authorisation-letter-format) | all |
| 2027-02-05 | [Contractor Invoices and Change Orders in the US: A Practical Guide](https://docgen.reyven.in/articles/contractor-invoice-usa-change-orders) | US |
| 2027-02-06 | [Sales Order vs Purchase Order: What's the Difference and When to Use Each](https://docgen.reyven.in/articles/sales-order-vs-purchase-order) | all |
| 2027-02-07 | [InvoiceNow for Small Businesses in Singapore: What GST Registration Now Means](https://docgen.reyven.in/articles/singapore-invoicenow-small-business) | SG |
| 2027-02-08 | [Internship Certificate Format: What to Include, With a Sample](https://docgen.reyven.in/articles/internship-certificate-format) | all |
| 2027-02-09 | [VAT Domestic Reverse Charge for Construction (UK): Invoicing Guide](https://docgen.reyven.in/articles/vat-domestic-reverse-charge-construction) | GB |
| 2027-02-10 | [Work Order Format: How to Write One for Contractors and Service Jobs](https://docgen.reyven.in/articles/work-order-format) | all |
| 2027-02-11 | [VAT Bills in Nepal: Requirements, PAN, Registration and E-Billing](https://docgen.reyven.in/articles/nepal-vat-bill-requirements) | NP |
| 2027-02-12 | [Exporting Goods from India to Nepal and Bhutan: Invoices and Paperwork](https://docgen.reyven.in/articles/exporting-to-nepal-and-bhutan-invoices) | IN |
| 2027-02-13 | [Invoicing as a Freelancer in Dubai and the UAE: Permits, VAT and Corporate Tax](https://docgen.reyven.in/articles/invoicing-as-a-freelancer-in-dubai) | AE |
| 2027-02-14 | [How to Write a Complaint Letter to a Supplier (With Format and Sample)](https://docgen.reyven.in/articles/complaint-letter-to-supplier) | all |
| 2027-02-15 | [Invoicing EU Business Clients: Reverse Charge, VAT Numbers and ViDA](https://docgen.reyven.in/articles/eu-cross-border-invoice-reverse-charge) | all |
| 2027-02-16 | [Payment Voucher Format: What It Is, When You Need One, and GST Rule 52](https://docgen.reyven.in/articles/payment-voucher-format) | IN |
| 2027-02-17 | [Mushak 6.3 Explained: The VAT Tax Invoice in Bangladesh](https://docgen.reyven.in/articles/bangladesh-mushak-6-3-invoice) | BD |
| 2027-02-18 | [How to Spot a Fake Invoice Before You Pay It](https://docgen.reyven.in/articles/how-to-spot-a-fake-invoice) | all |
| 2027-02-19 | [VAT Invoice Requirements in Ireland: A Guide for Small Businesses](https://docgen.reyven.in/articles/ireland-vat-invoice-requirements) | IE |
| 2027-02-20 | [March Year-End Checklist for Small Businesses in India](https://docgen.reyven.in/articles/year-end-checklist-for-small-business-march) | IN |
| 2027-02-21 | [Best Invoice Software for US Small Businesses (2027 Comparison)](https://docgen.reyven.in/articles/best-invoice-software-us-small-business) | US |
| 2027-02-22 | [Balance Confirmation Letter and No Dues Certificate: Formats and When to Use Them](https://docgen.reyven.in/articles/balance-confirmation-and-no-dues-letters) | IN |
| 2027-02-23 | [Sri Lanka VAT Invoice Guide: 18% VAT, Registration and the New Invoice Format](https://docgen.reyven.in/articles/sri-lanka-vat-invoice-guide) | LK |
| 2027-02-24 | [What Your CA Needs Every Month: Sales Register, Purchases and GST Data](https://docgen.reyven.in/articles/sales-register-for-your-ca) | IN |
| 2027-02-25 | [Invoicing in Qatar and Kuwait: No VAT Yet, But Rules Still Apply](https://docgen.reyven.in/articles/invoicing-in-qatar-and-kuwait-without-vat) | QA |
| 2027-02-26 | [Nigeria's 2026 Tax Reforms: VAT, Small Business Relief and E-Invoicing](https://docgen.reyven.in/articles/nigeria-vat-and-e-invoicing-2026) | NG |
| 2027-02-27 | [Bohag Bihu and the New Financial Year: A Billing Checklist for Assam Shops](https://docgen.reyven.in/articles/bihu-new-financial-year-billing-checklist) | IN-AS |
| 2027-02-28 | [Best Invoice Software for UK Sole Traders in 2027 (and What MTD Changes)](https://docgen.reyven.in/articles/best-invoice-software-uk-sole-traders) | GB |
