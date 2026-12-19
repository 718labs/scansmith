/* Scansmith tests — node test.js */
'use strict';
const assert = require('assert');
const L = require('./lib.js');
global.window = global;
require('./bwip-bundle.js'); // the exact bundle shipped to browsers
const bwip = window.Bwip;

let n = 0;
const ok = (cond, msg) => { assert(cond, msg); n++; };

/* check digits */
ok(L.validate('ean13', '590123412345').text === '5901234123457', 'ean13 compute');
ok(L.validate('ean13', '5901234123457').ok, 'ean13 verify');
ok(!L.validate('ean13', '5901234123450').ok, 'ean13 reject bad check');
ok(/should be 7/.test(L.validate('ean13', '5901234123450').error), 'ean13 names correct digit');
ok(L.validate('upca', '01234567890').text === '012345678905', 'upca compute');
ok(L.validate('ean8', '9638507').text === '96385074', 'ean8 compute');
ok(L.validate('isbn', '978316148410').text === '9783161484100', 'isbn13 compute');
ok(L.validate('isbn', '030640615').text === '0306406152', 'isbn10 compute');
ok(/needs 12 or 13 digits — you entered 11/.test(L.validate('ean13', '12345678901').error), 'specific length error');
ok(!L.validate('ean13', '59012341234a').ok, 'ean13 letters rejected');

/* other validation */
ok(L.validate('code39', 'abc-123').text === 'ABC-123', 'code39 uppercase');
ok(!L.validate('code39', 'abc@123').ok, 'code39 charset');
ok(L.validate('interleaved2of5', '12345').text === '012345', 'itf pad');
ok(L.validate('gs1-128', '(01)09506000134352(17)251231(10)LOT42').ok, 'gs1 ok');
ok(!L.validate('gs1-128', '09506000134352').ok, 'gs1 needs AI');
ok(!L.validate('code128', 'café').ok, 'code128 ascii only');
ok(/dense/.test(L.validate('qrcode', 'x'.repeat(600)).note), 'qr density warn');

/* detection + relevance */
ok(L.relevantFormats('https://example.com')[0] === 'qrcode', 'url -> qr first');
ok(L.relevantFormats('5901234123457')[0] === 'ean13', '13 digits -> ean13 first');
ok(L.relevantFormats('(01)09506000134352')[0] === 'gs1-128', 'gs1 first');
ok(L.detectKind('www.example.com') === 'url', 'detect url');

/* payloads */
ok(L.wifiPayload({ ssid: 'Home;Net', password: 'p:a"s\\s', security: 'WPA' }) ===
  'WIFI:T:WPA;S:Home\\;Net;P:p\\:a\\"s\\\\s;;', 'wifi escaping');
ok(L.wifiPayload({ ssid: 'Guest', security: 'nopass' }) === 'WIFI:T:nopass;S:Guest;;', 'wifi open');
ok(L.wifiPayload({ ssid: 'H', password: 'x', security: 'WPA', hidden: true }).includes('H:true'), 'wifi hidden');
const vc = L.vcardPayload({ name: 'Ada Lovelace', phone: '+1 555 0100', email: 'ada@example.com' });
ok(vc.startsWith('BEGIN:VCARD\r\nVERSION:3.0') && vc.includes('FN:Ada Lovelace') && vc.endsWith('END:VCARD'), 'vcard shape');
const ev = L.eventPayload({ title: 'Dinner, with; friends', start: '2026-12-25T18:00:00Z', end: '2026-12-25T20:00:00Z' });
ok(ev.includes('SUMMARY:Dinner\\, with\\; friends') && ev.includes('DTSTART:20261225T180000Z'), 'event payload');
ok(L.paymentPayload({ service: 'paypal', handle: 'akito', amount: '25' }) === 'https://paypal.me/akito/25', 'paypal link');
ok(L.paymentPayload({ service: 'cashapp', handle: '$akito' }) === 'https://cash.app/$akito', 'cashapp link');

/* CSV / bulk */
ok(L.parseCSV('a,"b,c"\n"d""e",f').length === 2, 'csv quoting');
const bulk = L.parseBulk('value,label\nSKU-1,Blue\nSKU-2,Red\n');
ok(bulk.length === 2 && bulk[0].label === 'Blue', 'bulk header skip');
ok(L.parseBulk('SKU-1\nSKU-2').length === 2, 'bulk plain list');

