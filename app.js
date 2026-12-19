/* Scansmith app — all client-side. Nothing uploaded. */
(function () {
  'use strict';
  const L = window.ScanLib;
  const $ = id => document.getElementById(id);
  const FREE_BULK = 50;

  const TEMPLATES = [
    { id: 'text', label: 'Text / link' },
    { id: 'wifi', label: 'Wi-Fi' },
    { id: 'vcard', label: 'Contact card' },
    { id: 'event', label: 'Calendar event' },
    { id: 'email', label: 'Email' },
    { id: 'sms', label: 'Text message' },
    { id: 'phone', label: 'Phone' },
    { id: 'location', label: 'Location' },
    { id: 'payment', label: 'Payment link' },
  ];
  const FIELDS = {
    wifi: [
      ['ssid', 'Network name (SSID)', 'text', 'wide'],
      ['password', 'Password', 'text', ''],
      ['security', 'Security', 'select:WPA,WEP,SAE,nopass', ''],
      ['hidden', 'Hidden network', 'checkbox', ''],
    ],
    vcard: [
      ['name', 'Full name', 'text', 'wide', 'e.g. Ada Lovelace'],
      ['org', 'Company', 'text', '', 'e.g. Analytical Engines'],
      ['title', 'Job title', 'text', '', 'e.g. Founder'],
      ['phone', 'Mobile phone', 'text', '', '+1 718 555 1234'],
      ['phoneWork', 'Work phone', 'text', '', '+1 212 555 0100'],
      ['email', 'Email', 'text', '', 'you@company.com'],
      ['url', 'Website', 'text', '', 'https://your-site.com'],
      ['_addr', 'Work address (optional)', 'heading', 'wide'],
      ['street', 'Street', 'text', 'wide', '123 Main St, Suite 4'],
      ['city', 'City', 'text', ''], ['state', 'State', 'text', ''],
      ['zip', 'ZIP', 'text', ''], ['country', 'Country', 'text', ''],
      ['_links', 'Profile links (optional)', 'heading', 'wide'],
      ['linkedin', 'LinkedIn URL', 'text', 'wide', 'https://linkedin.com/in/you'],
      ['socialLabel', 'Other profile label', 'text', '', 'e.g. GitHub'],
      ['socialUrl', 'Other profile URL', 'text', '', 'https://github.com/you'],
      ['note', 'Short note (optional)', 'textarea', 'wide', 'e.g. Met at the spring conference'],
    ],
    event: [
      ['title', 'Event title', 'text', 'wide'], ['location', 'Location', 'text', 'wide'],
      ['start', 'Starts', 'datetime-local', ''], ['end', 'Ends', 'datetime-local', ''],
      ['description', 'Notes', 'text', 'wide'],
    ],
    email: [['to', 'Email address', 'text', 'wide'], ['subject', 'Subject', 'text', 'wide'], ['body', 'Message', 'text', 'wide']],
    sms: [['number', 'Phone number', 'text', ''], ['message', 'Message', 'text', 'wide']],
    phone: [['number', 'Phone number', 'text', 'wide']],
    location: [['lat', 'Latitude', 'text', ''], ['lng', 'Longitude', 'text', ''], ['label', 'Label (optional)', 'text', 'wide']],
    payment: [
      ['service', 'Service', 'select:paypal,venmo,cashapp', ''],
      ['handle', 'Your handle', 'text', ''], ['amount', 'Amount (optional)', 'text', ''],
    ],
  };

  const state = {
    template: 'text',
    format: 'qrcode',
    content: '',
    logoData: null,
    bulkItems: [],
  };

  /* ---------- rendering codes ---------- */
  function bwipOptions(format, text, opts) {
    opts = opts || {};
    const o = {
      bcid: format, text,
      scale: opts.scale || 3,
      includetext: L.FORMATS[format].kind === '1d',
      textxalign: 'center',
      barcolor: (opts.fg || '#111827').replace('#', ''),
      backgroundcolor: (opts.bg || '#ffffff').replace('#', ''),
      paddingwidth: opts.margin != null ? opts.margin : 4,
      paddingheight: opts.margin != null ? opts.margin : 4,
    };
    if (format === 'qrcode') o.eclevel = opts.ec || 'M';
    if (format === 'pdf417') o.eclevel = 5;
    return o;
  }
  function renderSVG(format, text, opts) {
    return L.sizeSvg(window.Bwip.toSVG(bwipOptions(format, text, opts)));
  }
  function renderValidated(format, v, opts) {
    return renderSVG(v.renderAs || format, v.renderText || v.text, opts);
  }
  function currentStyle() {
    return {
      fg: $('fgColor').value, bg: $('bgColor').value,
      ec: state.logoData ? 'H' : $('ecLevel').value,
      margin: parseInt($('marginSel').value, 10),
    };
  }

  /* ---------- main preview ---------- */
  let lastValid = null; // {format, text, svg}
  function refresh() {
    const content = state.content;
    const strip = L.relevantFormats(content);
    if (!strip.includes(state.format) && content.trim()) state.format = strip[0] || 'qrcode';
    renderStrip(strip);

    const meta = L.FORMATS[state.format];
    $('previewTitle').textContent = meta.name;
    $('previewUse').textContent = meta.use;
    $('gs1Note').hidden = !meta.gs1;

    const codeEl = $('previewCode'), emptyEl = $('previewEmpty'),
      errEl = $('previewError'), noteEl = $('previewNote');
    if (!content.trim()) {
      codeEl.innerHTML = ''; emptyEl.hidden = false; errEl.hidden = true;
      noteEl.textContent = ''; lastValid = null; setDownloads(false);
      $('logoOverlay').hidden = true;
      return;
    }
    const v = L.validate(state.format, content);
    if (!v.ok) {
      codeEl.innerHTML = ''; emptyEl.hidden = true;
      errEl.textContent = v.error; errEl.hidden = false;
      noteEl.textContent = ''; lastValid = null; setDownloads(false);
      $('logoOverlay').hidden = true;
      return;
    }
    try {
      const svg = renderValidated(state.format, v, currentStyle());
      codeEl.innerHTML = svg;
      codeEl.setAttribute('aria-label', meta.name + ' encoding: ' + content.slice(0, 120));
      emptyEl.hidden = true; errEl.hidden = true;
      noteEl.textContent = v.note || '';
      lastValid = { format: state.format, text: v.text, svg, content };
      setDownloads(true);
      const logo = $('logoOverlay');
      if (state.logoData && state.format === 'qrcode') { logo.src = state.logoData; logo.hidden = false; }
      else logo.hidden = true;
    } catch (e) {
      errEl.textContent = 'That content does not fit in ' + meta.name + '. Try shorter content or another format below.';
      errEl.hidden = false; codeEl.innerHTML = ''; lastValid = null; setDownloads(false);
    }
    const kind = L.detectKind(content);
    const kindText = { url: 'Looks like a link — QR is the right call.', number: 'Looks like a product or inventory number — retail formats are first below.', gs1: 'GS1 data detected.', wifi: 'Wi-Fi payload detected.', vcard: 'Contact card detected.', text: '', empty: '' }[kind];
    $('detectLine').textContent = state.showingExample && state.template === 'text'
      ? 'This is an example code. Replace the text with yours and it updates live.'
      : (state.template === 'text' ? kindText : '');
    checkContrast();
  }
  function setDownloads(on) {
    ['dlPng', 'dlSvg', 'dlPdf', 'copyImg', 'printOne'].forEach(id => { $(id).disabled = !on; });
    const hint = $('downloadHint');
    if (hint) hint.textContent = on
      ? 'PNG for screens and sharing · SVG for print · PDF for a one-page handout.'
      : 'Add content first — downloads turn on when a code is showing above.';
  }
  function checkContrast() {
    const ratio = L.contrastRatio($('fgColor').value, $('bgColor').value);
    const warn = $('contrastWarn');
    if (ratio < 3) {
      warn.textContent = 'Low contrast (' + ratio.toFixed(1) + ':1) — many scanners will fail to read this. Dark code on a light background scans best.';
      warn.hidden = false;
    } else warn.hidden = true;
  }

  function renderStrip(formats) {
    const stripEl = $('formatStrip');
    stripEl.innerHTML = '';
    if (!state.content.trim()) {
      stripEl.innerHTML = '<p class="note">Formats that fit your content will appear here.</p>';
      return;
    }
    formats.forEach(f => {
      const v = L.validate(f, state.content);
      if (!v.ok) return;
      let svg;
      try { svg = renderValidated(f, v, { margin: 2 }); } catch (e) { return; }
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'format-card' + (f === state.format ? ' active' : '');
      card.setAttribute('aria-pressed', f === state.format ? 'true' : 'false');
      card.innerHTML = '<span class="fc-name"></span>' + (f === state.format ? '<span class="fc-selected">Showing above</span>' : '') + '<span class="fc-use"></span>' +
        '<span class="fc-code"></span>' + (v.note ? '<span class="fc-note"></span>' : '');
      card.querySelector('.fc-name').textContent = L.FORMATS[f].name;
      card.querySelector('.fc-use').textContent = L.FORMATS[f].use;
      card.querySelector('.fc-code').innerHTML = svg;
      if (v.note) card.querySelector('.fc-note').textContent = v.note;
      card.addEventListener('click', () => { state.format = f; refresh(); });
      stripEl.appendChild(card);
    });
  }

  /* ---------- templates ---------- */
  function renderChips() {
    const wrap = $('templateChips');
    wrap.innerHTML = '';
    TEMPLATES.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = t.label;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', state.template === t.id ? 'true' : 'false');
      b.addEventListener('click', () => setTemplate(t.id));
      wrap.appendChild(b);
    });
  }
  function setTemplate(id) {
    state.template = id;
    renderChips();
    const form = $('templateForm');
    form.innerHTML = '';
    const contentBox = $('contentInput');
    const contentLabel = document.querySelector('label[for="contentInput"]');
    if (id === 'text') {
      contentBox.hidden = false; contentLabel.hidden = false;
      state.content = contentBox.value;
      refresh(); return;
    }
    contentBox.hidden = true; contentLabel.hidden = true;
    const grid = document.createElement('div');
    grid.className = 'form-grid';
    (FIELDS[id] || []).forEach(([key, label, type, cls, placeholder]) => {
      const wrap = document.createElement('div');
      if (cls) wrap.className = cls;
      if (type === 'heading') {
        wrap.innerHTML = '<p class="form-heading"></p>';
        wrap.querySelector('.form-heading').textContent = label;
      } else if (type === 'checkbox') {
        wrap.innerHTML = '<label class="checkline"><input type="checkbox" data-key="' + key + '"> ' + label + '</label>';
      } else if (type.startsWith('select:')) {
        const opts = type.slice(7).split(',').map(o =>
          '<option value="' + o + '">' + ({ WPA: 'WPA/WPA2', WEP: 'WEP', SAE: 'WPA3', nopass: 'No password', paypal: 'PayPal.Me', venmo: 'Venmo', cashapp: 'Cash App' }[o] || o) + '</option>').join('');
        wrap.innerHTML = '<label class="field-label">' + label + '</label><select data-key="' + key + '">' + opts + '</select>';
      } else if (type === 'textarea') {
        wrap.innerHTML = '<label class="field-label">' + label + '</label><textarea rows="2" data-key="' + key + '" autocomplete="off"></textarea>';
        if (placeholder) wrap.querySelector('textarea').placeholder = placeholder;
      } else {
        wrap.innerHTML = '<label class="field-label">' + label + '</label><input type="' + type + '" data-key="' + key + '" autocomplete="off">';
        if (placeholder) wrap.querySelector('input').placeholder = placeholder;
      }
      grid.appendChild(wrap);
    });
    form.appendChild(grid);
    if (id === 'vcard') {
      const tools = document.createElement('div');
      tools.className = 'vcard-tools';
      tools.innerHTML =
        '<p class="note">Scan-to-save: iPhone and Android cameras read this card and offer to save you as a contact. ' +
        'No app, no account, nothing uploaded.</p>' +
        '<p class="note" id="vcardDensity" aria-live="polite"></p>' +
        '<p class="note">There is no photo field on purpose: a photo makes the QR too dense to scan reliably at business-card size.</p>' +
        '<div class="download-row">' +
        '<button type="button" class="btn primary" id="printCard">Print business card</button>' +
        '<button type="button" class="btn" id="printCardSheet">Print sheet of 10</button></div>' +
        '<p class="note">Sheet fits Avery 8371 / 8871 business-card stock (3.5\u2033 \u00d7 2\u2033, 10 per sheet). ' +
        'Print at <strong>100% scale</strong> — turn off \u201cfit to page\u201d. Try one sheet on plain paper first.</p>';
      form.appendChild(tools);
      tools.querySelector('#printCard').addEventListener('click', () => printBusinessCards(false));
      tools.querySelector('#printCardSheet').addEventListener('click', () => printBusinessCards(true));
    }
    if (id === 'wifi') {
      const p = document.createElement('p');
      p.className = 'warn';
      p.textContent = 'Anyone who scans this code can read the password. For guests, a separate guest network is safer than your main one.';
      form.appendChild(p);
    }
    form.querySelectorAll('[data-key]').forEach(el => {
      el.addEventListener('input', updateFromTemplate);
      el.addEventListener('change', updateFromTemplate);
    });
    updateFromTemplate();
    const first = form.querySelector('input,select');
    if (first) first.focus();
  }
  function templateValues() {
    const o = {};
    $('templateForm').querySelectorAll('[data-key]').forEach(el => {
      o[el.dataset.key] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return o;
  }
  function updateFromTemplate() {
    const o = templateValues();
    let payload = '';
    switch (state.template) {
      case 'wifi': payload = o.ssid ? L.wifiPayload(o) : ''; break;
      case 'vcard':
        state.vcardValues = o;
        payload = (o.name || o.org || o.phone || o.phoneWork || o.email || o.url || o.linkedin || o.socialUrl)
          ? L.vcardPayload(o) : '';
        break;
      case 'event': payload = (o.title || o.start) ? L.eventPayload(o) : ''; break;
      case 'email': payload = o.to ? 'mailto:' + o.to + (o.subject || o.body ? '?subject=' + encodeURIComponent(o.subject || '') + '&body=' + encodeURIComponent(o.body || '') : '') : ''; break;
      case 'sms': payload = o.number ? 'sms:' + o.number + (o.message ? '?&body=' + encodeURIComponent(o.message) : '') : ''; break;
      case 'phone': payload = o.number ? 'tel:' + o.number.replace(/[\s()-]/g, '') : ''; break;
      case 'location': payload = (o.lat && o.lng) ? 'geo:' + o.lat + ',' + o.lng + (o.label ? '?q=' + encodeURIComponent(o.label) : '') : ''; break;
      case 'payment': payload = L.paymentPayload(o); break;
    }
    state.content = payload;
    if (payload && state.format !== 'qrcode' && L.FORMATS[state.format].kind === '1d') state.format = 'qrcode';
    refresh();
    if (state.template === 'vcard') {
      const dEl = $('vcardDensity');
      const printBtns = [$('printCard'), $('printCardSheet')].filter(Boolean);
      printBtns.forEach(b => { b.disabled = !payload; });
      if (dEl) {
        if (!payload) dEl.textContent = 'Card data: 0 characters. Add your name to start.';
        else {
          const d = L.qrDensity(payload);
          dEl.textContent = 'Card data: ' + d.chars + ' characters. ' + (
            d.level === 'ok' ? 'Scans easily at business-card size.'
            : d.level === 'dense' ? 'Getting dense — it will still scan up close, but trimming the note or a link helps.'
            : 'Very dense for a printed card. Shorten the note and drop a link, or print the QR larger.');
          dEl.classList.toggle('warn', d.level !== 'ok');
        }
      }
    }
  }

  /* ---------- printable business card ---------- */
  function svgWithLogo(svg) {
    if (!state.logoData) return svg;
    const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    if (!m) return svg;
    const w = parseFloat(m[1]), sz = w * 0.2, x = (w - sz) / 2;
    return svg.replace('</svg>',
      '<rect x="' + (x - sz * 0.08) + '" y="' + (x - sz * 0.08) + '" width="' + sz * 1.16 +
      '" height="' + sz * 1.16 + '" rx="' + sz * 0.12 + '" fill="#ffffff"/>' +
      '<image x="' + x + '" y="' + x + '" width="' + sz + '" height="' + sz + '" href="' + state.logoData + '"/></svg>');
  }
  function businessCardEl(o, qrSvg) {
    const card = document.createElement('div');
    card.className = 'biz-card';
    const text = document.createElement('div'); text.className = 'biz-text';
    const add = (cls, value) => {
      if (!String(value || '').trim()) return;
      const d = document.createElement('div'); d.className = cls; d.textContent = value.trim();
      text.appendChild(d);
    };
    add('biz-name', o.name);
    add('biz-role', [o.title, o.org].filter(v => String(v || '').trim()).join(' \u00b7 '));
    add('biz-line', o.phone);
    add('biz-line', o.phoneWork);
    add('biz-line', o.email);
    add('biz-line', String(o.url || '').replace(/^https?:\/\//, ''));
    const addr = [o.street, [o.city, o.state].filter(v => String(v || '').trim()).join(', '), o.zip]
      .filter(v => String(v || '').trim()).join(' \u00b7 ');
    add('biz-line', addr);
    add('biz-line', String(o.linkedin || '').replace(/^https?:\/\/(www\.)?/, ''));
    const qr = document.createElement('div'); qr.className = 'biz-qr';
    qr.innerHTML = qrSvg;
    const cap = document.createElement('div'); cap.className = 'biz-cap';
    cap.textContent = 'Scan to save contact';
    qr.appendChild(cap);
    card.appendChild(text); card.appendChild(qr);
    return card;
  }
  function printBusinessCards(sheet) {
    const o = state.vcardValues || templateValues();
    const payload = L.vcardPayload(o);
    if (!payload || payload === 'BEGIN:VCARD\r\nVERSION:3.0\r\nEND:VCARD') {
      toast('Add your name first.'); return;
    }
    let qrSvg;
    try {
      qrSvg = svgWithLogo(renderSVG('qrcode', payload, {
        margin: 2, fg: $('fgColor').value, bg: '#ffffff',
        ec: state.logoData ? 'H' : $('ecLevel').value,
      }));
    } catch (e) { toast('That card is too dense to print as a QR. Trim the note or a link.'); return; }
    const area = $('printArea');
    area.innerHTML = '';
    if (!sheet) {
      const wrap = document.createElement('div');
      wrap.className = 'biz-single';
      wrap.appendChild(businessCardEl(o, qrSvg));
      const hint = document.createElement('p'); hint.className = 'biz-hint';
      hint.textContent = 'Standard business-card size, 3.5\u2033 \u00d7 2\u2033. Print at 100% scale.';
      wrap.appendChild(hint);
      area.appendChild(wrap);
    } else {
      const spec = L.CARD_SHEETS['8371'];
      const page = document.createElement('div');
      page.className = 'label-sheet';
      for (let i = 0; i < spec.cols * spec.rows; i++) {
        const col = i % spec.cols, row = Math.floor(i / spec.cols);
        const cell = document.createElement('div');
        cell.className = 'biz-cell';
        cell.style.left = (spec.left + col * (spec.w + spec.gapX)) + 'in';
        cell.style.top = (spec.top + row * (spec.h + spec.gapY)) + 'in';
        cell.style.width = spec.w + 'in';
        cell.style.height = spec.h + 'in';
        cell.appendChild(businessCardEl(o, qrSvg));
        page.appendChild(cell);
      }
      area.appendChild(page);
    }
    window.print();
    remember();
  }

  /* ---------- export helpers ---------- */
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._h); toast._h = setTimeout(() => { t.hidden = true; }, 3200);
  }
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function svgToPng(svg, targetWidth, logoData) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      img.onload = () => {
        const scale = targetWidth / img.naturalWidth;
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        const finish = () => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG failed')), 'image/png');
        if (logoData) {
          const li = new Image();
          li.onload = () => {
            const s = canvas.width * 0.2;
            const x = (canvas.width - s) / 2, y = (canvas.height - s) / 2;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.roundRect(x - s * 0.08, y - s * 0.08, s * 1.16, s * 1.16, s * 0.12); ctx.fill();
            ctx.drawImage(li, x, y, s, s);
            finish();
          };
          li.onerror = finish;
          li.src = logoData;
        } else finish();
      };
      img.onerror = reject;
      img.src = url;
    });
  }
  function fileBase() {
    return 'scansmith-' + (lastValid ? lastValid.format : 'code');
  }
  function remember() {
    if (!lastValid) return;
    try {
      const key = 'scansmith.v1';
      const hist = JSON.parse(localStorage.getItem(key) || '[]');
      const entry = { content: lastValid.content, format: lastValid.format, ts: Date.now() };
      const dedup = hist.filter(h => !(h.content === entry.content && h.format === entry.format));
      dedup.unshift(entry);
      localStorage.setItem(key, JSON.stringify(dedup.slice(0, 24)));
      renderHistory();
    } catch (e) { /* private mode */ }
  }

  async function makePdf(pngBlob) {
    // Minimal one-page PDF with the PNG embedded as raw RGB (Flate via CompressionStream)
    const bmp = await createImageBitmap(pngBlob);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width; canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const rgb = new Uint8Array(canvas.width * canvas.height * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) { rgb[j] = data[i]; rgb[j + 1] = data[i + 1]; rgb[j + 2] = data[i + 2]; }
    let stream = rgb, filter = '';
    if (window.CompressionStream) {
      const cs = new CompressionStream('deflate');
      const buf = await new Response(new Blob([rgb]).stream().pipeThrough(cs)).arrayBuffer();
      stream = new Uint8Array(buf); filter = '/Filter /FlateDecode ';
    }
    const pageW = 612, pageH = 792, imgW = 288;
    const imgH = imgW * canvas.height / canvas.width;
    const x = (pageW - imgW) / 2, y = (pageH - imgH) / 2;
    const enc = new TextEncoder();
    const parts = []; let offset = 0; const offsets = [];
    const push = bytes => { parts.push(bytes); offset += bytes.length; };
    const pushStr = s => push(enc.encode(s));
    pushStr('%PDF-1.4\n');
    const obj = (n, body) => { offsets[n] = offset; pushStr(n + ' 0 obj\n'); if (typeof body === 'string') pushStr(body); else push(body); pushStr('\nendobj\n'); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW + ' ' + pageH + '] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>');
    offsets[4] = offset;
    pushStr('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 ' + filter + '/Length ' + stream.length + ' >>\nstream\n');
    push(stream); pushStr('\nendstream\nendobj\n');
    const content = 'q ' + imgW + ' 0 0 ' + imgH.toFixed(1) + ' ' + x + ' ' + y.toFixed(1) + ' cm /Im1 Do Q';
    obj(5, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
    const xrefPos = offset;
    let xref = 'xref\n0 6\n0000000000 65535 f \n';
    for (let i = 1; i <= 5; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    pushStr(xref + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF');
    const out = new Uint8Array(offset);
    let pos = 0; parts.forEach(p => { out.set(p, pos); pos += p.length; });
    return new Blob([out], { type: 'application/pdf' });
  }

  /* ---------- bulk & labels ---------- */
  function bulkParse() {
    state.bulkItems = L.parseBulk($('bulkInput').value);
    renderBulk();
  }
  function bulkValid() {
    const format = $('bulkFormat').value;
    return state.bulkItems.map(item => ({ ...item, format, v: L.validate(format, item.value) }));
  }
  function renderBulk() {
    const items = bulkValid();
    const ok = items.filter(i => i.v.ok);
    const status = $('bulkStatus');
    if (!items.length) status.textContent = '';
    else if (items.length > FREE_BULK)
      status.innerHTML = items.length + ' codes — the first ' + FREE_BULK + ' are free. ' +
        '<a href="#pro">Pro ($6/mo)</a> raises the batch to 5,000.';
    else status.textContent = ok.length + ' of ' + items.length + ' codes ready' +
      (items.length - ok.length ? ' — ' + (items.length - ok.length) + ' need fixing (shown in red).' : '.');
    const wrap = $('bulkPreview');
    wrap.innerHTML = '';
    items.slice(0, FREE_BULK).forEach(item => {
      const div = document.createElement('div');
      div.className = 'bulk-item' + (item.v.ok ? '' : ' bad');
      if (item.v.ok) {
        try { div.innerHTML = renderValidated(item.format, item.v, { margin: 2 }); }
        catch (e) { div.classList.add('bad'); }
      }
      const lab = document.createElement('div'); lab.className = 'bi-label';
      lab.textContent = item.label || '';
      const val = document.createElement('div'); val.className = 'bi-value';
      val.textContent = item.v.ok ? item.value : item.value + ' — ' + item.v.error;
      div.appendChild(lab); div.appendChild(val);
      wrap.appendChild(div);
    });
    if (items.length > FREE_BULK) {
      const gate = document.createElement('div');
      gate.className = 'gate';
      gate.innerHTML = '<strong>' + (items.length - FREE_BULK) + ' more codes in this batch.</strong> ' +
        'Free batches stop at ' + FREE_BULK + '. Pro ($6/month or $49/year) generates up to 5,000 at once, ' +
        'with CSV column mapping and every label template.';
      wrap.appendChild(gate);
    }
  }
  async function bulkZip(kind) {
    const items = bulkValid().filter(i => i.v.ok).slice(0, FREE_BULK);
    if (!items.length) { toast('Add some codes first.'); return; }
    toast('Building ZIP…');
    const files = [];
    for (let i = 0; i < items.length; i++) {
      const svg = renderValidated(items[i].format, items[i].v, { margin: 4 });
      const name = String(i + 1).padStart(3, '0') + '-' +
        (items[i].label || items[i].value).replace(/[^a-z0-9-_]+/gi, '-').slice(0, 40);
      if (kind === 'svg') files.push({ name: name + '.svg', data: new TextEncoder().encode(svg) });
      else {
        const blob = await svgToPng(svg, 1024, null);
        files.push({ name: name + '.png', data: new Uint8Array(await blob.arrayBuffer()) });
      }
    }
    downloadBlob(new Blob([L.makeZip(files)], { type: 'application/zip' }), 'scansmith-codes.zip');
    toast(files.length + ' codes downloaded.');
  }
  function printLabels(testOnly) {
    const spec = L.AVERY[$('averySel').value];
    const items = testOnly ? [] : bulkValid().filter(i => i.v.ok).slice(0, FREE_BULK);
    if (!testOnly && !items.length) { toast('Add some codes first.'); return; }
    const start = Math.max(1, parseInt($('labelStart').value, 10) || 1) - 1;
    const calX = (parseFloat($('calX').value) || 0) / 25.4;
    const calY = (parseFloat($('calY').value) || 0) / 25.4;
    const perSheet = spec.cols * spec.rows;
    const total = testOnly ? perSheet : start + items.length;
    const sheets = Math.max(1, Math.ceil(total / perSheet));
    let html = '';
    for (let s = 0; s < sheets; s++) {
      html += '<div class="label-sheet">';
      for (let i = 0; i < perSheet; i++) {
        const idx = s * perSheet + i;
        const col = i % spec.cols, row = Math.floor(i / spec.cols);
        const left = spec.left + col * (spec.w + spec.gapX) + calX;
        const top = spec.top + row * (spec.h + spec.gapY) + calY;
        const style = 'left:' + left + 'in;top:' + top + 'in;width:' + spec.w + 'in;height:' + spec.h + 'in' +
          (spec.round ? ';border-radius:50%' : '');
        if (testOnly) {
          html += '<div class="label-cell test" style="' + style + '"><span class="lc-label">' + (idx + 1) + '</span></div>';
        } else if (idx >= start && idx - start < items.length) {
          const item = items[idx - start];
          let svg = '';
          try { svg = renderValidated(item.format, item.v, { margin: 1 }); } catch (e) { /* skip */ }
          html += '<div class="label-cell" style="' + style + '">' + svg +
            (item.label ? '<span class="lc-label"></span>' : '') +
            '<span class="lc-value"></span></div>';
        }
      }
      html += '</div>';
    }
    const area = $('printArea');
    area.innerHTML = html;
    // fill text via textContent to avoid HTML injection from user labels
    if (!testOnly) {
      const cells = area.querySelectorAll('.label-cell');
      let n = 0;
      cells.forEach(cell => {
        const item = items[n++];
        if (!item) return;
        const lab = cell.querySelector('.lc-label');
        if (lab) lab.textContent = item.label;
        cell.querySelector('.lc-value').textContent = item.value;
      });
    }
    window.print();
  }

  /* ---------- history ---------- */
  function renderHistory() {
    const wrap = $('historyList');
    let hist = [];
    try { hist = JSON.parse(localStorage.getItem('scansmith.v1') || '[]'); } catch (e) { /* ignore */ }
    wrap.innerHTML = '';
    if (!hist.length) {
      wrap.innerHTML = '<p class="history-empty">Codes you download will show up here for quick re-use.</p>';
      return;
    }
    hist.forEach((h, i) => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const val = document.createElement('div'); val.className = 'h-value'; val.textContent = h.content;
      const meta = document.createElement('div'); meta.className = 'h-meta';
      meta.textContent = (L.FORMATS[h.format] ? L.FORMATS[h.format].name : h.format) + ' · ' +
        new Date(h.ts).toLocaleDateString();
      const use = document.createElement('button'); use.className = 'btn small'; use.textContent = 'Use again';
      use.addEventListener('click', () => {
        setTemplate('text');
        $('contentInput').value = h.content;
        state.content = h.content; state.format = h.format;
        refresh();
        document.getElementById('generator').scrollIntoView({ behavior: 'smooth' });
      });
      const del = document.createElement('button'); del.className = 'btn ghost small'; del.textContent = 'Delete';
      del.addEventListener('click', () => {
        hist.splice(i, 1);
        try { localStorage.setItem('scansmith.v1', JSON.stringify(hist)); } catch (e) { /* ignore */ }
        renderHistory();
      });
      div.appendChild(val); div.appendChild(meta); div.appendChild(use); div.appendChild(del);
      wrap.appendChild(div);
    });
  }

  /* ---------- wire up ---------- */
  function init() {
    renderChips();
    const bulkFormat = $('bulkFormat');
    Object.keys(L.FORMATS).forEach(f => {
      const o = document.createElement('option');
      o.value = f; o.textContent = L.FORMATS[f].name;
      bulkFormat.appendChild(o);
    });
    bulkFormat.value = 'code128';
    const avery = $('averySel');
    Object.keys(L.AVERY).forEach(k => {
      const o = document.createElement('option');
      o.value = k; o.textContent = L.AVERY[k].label;
      avery.appendChild(o);
    });

    $('contentInput').addEventListener('input', e => { state.content = e.target.value; state.showingExample = false; refresh(); });
    ['fgColor', 'bgColor', 'ecLevel', 'marginSel'].forEach(id =>
      $(id).addEventListener('input', refresh));
    $('logoInput').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.logoData = reader.result;
        $('logoClear').hidden = false;
        if (state.format !== 'qrcode') state.format = 'qrcode';
        refresh();
        toast('Logo added — error correction raised to H so it still scans.');
      };
      reader.readAsDataURL(file);
    });
    $('logoClear').addEventListener('click', () => {
      state.logoData = null; $('logoInput').value = ''; $('logoClear').hidden = true; refresh();
    });

    $('dlPng').addEventListener('click', async () => {
      if (!lastValid) return;
      const sel = $('pngSize').value;
      const width = sel === '300dpi' ? 1200 : parseInt(sel, 10);
      let blob = await svgToPng(lastValid.svg, width, state.format === 'qrcode' ? state.logoData : null);
      if (sel === '300dpi') {
        const bytes = L.pngSetDpi(new Uint8Array(await blob.arrayBuffer()), 300);
        blob = new Blob([bytes], { type: 'image/png' });
      }
      downloadBlob(blob, fileBase() + '.png');
      remember(); toast('PNG downloaded.');
    });
    $('dlSvg').addEventListener('click', () => {
      if (!lastValid) return;
      const svg = state.format === 'qrcode' ? svgWithLogo(lastValid.svg) : lastValid.svg;
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), fileBase() + '.svg');
      remember(); toast('SVG downloaded.');
    });
    $('dlPdf').addEventListener('click', async () => {
      if (!lastValid) return;
      const png = await svgToPng(lastValid.svg, 1200, state.format === 'qrcode' ? state.logoData : null);
      downloadBlob(await makePdf(png), fileBase() + '.pdf');
      remember(); toast('PDF downloaded.');
    });
    $('copyImg').addEventListener('click', async () => {
      if (!lastValid) return;
      try {
        const png = await svgToPng(lastValid.svg, 1024, state.format === 'qrcode' ? state.logoData : null);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        remember(); toast('Copied — paste it anywhere.');
      } catch (e) { toast('Copy is not available in this browser — download the PNG instead.'); }
    });
    $('printOne').addEventListener('click', () => {
      if (!lastValid) return;
      const area = $('printArea');
      area.innerHTML = '<div class="print-single">' + lastValid.svg + '<div class="lc-value"></div></div>';
      area.querySelector('.lc-value').textContent = lastValid.content;
      window.print();
    });

    $('bulkInput').addEventListener('input', bulkParse);
    $('bulkFormat').addEventListener('change', renderBulk);
    $('bulkFile').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      file.text().then(t => { $('bulkInput').value = t; bulkParse(); });
    });
    const bulkPanel = $('bulkInput');
    ['dragover', 'dragleave', 'drop'].forEach(ev => bulkPanel.addEventListener(ev, e => {
      e.preventDefault();
      if (ev === 'drop' && e.dataTransfer.files[0]) {
        e.dataTransfer.files[0].text().then(t => { $('bulkInput').value = t; bulkParse(); });
      }
    }));
    $('bulkZipPng').addEventListener('click', () => bulkZip('png'));
    $('bulkZipSvg').addEventListener('click', () => bulkZip('svg'));
    $('printLabels').addEventListener('click', () => printLabels(false));
    $('printTest').addEventListener('click', () => printLabels(true));

    // footer generator links (SEO pages)
    const pages = [
      ['qr-code-generator/', 'QR code generator'], ['wifi-qr-code-generator/', 'Wi-Fi QR code'],
      ['barcode-generator/', 'Barcode generator'], ['ean-13-barcode-generator/', 'EAN-13 generator'],
      ['upc-barcode-generator/', 'UPC generator'], ['code-128-barcode-generator/', 'Code 128 generator'],
      ['data-matrix-generator/', 'Data Matrix generator'], ['pdf417-generator/', 'PDF417 generator'],
      ['vcard-qr-code-generator/', 'Contact card QR'], ['bulk-barcode-generator/', 'Bulk barcodes'],
      ['avery-label-barcode-sheet/', 'Avery label sheets'],
    ];
    const base = window.PRESET && window.PRESET.base ? window.PRESET.base : './';
    $('footerNav').innerHTML = pages.map(p => '<a href="' + base + p[0] + '">' + p[1] + '</a>').join('');

    // preset from SEO landing page
    const preset = window.PRESET;
    if (preset) {
      if (preset.guide) $('pageGuide').innerHTML = preset.guide;
      if (preset.template && preset.template !== 'text') setTemplate(preset.template);
      if (preset.format) state.format = preset.format;
      if (preset.sample) {
        $('contentInput').value = preset.sample;
        state.content = preset.sample;
      }
      if (preset.bulk) {
        $('bulkFormat').value = preset.bulkFormat || 'code128';
        if (preset.bulkSample) { $('bulkInput').value = preset.bulkSample; bulkParse(); }
      }
    }
    if (!state.content && state.template === 'text') {
      // Prefill an example so the preview never looks dead on load.
      // It is labeled as an example in the detect line until replaced.
      $('contentInput').value = 'https://example.com';
      state.content = 'https://example.com';
      state.showingExample = true;
    }
    document.querySelectorAll('[data-example]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.example;
        if (kind === 'wifi') {
          setTemplate('wifi');
          const ssid = document.querySelector('[data-key="ssid"]');
          const pw = document.querySelector('[data-key="password"]');
          if (ssid) ssid.value = 'CafeGuest';
          if (pw) pw.value = 'coffee123';
          updateFromTemplate();
          toast('Example Wi-Fi code — replace with your network name and password.');
          return;
        }
        setTemplate('text');
        const value = kind === 'product' ? '590123412345' : 'https://example.com/menu';
        $('contentInput').value = value;
        state.content = value;
        state.format = kind === 'product' ? 'ean13' : 'qrcode';
        state.showingExample = true;
        refresh();
        toast('Example loaded — replace it with your own.');
      });
    });
    renderHistory();
    refresh();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const hadController = !!navigator.serviceWorker.controller;
      let reloadedForUpdate = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // A new service worker took over: reload once so the page and its
        // assets match, instead of running a stale mix. Guarded so a
        // first-ever install (no prior controller) never reloads.
        if (!hadController || reloadedForUpdate) return;
        reloadedForUpdate = true;
        location.reload();
      });
      navigator.serviceWorker.register((window.PRESET && window.PRESET.base ? window.PRESET.base : './') + 'sw.js')
        .then(reg => reg.update())
        .catch(() => {});
    }
  }
  document.addEventListener('DOMContentLoaded', init);
})();
