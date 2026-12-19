# Scansmith — Final MVP Spec

*Finalized Dec 19, 2026. Name and decisions locked by Akito; build not yet started.*

## The bet in one paragraph

A free, instant, no-account code generator (QR, barcodes, Data Matrix, PDF417) that runs entirely in the browser — nothing uploaded — with the best UX in the category: one input box, auto-detection, live preview, the same content shown in every relevant format labeled by use case. Free single codes unlimited forever (that's the SEO distribution). Money comes later from bulk, branded QR, label sheets, an API, and dynamic QR with tracking. The incumbents gate exactly those things and charge $10–$50/month for them; the free tools are ugly, slow, or email-gated.

## 1. Library choice

**bwip-js** (MIT) — translation of Barcode Writer in Pure PostScript, 100+ symbologies, renders to canvas/PNG/SVG in the browser. One dependency covers everything in scope and far beyond. Caveat: the full bundle is large (the all-encoders build is several hundred KB minified), so import only the symbologies we ship — bwip-js supports tree-shaken per-symbology imports with its SVG drawing interface. Self-host the bundled file; zero external requests, consistent with the Grid sites.

Alternatives, and why not: JsBarcode (MIT, tiny, but 1D only — no QR/Data Matrix/PDF417), qrcode-generator / node-qrcode (QR only), zxing-js (primarily a *reader*; generation is secondary). bwip-js alone replaces all three.

**Symbologies for MVP** (commercially relevant set, all in bwip-js):

| Symbology | Use case label in UI | Validation rules to implement |
|---|---|---|
| QR Code | Links, Wi-Fi, menus, payments | Capacity by version/error level; UTF-8; warn past ~500 chars (density hurts scanning) |
| Code 128 | Internal SKUs, shipping, inventory | Full ASCII; auto subset switching handled by library |
| EAN-13 | Retail products (global) | 12 digits + computed check digit, or 13 verified; digits only |
| UPC-A | Retail products (US/Canada) | 11 digits + check digit, or 12 verified |
| EAN-8 / UPC-E | Small packaging | Same check-digit pattern, shorter |
| Code 39 | Asset tags, legacy inventory | Uppercase + `- . $ / + %` and space; optional mod-43 check |
| ITF (Interleaved 2 of 5) | Cartons, warehouse | Digits only, even count (pad leading zero) |
| GS1-128 | Logistics, SSCC, expiry/lot | Application Identifiers in parentheses, e.g. `(01)…(17)…(10)…`; AI length/charset rules |
| Data Matrix | Small parts, electronics, pharma | ASCII/UTF-8; ECC 200 |
| PDF417 | ID cards, boarding passes, shipping labels | Text/binary; error level 0–8 |
| Aztec | Transport tickets | UTF-8 |
| ISBN/ISSN | Books/periodicals | Check digit; nice SEO page, cheap to add |

Check-digit handling is a UX feature, not just validation: accept the number with or without the check digit, compute or verify, and say plainly which happened. Wrong-length or bad-charset input gets a specific message ("EAN-13 needs 12 or 13 digits — you entered 11"), never a silent failure or a broken image.

## 2. Templates (payload builders)

Chips above the input; tapping one swaps in a small form, code updates live.

- **URL / text** — the default. Auto-detect: looks like a URL → URL; 12/13 digits → offer EAN/UPC; alphanumeric SKU → Code 128.
- **Wi-Fi** — `WIFI:T:WPA;S:<ssid>;P:<password>;;`. Pitfall: backslash-escape `\ ; , : "` in SSID/password or phones connect with a truncated password. Security types WPA/WEP/nopass (+SAE for WPA3, hidden-network flag). Warn: anyone who scans it can read the password — guest network advice.
- **Contact (vCard 3.0)** — upgraded Dec 19, 2026 into a business-card replacement: name (N split family/given/additional/prefix/suffix), org, title, mobile + work phone (`TEL;TYPE=CELL/WORK`), work email, website, structured work address (`ADR;TYPE=WORK`), LinkedIn + one labeled profile link (Apple grouped `itemN.URL`/`X-ABLabel`), short note. All optional, empties omitted. Live density readout (ok ≤450 bytes, dense ≤800, very dense past) and no photo field by design — a photo makes the QR too dense at card size. Printable 3.5″×2″ card and 10-up sheet for Avery 8371/8871, print at 100%. Pitfalls: folding at 75 octets counting UTF-8 bytes, escaping commas/semicolons/newlines per component. Static by design: editable/dynamic cards are the paid competitors' model, stated honestly on the landing page.
- **Calendar event** — iCalendar VEVENT (title, start/end, location, description). Pitfalls: UTC vs floating time, DTSTAMP required by some parsers, escaping.
- **Email / SMS / phone / location** — `mailto:`, `sms:`, `tel:`, `geo:lat,lng`. Trivial; include for completeness and SEO pages.
- **Payment** — link-based only in MVP: PayPal.Me, Venmo, Cash App URLs (just URL QRs with amount prefilled where supported). EMVCo merchant QR (the standard behind most regional schemes — PromptPay, PIX, UPI variants) is a structured TLV payload with CRC; doable client-side but region-specific. **Phase two**, and only with clear "this encodes your payment details, verify before printing" framing.
- **Crypto address** — `bitcoin:` / `ethereum:` URI with optional amount. Cheap; small audience; include if free.

## 3. RFID / EPC — pro-tier later, not MVP

What's feasible client-side: encoding math. SGTIN-96 packs a GTIN + serial into 96 bits (header, filter, partition by company-prefix length, prefix, item reference, 38-bit serial) and outputs the 24-char hex a tag encoder writes, plus pure-identity and tag URIs. SSCC-96, GRAI-96, GIAI-96, SGLN-96 follow the same pattern (GS1 EPC Tag Data Standard). Pure arithmetic, no library needed, testable against the standard's worked examples.

Who uses it: warehouse/logistics, retail RFID programs, label printers (Zebra/Sato) needing hex feeds. Small, expert audience; existing free calculators exist but are buried on vendor sites. It costs little to add later as a pro/SEO page ("SGTIN-96 calculator") and bulk serial-range export (CSV of hex for a serial range) is a genuinely chargeable feature. **Verdict: phase 1.5, after core generator. Not in MVP, but design the format strip so an "EPC hex" output card slots in.**

## 4. Competitors and pricing anchors

| Competitor | Free tier | Paid | What they gate |
|---|---|---|---|
| QR Code Generator (Bitly) | Static codes free, no account; dynamic = 14-day trial | Starter $9.99/mo yearly ($19.99 monthly), Advanced $18.99, Pro $49.99 | Dynamic codes (2/50/250), scan tracking, bulk CSV (100/500), API (3k/10k req), users |
| Flowcode | 2 codes, 500 scans analytics | Pro Plus $25/mo yearly; Growth $250/mo | Dynamic codes, landing pages, CRM/API at top tier |
| Unitag | Trial only, no free plan | Silver $29/mo, Gold $59, Platinum $119 | Unlimited codes/scans, analytics history, bulk batches, GS1 Digital Link, API add-on |
| TEC-IT (barcode side) | TCloud free 50 credits/mo | TCloud Small €16.58/mo (500 credits) → Large €416.58; Barcode Studio Lite $93/yr, Pro $310/yr per workstation | Credits per barcode/label, vector export, batch, 100+ symbologies |
| Shopify barcode generator | Free | — | Email-gated download; lead-gen for Shopify, not a product |

Read: static generation is free everywhere — charging for it is dead. The money is dynamic/editable codes, tracking, bulk, branding, API, and print/label workflows. TEC-IT proves businesses pay real money for batch + label output. Shopify proves the SEO value (they run a free generator purely as a funnel, and still gate the download behind email — an opening for "no email, instant download").

SEO landscape, qualitatively: "qr code generator" and "barcode generator" are enormous, incumbent-dominated terms — not winnable head-on at launch. The winnable long tail is use-case pages: "wifi qr code generator," "vcard qr code," "ean-13 barcode generator," "code 128 generator," "bulk barcode generator," "avery label barcode sheet," "sgtin-96 calculator." Each landing page embeds the same tool preset to that type. That's the page structure below.

## 5. MVP scope

**In:**
- One-box generator: auto-detect content, live preview, format strip (same content in each relevant symbology, labeled by use case), per-format validation messages.
- Symbologies: QR, Code 128, EAN-13, UPC-A, EAN-8, UPC-E, Code 39, ITF, GS1-128, Data Matrix, PDF417, Aztec, ISBN.
- Templates: URL/text, Wi-Fi, vCard, calendar event, email, SMS, phone, location.
- QR options: size, error-correction level, margin, colors (with contrast warning), logo-in-center (free — it's the shareable wow; gate frames/library instead).
- Downloads: PNG (multiple sizes, 300 DPI option), SVG, PDF (single code), copy-to-clipboard image, print view.
- Bulk: paste list or drop CSV (up to ~500 rows client-side), generate all, download ZIP of PNG/SVG or a printable label sheet. Free cap 50; above that is the first pro gate. (Client-side ZIP via a small bundled zip writer; 500 small PNGs is fine in-browser.)
- Label sheets: Avery templates (5160 address, 5163 shipping, 22806 square QR, round 22817) with print CSS at exact dimensions, start-position offset for partially used sheets.
- Local history: recent codes in localStorage, re-download, delete. No account.
- SEO landing pages per generator type/use case, each embedding the tool preset; FAQ + "which code do I need" guidance content per page.
- Privacy as the headline: "Your codes are generated in your browser. Nothing is uploaded." Verifiable, true, and a real differentiator vs email-gated/server-side tools. Especially pointed for Wi-Fi passwords and vCards.

**Out (explicitly):**
- Dynamic/editable QR + scan tracking (phase two, needs backend).
- Accounts, sync, teams.
- EMVCo payment QR, GS1 Digital Link resolver.
- RFID/EPC (phase 1.5).
- Barcode *scanning*/decoding.
- Design frames/templates gallery beyond logo + color.
- API (phase two; the generator core being pure JS makes it a thin wrapper later).

**Tech:** static site, vanilla JS, GitHub Pages under 718labs, same pattern as the Grids. bwip-js tree-shaken bundle self-hosted. Responsive, phone-first (people generate Wi-Fi codes standing in their kitchen). PWA/offline is a cheap add and a good story ("works offline, nothing leaves your device"). No analytics that phone home with content; if any, aggregate page counts only.

## 6. Monetization path

- **Free forever:** unlimited single codes, all symbologies, all templates, PNG/SVG/PDF, bulk up to 50, label sheets basic. This is distribution; don't cripple it.
- **Pro ($6/mo or $49/yr, undercutting the $9.99–$25 anchors):** bulk to 5,000 + CSV column mapping, all label templates + custom label size, saved code library with sync, branded QR frames/logo library, batch EPC serial export (when EPC lands), priority symbologies if any held back.
- **Phase two — dynamic QR:** redirect service + scan analytics. This is where incumbent money is ($9.99/mo for 2 codes at Bitly is the anchor to beat: offer 10 dynamic codes at $6). Requirements: small backend (redirect + event log), custom short domain, abuse handling (phishing links — need blocklist checks, report flow, takedown), uptime commitment (printed codes die if the service dies — trust is the product; offer export/redirect-handover). Do not start this until free traffic proves demand.
- **API tier:** per-request pricing for developers (bulk generation, label PDFs). The pure-JS core ports to a serverless function directly.
- **Ads:** only if traffic is large and pro conversion is weak; ads on a tool page hurt the speed/clean story. Prefer affiliate (label stock, printers) in label-sheet flow — contextual, not annoying.

## 7. Risks

- **SEO incumbency:** head terms are owned. Mitigation is long-tail pages + speed + privacy angle + being genuinely better UX. Expect slow organic ramp; this is a compounding asset, not a launch spike.
- **GS1/trademark:** generating an EAN/UPC *image* is fine; implying the number is registered or sellable is not. Retail GTINs must be licensed from GS1 (single GTIN $30, prefixes from $250 + annual renewal). UI copy must say: "This draws a barcode for a number you already own. It does not issue product numbers," with a link to GS1. Never auto-generate "random UPCs" presented as usable. Same care for ISBN (publisher prefix) and SSCC/EPC (company prefix).
- **Abuse:** static codes can't be policed (and shouldn't be — client-side). Dynamic phase two inherits phishing risk; budget for blocklists and takedown from day one of that phase.
- **Print accuracy:** label sheets live or die on exact dimensions; printer scaling ("fit to page") ruins alignment. Include a calibration/test-print step and explicit "print at 100%" instructions. Barcodes need quiet zones and minimum sizes to scan — enforce/warn in UI (X-dimension, contrast ratio for colored QR).
- **Accessibility:** full keyboard operation, labels on every control, the generated code gets a text alternative describing its content; color choices checked for scan contrast, not just aesthetics.

## 8. Build order and effort

Rough effort in focused sessions (the Grid sites are the calibration):

1. **Core generator** — input, auto-detect, format strip, validation, downloads. *2–3 sessions.* This alone is a shippable tool.
2. **Templates** — Wi-Fi, vCard, event, contact actions. *1 session.*
3. **QR styling** — color, logo, margin, error level, contrast warnings. *1 session.*
4. **Bulk + ZIP + label sheets** — CSV parse, batch render, Avery print CSS, calibration. *2 sessions.* (First pro gate lives here.)
5. **SEO landing pages** — templated pages per type/use case with guidance content. *1–2 sessions*, then ongoing content.
6. **History, PWA, polish, accessibility pass.** *1 session.*
7. **Phase 1.5: EPC/RFID calculator + serial-range export.** *1 session.*
8. **Phase two (separate decision): dynamic QR backend + accounts + billing.** *Weeks, plus ongoing ops/abuse burden. Only on proven demand.*

Total MVP: roughly 8–10 sessions to a complete free tool with bulk/label pro gates stubbed or live.

## Name

**Scansmith** — chosen by Akito Dec 19, 2026 (Scan + smith; deliberately not a "Grid" name — this is a public utility, not part of the learning suite). Repo/path: `718labs.github.io/scansmith/`. Tagline direction: "Every code, generated in your browser. Nothing uploaded."

## Locked decisions (Dec 19, 2026)

1. **Name:** Scansmith.
2. **Logo-in-QR:** free. Gate frames/logo library in Pro instead.
3. **Bulk free cap:** 50 codes; Pro to 5,000.
4. **RFID/EPC:** phase 1.5, after core generator.
5. **Pro pricing:** $6/month or $49/year.
6. **Dynamic QR:** phase two, gated on traffic proof. Not in MVP.
7. **Build timing:** spec finalized, build not yet started — Akito decides when.