/* contrast */
ok(L.contrastRatio('#000000', '#ffffff') > 20, 'contrast bw');
ok(L.contrastRatio('#777777', '#888888') < 2, 'contrast low');

/* zip + png dpi */
const zip = L.makeZip([{ name: 'a.txt', data: new TextEncoder().encode('hello') }]);
ok(zip[0] === 0x50 && zip[1] === 0x4b, 'zip magic');
ok(L.crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'crc32 known value');
const fakePng = new Uint8Array(33 + 12);
fakePng.set([0x89, 0x50, 0x4e, 0x47], 0);
const withDpi = L.pngSetDpi(fakePng, 300);
ok(withDpi.length === fakePng.length + 21, 'phys chunk inserted');
ok(String.fromCharCode(...withDpi.slice(37, 41)) === 'pHYs', 'phys type');

/* render smoke: every symbology produces SVG */
const samples = {
  qrcode: 'https://example.com', code128: 'SKU-1001', ean13: '5901234123457',
  upca: '012345678905', ean8: '96385074', upce: '0123456', code39: 'ABC-123',
  interleaved2of5: '123456', 'gs1-128': '(01)09506000134352(17)251231(10)LOT42',
  datamatrix: 'PART-8842', pdf417: 'HELLO WORLD', azteccode: 'TICKET-42',
  isbn: '978-3-16-148410-0',
};
for (const [bcid, text] of Object.entries(samples)) {
  const v = L.validate(bcid, text);
  ok(v.ok, 'validate sample ' + bcid);
  const svg = bwip.toSVG({ bcid: v.renderAs || bcid, text: v.renderText || v.text, includetext: true });
  ok(svg.startsWith('<svg') && svg.length > 200, 'render ' + bcid);
  /* Regression (Dec 19, 2026): bundle SVG is viewBox-only; without explicit
     width/height it collapses invisibly in flex containers (Safari).
     Every code the app shows must carry explicit dimensions. */
  const sized = L.sizeSvg(svg);
  const m = /<svg width="([\d.]+)" height="([\d.]+)"/.exec(sized);
  ok(m && parseFloat(m[1]) > 0 && parseFloat(m[2]) > 0, 'explicit svg size ' + bcid);
}
ok(L.sizeSvg('<svg viewBox="0 0 10 20"></svg>') === '<svg width="10" height="20" viewBox="0 0 10 20"></svg>', 'sizeSvg stamps viewBox dims');
/* app must route renders through sizeSvg, CSS must not rely on intrinsic size */
const fs = require('fs');
ok(fs.readFileSync(__dirname + '/app.js', 'utf8').includes('L.sizeSvg(window.Bwip.toSVG'), 'app sizes rendered svg');
const css = fs.readFileSync(__dirname + '/style.css', 'utf8');
ok(/\.preview-code svg\{width:/.test(css), 'preview svg explicit css width');
ok(/\.format-card \.fc-code svg\{width:/.test(css), 'strip svg explicit css width');

/* UX clarity (Dec 19, 2026): first visit must never show a dead box */
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const app = fs.readFileSync(__dirname + '/app.js', 'utf8');
ok(html.includes('What are you making?'), 'chips labeled');
ok(html.includes('data-example="wifi"'), 'one-tap examples present');
ok(html.includes('Download your code'), 'download section labeled');
ok(app.includes('showingExample'), 'prefilled example is labeled as example');
ok(app.includes("state.template === 'text'"), 'seo text pages prefill example too');
ok(!html.includes('repeating-conic-gradient'), 'no checkerboard preview bg');

// Update forcing: returning visitors must not stay on a stale cache.
const sw = fs.readFileSync(__dirname + '/sw.js', 'utf8');
ok(sw.includes('skipWaiting'), 'sw skipWaiting');
ok(sw.includes('clients.claim'), 'sw clients.claim');
ok(sw.includes('caches.delete'), 'sw deletes old caches');
ok(sw.includes("mode === 'navigate'"), 'sw pages network-first');
ok(app.includes('reg.update()'), 'registration update check on load');
ok(app.includes('controllerchange'), 'reload once when new sw takes over');

console.log('All ' + n + ' Scansmith checks passed.');
