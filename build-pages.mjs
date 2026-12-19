/* Generates SEO landing pages from index.html. Run: node build-pages.mjs */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(root + '/index.html', 'utf8');

const PAGES = [
  { slug: 'qr-code-generator', title: 'QR Code Generator — Free, No Sign-Up | Scansmith',
    h1: 'QR code generator', preset: { format: 'qrcode' },
    guide: `<h2>Make a QR code in seconds</h2>
<p>Paste a link, type text, or pick a template above — Wi-Fi, contact card, calendar event, payment link. The code updates as you type. Download PNG for screens, SVG for print and design tools, or PDF for a one-page handout. Add your logo in the center for free; error correction rises automatically so the code still scans.</p>
<p>Static QR codes never expire and never phone home. What you encode is what scanners read, forever. Generators that charge monthly for a plain link code are selling you a redirect you do not need.</p>` },
  { slug: 'wifi-qr-code-generator', title: 'Wi-Fi QR Code Generator — Guests Join Without Typing | Scansmith',
    h1: 'Wi-Fi QR code generator', preset: { template: 'wifi', format: 'qrcode' },
    guide: `<h2>Guests scan, guests are online</h2>
<p>Enter your network name and password above, print the code, and put it where guests can see it — fridge, entryway, table tent. Phone cameras recognize Wi-Fi codes and offer to join; nobody types a 16-character password on a TV remote keyboard again.</p>
<p>Two things worth knowing. Anyone who scans the code can read the password, so a separate guest network is safer than your main one. And the password is encoded on this device only — Scansmith generates the code in your browser and uploads nothing, which matters more for this code than any other.</p>` },
  { slug: 'barcode-generator', title: 'Barcode Generator — EAN, UPC, Code 128 & More | Scansmith',
    h1: 'Barcode generator', preset: { format: 'code128', sample: 'SKU-1001' },
    guide: `<h2>Every barcode format that matters</h2>
<p>Type your number or SKU once and Scansmith shows it in every format that fits, labeled by where each one is used — retail shelf, warehouse carton, asset tag. Check digits are computed or verified for you, with a plain message saying which happened.</p>
<p>One honest note: this draws a barcode for a number you already own. It does not issue product numbers. Retail GTINs are licensed from GS1, and a made-up UPC will not work at a register.</p>` },
  { slug: 'ean-13-barcode-generator', title: 'EAN-13 Barcode Generator with Check Digit | Scansmith',
    h1: 'EAN-13 barcode generator', preset: { format: 'ean13', sample: '590123412345' },
    guide: `<h2>EAN-13, check digit handled</h2>
<p>Enter 12 digits and the 13th — the check digit — is computed for you. Enter all 13 and it is verified, with the correct digit named if yours is wrong. Download at 300 DPI for packaging artwork, or SVG to hand to a designer.</p>
<p>EAN-13 is the global retail standard. The number itself must be licensed from GS1; this tool draws the barcode for a number you already own and does not issue product numbers.</p>` },
  { slug: 'upc-barcode-generator', title: 'UPC-A Barcode Generator with Check Digit | Scansmith',
    h1: 'UPC barcode generator', preset: { format: 'upca', sample: '01234567890' },
    guide: `<h2>UPC-A for US and Canadian retail</h2>
<p>Enter 11 digits and the check digit is computed; enter 12 and it is verified. Small package? The format strip below also shows UPC-E, the compressed version for tiny labels.</p>
<p>The UPC number must be licensed from GS1 US. Scansmith draws the barcode for a number you already own; it does not issue product numbers, and invented UPCs will not scan at a register.</p>` },
  { slug: 'code-128-barcode-generator', title: 'Code 128 Barcode Generator for SKUs & Shipping | Scansmith',
    h1: 'Code 128 barcode generator', preset: { format: 'code128', sample: 'SKU-1001-BLUE' },
    guide: `<h2>The workhorse of inventory</h2>
<p>Code 128 holds any ASCII text — letters, digits, punctuation — in a compact symbol every warehouse and shipping scanner reads. It is the right default for internal SKUs, bin locations, asset tags and shipping labels where you control the numbering.</p>
<p>Need a batch? The bulk section below turns a pasted list or CSV into a ZIP of images or a printable Avery label sheet, up to 50 free.</p>` },
  { slug: 'data-matrix-generator', title: 'Data Matrix Generator — Small Parts & Pharma | Scansmith',
    h1: 'Data Matrix generator', preset: { format: 'datamatrix', sample: 'PART-8842-REV-C' },
    guide: `<h2>A lot of data in a few millimeters</h2>
<p>Data Matrix packs serial numbers, lot codes and URLs into a square small enough for circuit boards, vials and instrument tags, and it keeps scanning when part of the symbol is damaged. ECC 200 error correction is built in.</p>
<p>Print it at 300 DPI or as SVG so the tiny modules stay crisp; a blurry Data Matrix is an unreadable one.</p>` },
  { slug: 'pdf417-generator', title: 'PDF417 Barcode Generator — IDs & Boarding Passes | Scansmith',
    h1: 'PDF417 generator', preset: { format: 'pdf417', sample: 'BOARDING PASS DEMO' },
    guide: `<h2>The stacked barcode on IDs and passes</h2>
<p>PDF417 carries paragraphs of data — the format behind driver licenses, boarding passes and shipping labels. It reads reliably even when scuffed, which is why transport and government IDs standardized on it.</p>
<p>Keep the content as short as the job allows; density is the enemy of a clean scan.</p>` },
  { slug: 'vcard-qr-code-generator', title: 'vCard QR Code Generator — Business Card by Scan | Scansmith',
    h1: 'Contact card QR generator', preset: { template: 'vcard', format: 'qrcode' },
    guide: `<h2>A business card people save by scanning</h2>
<p>Fill in your name, company, phones, email, website, work address and profile links above — every field is optional. The code holds a standard vCard, the same format behind contact files. Point an iPhone or Android camera at it and the phone offers to save you as a contact, fields already filled in. No app to install, no account, nothing uploaded: your details are encoded in your browser.</p>
<p>Print it as a standard 3.5\u2033 \u00d7 2\u2033 business card, or a sheet of ten on Avery 8371 / 8871 card stock, straight from the template above. It also works on the back of a printed card, a conference badge, a shop window, or an email signature.</p>
<h2>Static card, honest trade-off</h2>
<p>The card lives inside the code itself, so it works offline and never expires — and it can never be edited after printing. Change your number and you print a new card. Services that charge monthly solve that by pointing the code at a page they host, which also lets them count your scans. If your details change often, that may be worth paying for. If they do not, the standard does the job free, and nobody tracks who scanned you.</p>
<p>Keep it lean: name, title, company, one or two phones, email and a link scan easily at card size. The template shows a live density readout as you type, and there is no photo field on purpose — a photo makes the code too dense to scan reliably when printed small.</p>` },
  { slug: 'bulk-barcode-generator', title: 'Bulk Barcode Generator — CSV to ZIP or Labels | Scansmith',
    h1: 'Bulk barcode generator', preset: { bulk: true, bulkFormat: 'code128',
      bulkSample: 'SKU-1001, Blue mug\nSKU-1002, Red mug\nSKU-1003, Green mug' },
    guide: `<h2>A list in, a batch out</h2>
<p>Paste one code per line or drop a CSV, with an optional second column for the printed label. Scansmith previews every code, flags the rows that need fixing, and downloads a ZIP of PNGs or SVGs — or prints straight onto Avery label sheets. Fifty codes per batch are free; Pro raises it to 5,000.</p>
<p>No credits, no per-barcode pricing, no account. The batch is generated on your device, so a 500-row inventory file never leaves your computer.</p>` },
  { slug: 'avery-label-barcode-sheet', title: 'Avery Label Barcode Sheet — Print at 100% | Scansmith',
    h1: 'Avery label barcode sheets', preset: { bulk: true, bulkFormat: 'qrcode',
      bulkSample: 'https://example.com/menu, Menu\nhttps://example.com/wifi, Wi-Fi' },
    guide: `<h2>Codes on the labels you already own</h2>
<p>Pick your Avery sheet — 5160 address, 5163 shipping, 22806 square, 22817 round — set the starting label if the sheet is partly used, and print. Exact dimensions, quiet zones respected.</p>
<p>Print at 100% scale with “fit to page” off. Run the test sheet on plain paper first and hold it over the label sheet against a window; if alignment is off, the millimeter shift controls correct it.</p>` },
];

for (const page of PAGES) {
  let html = template;
  html = html.replace(/<title>.*?<\/title>/, '<title>' + page.title + '</title>');
  html = html.replace(/<h1>.*?<\/h1>/s,
    '<h1>' + page.h1 + ',<br><span class="accent">nothing uploaded.</span></h1>');
  // relative asset paths one level down
  html = html.replace(/(href|src)="(favicon-32\.png|apple-touch-icon\.png|manifest\.webmanifest|style\.css\?v=\d+|bwip-bundle\.js\?v=\d+|lib\.js\?v=\d+|app\.js\?v=\d+)"/g, '$1="../$2"');
  html = html.replace('<a class="brand" href="./"', '<a class="brand" href="../"');
  const preset = { ...page.preset, base: '../', guide: page.guide };
  html = html.replace('<script>window.PRESET = window.PRESET || null;</script>',
    '<script>window.PRESET = ' + JSON.stringify(preset) + ';</script>');
  mkdirSync(root + '/' + page.slug, { recursive: true });
  writeFileSync(root + '/' + page.slug + '/index.html', html);
  console.log('built', page.slug);
}
