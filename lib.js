/* Scansmith core logic — pure functions, no DOM. Works in browser + Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ScanLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- check digits ---------- */
  // EAN/UPC family: weights alternate 3,1 from the right (excluding check digit)
  function mod10Check(digits) {
    let sum = 0;
    for (let i = digits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) {
      sum += (digits.charCodeAt(i) - 48) * w;
    }
    return String((10 - (sum % 10)) % 10);
  }
  function isbn13Check(digits12) { return mod10Check(digits12); }
  function isbn10Check(digits9) {
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (digits9.charCodeAt(i) - 48) * (10 - i);
    const r = (11 - (sum % 11)) % 11;
    return r === 10 ? 'X' : String(r);
  }

  const FORMATS = {
    qrcode:   { name: 'QR Code',        use: 'Links, Wi-Fi, menus, payments', kind: '2d' },
    code128:  { name: 'Code 128',       use: 'Internal SKUs, shipping, inventory', kind: '1d' },
    ean13:    { name: 'EAN-13',         use: 'Retail products (global)', kind: '1d', gs1: true },
    upca:     { name: 'UPC-A',          use: 'Retail products (US/Canada)', kind: '1d', gs1: true },
    ean8:     { name: 'EAN-8',          use: 'Small packaging', kind: '1d', gs1: true },
    upce:     { name: 'UPC-E',          use: 'Small packaging (US)', kind: '1d', gs1: true },
    code39:   { name: 'Code 39',        use: 'Asset tags, legacy inventory', kind: '1d' },
    interleaved2of5: { name: 'ITF',     use: 'Cartons, warehouse', kind: '1d' },
    'gs1-128':{ name: 'GS1-128',        use: 'Logistics, SSCC, expiry/lot', kind: '1d', gs1: true },
    datamatrix:{ name: 'Data Matrix',   use: 'Small parts, electronics, pharma', kind: '2d' },
    pdf417:   { name: 'PDF417',         use: 'ID cards, boarding passes, shipping labels', kind: '2d' },
    azteccode:{ name: 'Aztec',          use: 'Transport tickets', kind: '2d' },
    isbn:     { name: 'ISBN',           use: 'Books and periodicals', kind: '1d', gs1: true },
  };

  function digitFormat(text, fullLen, label) {
    const d = text.replace(/[\s-]/g, '');
    if (!/^\d+$/.test(d)) return { ok: false, error: label + ' is digits only — remove letters and symbols.' };
    if (d.length === fullLen - 1) {
      const c = mod10Check(d);
      return { ok: true, text: d + c, note: 'Check digit ' + c + ' computed and added.' };
    }
    if (d.length === fullLen) {
      const expect = mod10Check(d.slice(0, -1));
      if (expect !== d[d.length - 1])
        return { ok: false, error: 'Check digit should be ' + expect + ', not ' + d[d.length - 1] + '. Fix the number, or drop the last digit and we will compute it.' };
      return { ok: true, text: d, note: 'Check digit verified.' };
    }
    return { ok: false, error: label + ' needs ' + (fullLen - 1) + ' or ' + fullLen + ' digits — you entered ' + d.length + '.' };
  }

  /* validate(format, rawText) -> {ok, text, note} | {ok:false, error} */
  function validate(format, raw) {
    const text = (raw == null ? '' : String(raw)).trim();
    if (!text) return { ok: false, error: 'Type something first.' };
    switch (format) {
      case 'qrcode':
        if (text.length > 2000) return { ok: false, error: 'Too much text for one QR code (' + text.length + ' characters). Shorten it or link to a page instead.' };
        return { ok: true, text, note: text.length > 500 ? 'Long content makes a dense code that is harder to scan. Consider a short link.' : '' };
      case 'code128':
        if (/[^\x00-\x7F]/.test(text)) return { ok: false, error: 'Code 128 holds plain ASCII only. For accents or other scripts, use QR or Data Matrix.' };
        return { ok: true, text };
      case 'ean13': return digitFormat(text, 13, 'EAN-13');
      case 'upca':  return digitFormat(text, 12, 'UPC-A');
      case 'ean8':  return digitFormat(text, 8, 'EAN-8');
      case 'upce': {
        const d = text.replace(/[\s-]/g, '');
        if (!/^\d+$/.test(d)) return { ok: false, error: 'UPC-E is digits only.' };
        if (d.length === 6) return { ok: true, text: '0' + d, note: 'Number-system digit 0 added. The check digit is drawn from the expanded UPC-A.' };
        if (d.length === 7) return { ok: true, text: d };
        if (d.length === 8) return { ok: true, text: d.slice(0, 7), note: 'Check digit dropped — it is recomputed when drawn.' };
        return { ok: false, error: 'UPC-E needs 6 to 8 digits — you entered ' + d.length + '.' };
      }
      case 'code39': {
        const up = text.toUpperCase();
        if (!/^[0-9A-Z\-.$\/+% ]+$/.test(up))
          return { ok: false, error: 'Code 39 allows A–Z, 0–9 and - . $ / + % and space only.' };
        return { ok: true, text: up, note: up !== text ? 'Converted to uppercase — Code 39 has no lowercase.' : '' };
      }
      case 'interleaved2of5': {
        const d = text.replace(/[\s-]/g, '');
        if (!/^\d+$/.test(d)) return { ok: false, error: 'ITF is digits only.' };
        if (d.length % 2 === 1) return { ok: true, text: '0' + d, note: 'Leading zero added — ITF needs an even count of digits.' };
        return { ok: true, text: d };
      }
      case 'gs1-128': {
        if (!/^\(\d{2,4}\)/.test(text))
          return { ok: false, error: 'GS1-128 starts with an Application Identifier in parentheses, like (01)09506000134352(17)251231(10)LOT42.' };
        if (/[^\x20-\x7E]/.test(text)) return { ok: false, error: 'GS1-128 holds plain ASCII only.' };
        return { ok: true, text };
      }
      case 'datamatrix':
      case 'azteccode':
        if (text.length > 1500) return { ok: false, error: 'Too much text for this format. Shorten it or use QR.' };
        return { ok: true, text };
      case 'pdf417':
        if (text.length > 1800) return { ok: false, error: 'Too much text for PDF417. Shorten it.' };
        return { ok: true, text };
      case 'isbn': {
        const d = text.replace(/[\s-]/g, '').toUpperCase();
        if (/^\d{12}$/.test(d)) { const full = d + isbn13Check(d); return { ok: true, text: full, renderAs: 'ean13', note: 'ISBN-13 check digit computed and added.' }; }
        if (/^\d{13}$/.test(d)) {
          if (isbn13Check(d.slice(0, 12)) !== d[12]) return { ok: false, error: 'ISBN check digit should be ' + isbn13Check(d.slice(0, 12)) + '.' };
          return { ok: true, text: d, renderAs: 'ean13', note: 'Check digit verified.' };
        }
        if (/^\d{9}$/.test(d)) { const core = '978' + d; return { ok: true, text: d + isbn10Check(d), renderAs: 'ean13', renderText: core + isbn13Check(core), note: 'ISBN-10 check digit added; drawn as its 978 ISBN-13 barcode.' }; }
        if (/^\d{9}[\dX]$/.test(d)) {
          if (isbn10Check(d.slice(0, 9)) !== d[9]) return { ok: false, error: 'ISBN check digit should be ' + isbn10Check(d.slice(0, 9)) + '.' };
          const core = '978' + d.slice(0, 9);
          return { ok: true, text: d, renderAs: 'ean13', renderText: core + isbn13Check(core), note: 'Check digit verified; drawn as its 978 ISBN-13 barcode.' };
        }
        return { ok: false, error: 'ISBN needs 9, 10, 12 or 13 digits (hyphens are fine) — you entered ' + d.length + ' characters.' };
      }
      default: return { ok: false, error: 'Unknown format.' };
    }
  }

  /* Which formats make sense for this content, best first. */
  function relevantFormats(raw) {
    const text = (raw || '').trim();
    const digits = text.replace(/[\s-]/g, '');
    const all = Object.keys(FORMATS);
    if (!text) return ['qrcode', 'code128', 'ean13', 'datamatrix'];
    const score = {};
    all.forEach(f => { score[f] = validate(f, text).ok ? 1 : -10; });
    if (/^(https?:\/\/|www\.)/i.test(text) || /^(WIFI:|BEGIN:|mailto:|tel:|sms:|geo:)/i.test(text)) score.qrcode += 10;
    if (/^\d{12,13}$/.test(digits)) { score.ean13 += 10; score.upca += 9; }
    if (/^\d{11}$/.test(digits)) score.upca += 10;
    if (/^\d{7,8}$/.test(digits)) { score.ean8 += 9; score.upce += 8; }
    if (/^97[89][\d-]{10,}$/.test(text)) score.isbn += 12;
    if (/^\(\d{2,4}\)/.test(text)) score['gs1-128'] += 12;
    if (/^[A-Z0-9][A-Z0-9\-._]*$/i.test(text) && !/\s/.test(text) && text.length <= 40) score.code128 += 6;
    if (/^\d+$/.test(digits)) score.interleaved2of5 += 4;
    score.qrcode += 3; score.datamatrix += 2;
    return all.filter(f => score[f] > -10).sort((a, b) => score[b] - score[a]);
  }

  function detectKind(raw) {
    const t = (raw || '').trim();
    if (!t) return 'empty';
    if (/^(https?:\/\/|www\.)/i.test(t)) return 'url';
    if (/^WIFI:/i.test(t)) return 'wifi';
    if (/^BEGIN:VCARD/i.test(t)) return 'vcard';
    if (/^\d[\d\s-]*$/.test(t)) return 'number';
    if (/^\(\d{2,4}\)/.test(t)) return 'gs1';
    return 'text';
  }

  /* ---------- template payloads ---------- */
  function escWifi(s) { return String(s || '').replace(/([\\;,:"])/g, '\\$1'); }
  function wifiPayload(o) {
    const type = o.security || 'WPA';
    let p = 'WIFI:T:' + type + ';S:' + escWifi(o.ssid) + ';';
    if (type !== 'nopass') p += 'P:' + escWifi(o.password) + ';';
    if (o.hidden) p += 'H:true;';
    return p + ';';
  }
  function escVcard(s) {
    return String(s == null ? '' : s).trim()
      .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }
  /* Fold a content line at 75 octets (RFC 2426), counting UTF-8 bytes and
     never splitting a multi-byte character. Continuation lines start with
     one space, so they carry at most 74 octets of content. */
  function foldLine(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const parts = [];
    let cur = '', curBytes = 0, limit = 75;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (curBytes + b > limit) { parts.push(cur); cur = ''; curBytes = 0; limit = 74; }
      cur += ch; curBytes += b;
    }
    if (cur) parts.push(cur);
    return parts.join('\r\n ');
  }
  /* Split a display name into vCard N components:
     family;given;additional;prefix;suffix. Handles common honorifics and
     suffixes; FN keeps the name exactly as typed. */
  function splitName(name) {
    const clean = String(name || '').trim().replace(/\s+/g, ' ');
    const out = { family: '', given: '', additional: '', prefix: '', suffix: '' };
    if (!clean) return out;
    let tokens = clean.split(' ');
    const prefixes = ['dr', 'mr', 'mrs', 'ms', 'miss', 'prof'];
    const suffixes = ['jr', 'sr', 'ii', 'iii', 'iv', 'phd', 'md', 'esq', 'dds'];
    const bare = t => t.toLowerCase().replace(/\.$/, '');
    if (tokens.length > 1 && prefixes.includes(bare(tokens[0]))) out.prefix = tokens.shift();
    if (tokens.length > 1 && suffixes.includes(bare(tokens[tokens.length - 1])))
      out.suffix = tokens.pop().replace(/,$/, '');
    if (tokens.length === 1) out.given = tokens[0];
    else if (tokens.length >= 2) {
      out.given = tokens[0];
      out.family = tokens[tokens.length - 1];
      out.additional = tokens.slice(1, -1).join(' ');
    }
    return out;
  }
  /* Contact card (vCard 3.0) — the scan-to-save standard iOS and Android
     cameras recognize. Every field is optional; empty fields are omitted.
     Social/profile links use Apple-style grouped labels (itemN.URL +
     itemN.X-ABLabel): iOS shows the label, Android keeps the URL. */
  function vcardPayload(o) {
    o = o || {};
    const has = v => String(v == null ? '' : v).trim() !== '';
    const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    if (has(o.name)) {
      lines.push('FN:' + escVcard(o.name));
      const n = splitName(o.name);
      lines.push('N:' + [n.family, n.given, n.additional, n.prefix, n.suffix].map(escVcard).join(';'));
    }
    if (has(o.org)) lines.push('ORG:' + escVcard(o.org));
    if (has(o.title)) lines.push('TITLE:' + escVcard(o.title));
    if (has(o.phone)) lines.push('TEL;TYPE=CELL:' + escVcard(o.phone));
    if (has(o.phoneWork)) lines.push('TEL;TYPE=WORK:' + escVcard(o.phoneWork));
    if (has(o.email)) lines.push('EMAIL;TYPE=WORK:' + escVcard(o.email));
    if (has(o.url)) lines.push('URL;TYPE=WORK:' + escVcard(o.url));
    const socials = [];
    if (has(o.linkedin)) socials.push({ label: 'LinkedIn', url: o.linkedin });
    if (Array.isArray(o.socials)) o.socials.forEach(s => { if (s && has(s.url)) socials.push(s); });
    if (has(o.socialUrl)) socials.push({ label: has(o.socialLabel) ? o.socialLabel : 'Profile', url: o.socialUrl });
    socials.forEach((s, i) => {
      const g = 'item' + (i + 1);
      lines.push(g + '.URL:' + escVcard(s.url));
      lines.push(g + '.X-ABLabel:' + escVcard(s.label || 'Profile'));
    });
    if ([o.street, o.city, o.state, o.zip, o.country].some(has)) {
      // ADR components: PO box;extended;street;city;state;ZIP;country
      lines.push('ADR;TYPE=WORK:;;' + [o.street, o.city, o.state, o.zip, o.country].map(escVcard).join(';'));
    }
    if (has(o.note)) lines.push('NOTE:' + escVcard(o.note));
    lines.push('END:VCARD');
    return lines.map(foldLine).join('\r\n');
  }
  /* How dense will this payload print as a QR at business-card size?
     Thresholds from QR byte capacity at error level M: ~415 bytes is
     version 15 (77 modules across) — comfortable at 1.1 inches.
     Past ~800 bytes (version 22+) small printed codes get hard to scan. */
  function qrDensity(text) {
    const bytes = new TextEncoder().encode(String(text || '')).length;
    const level = bytes <= 450 ? 'ok' : bytes <= 800 ? 'dense' : 'very-dense';
    return { bytes, chars: String(text || '').length, level };
  }
  /* Avery business-card sheets: 3.5" x 2" cards, 2 across, 5 down.
     8371 (matte white) and 8871 share the same geometry. */
  const CARD_SHEETS = {
    '8371': { label: 'Avery 8371 / 8871 — business cards, 3.5\u2033 \u00d7 2\u2033, 10/sheet',
      cols: 2, rows: 5, w: 3.5, h: 2, top: 0.5, left: 0.75, gapX: 0, gapY: 0 },
  };
  function escIcs(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function icsDate(d) { // Date -> 20261219T150000Z
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }
  function eventPayload(o) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scansmith//EN', 'BEGIN:VEVENT'];
    lines.push('UID:' + (o.uid || 'scansmith-' + Date.now() + '@scansmith'));
    lines.push('DTSTAMP:' + icsDate(new Date()));
    if (o.start) lines.push('DTSTART:' + icsDate(new Date(o.start)));
    if (o.end) lines.push('DTEND:' + icsDate(new Date(o.end)));
    if (o.title) lines.push('SUMMARY:' + escIcs(o.title));
    if (o.location) lines.push('LOCATION:' + escIcs(o.location));
    if (o.description) lines.push('DESCRIPTION:' + escIcs(o.description));
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return lines.map(foldLine).join('\r\n');
  }
  function paymentPayload(o) {
    const handle = String(o.handle || '').trim().replace(/^[@$]/, '');
    const amt = o.amount ? String(o.amount).replace(/[^0-9.]/g, '') : '';
    if (!handle) return '';
    if (o.service === 'paypal') return 'https://paypal.me/' + encodeURIComponent(handle) + (amt ? '/' + amt : '');
    if (o.service === 'venmo') return 'https://venmo.com/' + encodeURIComponent(handle) + (amt ? '?txn=pay&amount=' + amt : '');
    if (o.service === 'cashapp') return 'https://cash.app/$' + encodeURIComponent(handle) + (amt ? '/' + amt : '');
    return '';
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  }
  /* Bulk input: one code per line, or CSV with optional label column.
     Returns [{value, label}] — header row auto-skipped if it names columns. */
  function parseBulk(text) {
    const rows = parseCSV(text);
    if (!rows.length) return [];
    let start = 0;
    const head = rows[0].map(c => c.trim().toLowerCase());
    if (head.some(h => ['value', 'code', 'text', 'url', 'sku', 'label', 'name'].includes(h))) start = 1;
    const out = [];
    for (let i = start; i < rows.length; i++) {
      const value = (rows[i][0] || '').trim();
      if (!value) continue;
      out.push({ value, label: (rows[i][1] || '').trim() });
    }
    return out;
  }

  /* ---------- contrast ---------- */
  function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255);
  }
  function contrastRatio(a, b) {
    const l1 = luminance(a), l2 = luminance(b);
    const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  /* ---------- ZIP (store-only) ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  /* files: [{name, data:Uint8Array}] -> Uint8Array zip */
  function makeZip(files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const u16 = v => new Uint8Array([v & 255, v >> 8 & 255]);
    const u32 = v => new Uint8Array([v & 255, v >> 8 & 255, v >> 16 & 255, v >> 24 & 255]);
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const local = [u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(size), u32(size), u16(name.length), u16(0), name, f.data];
      local.forEach(c => chunks.push(c));
      central.push([u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(size), u32(size), u16(name.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(offset), name]);
      offset += local.reduce((a, c) => a + c.length, 0);
    }
    let centralSize = 0;
    central.forEach(parts => parts.forEach(c => { chunks.push(c); centralSize += c.length; }));
    chunks.push(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(centralSize), u32(offset), u16(0));
    const total = chunks.reduce((a, c) => a + c.length, 0);
    const out = new Uint8Array(total);
    let pos = 0;
    chunks.forEach(c => { out.set(c, pos); pos += c.length; });
    return out;
  }

  /* Insert/replace pHYs chunk in PNG bytes so print size is honest. */
  function pngSetDpi(png, dpi) {
    const ppm = Math.round(dpi / 0.0254);
    const data = new Uint8Array(9);
    const dv = new DataView(data.buffer);
    dv.setUint32(0, ppm); dv.setUint32(4, ppm); data[8] = 1;
    const type = new TextEncoder().encode('pHYs');
    const chunk = new Uint8Array(4 + 4 + 9 + 4);
    const cdv = new DataView(chunk.buffer);
    cdv.setUint32(0, 9); chunk.set(type, 4); chunk.set(data, 8);
    cdv.setUint32(17, crc32(chunk.slice(4, 17)));
    // splice after IHDR (8 sig + 25 IHDR chunk)
    const head = png.slice(0, 33), tail = png.slice(33);
    const out = new Uint8Array(head.length + chunk.length + tail.length);
    out.set(head); out.set(chunk, head.length); out.set(tail, head.length + chunk.length);
    return out;
  }

  const AVERY = {
    '5160':  { label: 'Avery 5160 — address, 2⅝″ × 1″, 30/sheet', cols: 3, rows: 10, w: 2.625, h: 1,     top: 0.5,  left: 0.1875, gapX: 0.125, gapY: 0, round: false },
    '5163':  { label: 'Avery 5163 — shipping, 4″ × 2″, 10/sheet',  cols: 2, rows: 5,  w: 4,     h: 2,     top: 0.5,  left: 0.15625, gapX: 0.1875, gapY: 0, round: false },
    '22806': { label: 'Avery 22806 — square, 2″ × 2″, 12/sheet',   cols: 3, rows: 4,  w: 2,     h: 2,     top: 0.625, left: 0.625, gapX: 0.25, gapY: 0.25, round: false },
    '22817': { label: 'Avery 22817 — round, 2″, 12/sheet',         cols: 3, rows: 4,  w: 2,     h: 2,     top: 0.625, left: 0.625, gapX: 0.25, gapY: 0.25, round: true },
  };

  /* bwip bundle emits viewBox-only SVG (no width/height). Inline SVG with no
     intrinsic size collapses to 0 in flex containers in some browsers
     (Safari especially) — the preview box looked empty even though the code
     was generated. Stamp explicit dimensions from the viewBox. */
  function sizeSvg(svg) {
    const m = /<svg viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    if (!m || /<svg[^>]*\swidth=/.test(svg)) return svg;
    return svg.replace('<svg ', '<svg width="' + m[1] + '" height="' + m[2] + '" ');
  }

  return { FORMATS, validate, relevantFormats, detectKind, mod10Check, sizeSvg,
    wifiPayload, vcardPayload, splitName, foldLine, qrDensity, CARD_SHEETS,
    eventPayload, paymentPayload, escWifi,
    parseCSV, parseBulk, contrastRatio, crc32, makeZip, pngSetDpi, AVERY };
});
