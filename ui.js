/* ============================================================================
   UI: quality input table (each value with its basis), the ARB / ADB / DB
   spec sheet, the globalCOAL spec check, the PDF button and the logo.
   Depends on params.js, specs.js, engine.js, pdf.js, report.js.
   ========================================================================= */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = v => isFinite(v) ? Math.round(v).toLocaleString('en-US') : 'n/a';
const fx = (v, d) => isFinite(v) ? v.toFixed(d) : 'n/a';

let state = { ...DEFAULTS };
let logo = null;                                    // { jpeg, w, h, url }
const KEEP = ['rptCompany', 'rptPreparedBy'];       // remembered in this browser

/* ---------- small storage helpers (storage may be blocked) --------------- */
function store(k, v) { try { v === '' || v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } }
function recall(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

/* ---------- state <-> URL hash ------------------------------------------- */
function readHash() {
  if (!location.hash.startsWith('#s=')) return;
  try {
    const obj = JSON.parse(decodeURIComponent(atob(location.hash.slice(3))));
    Object.keys(DEFAULTS).forEach(k => {
      if (!(k in obj)) return;
      const d = DEFAULTS[k], v = obj[k];
      if (typeof v === typeof d || (d === null && (typeof v === 'number' || v === null))) state[k] = v;
    });
  } catch (e) { /* bad link: keep defaults */ }
}
function shareLink() {
  const diff = {};
  Object.keys(DEFAULTS).forEach(k => { if (state[k] !== DEFAULTS[k]) diff[k] = state[k]; });
  return location.href.split('#')[0] + '#s=' + btoa(encodeURIComponent(JSON.stringify(diff)));
}

/* ---------- inputs --------------------------------------------------------- */
function basisSelect(key, withDaf) {
  const opts = BASIS_OPTS.concat(withDaf ? [['daf', 'DAF']] : []);
  return `<select id="in-${key}" class="bsel" aria-label="Basis">${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`;
}

function renderInputs() {
  const specOpts = SPEC_ORDER.map(k => `<option value="${k}">${esc(SPECS[k].name)}</option>`).join('');
  let h = `<div class="pane">
    <div class="phead"><span>Quality as received</span>
      <label class="setall">Set all to <select id="setall"><option value="">-</option>${BASIS_OPTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label></div>
    <table class="qin">`;
  QUALITY.forEach(f => {
    const q = f.help ? ` <span class="q" title="${esc(f.help)}">?</span>` : '';
    let basis;
    if (f.fixed) basis = `<span class="fixedb">${f.fixed}</span>`;
    else if (f.noBasis) basis = '';
    else basis = basisSelect(f.basisKey, f.daf);
    const net = f.netKey ? `<select id="in-${f.netKey}" class="bsel" aria-label="Gross or net"><option value="false">Gross</option><option value="true">Net</option></select>` : '';
    h += `<tr><td class="ql"><label for="in-${f.k}">${esc(f.label)}</label>${q}</td>
      <td><input type="number" inputmode="decimal" id="in-${f.k}" step="${f.step}" ${f.optional ? 'placeholder="-"' : ''}></td>
      <td class="qu">${esc(f.unit)}</td><td class="qb">${net}${basis}</td></tr>`;
  });
  h += `</table>
    <label class="fr bool"><input type="checkbox" id="in-hMeasured"><span class="lb">Hydrogen was measured (not assumed)</span></label>
    <p class="gnote">Total moisture is always as received (ARB) and inherent moisture air dried (ADB). Everything else can be on any basis: pick the one printed on your certificate.</p>
  </div>
  <div class="pane"><div class="phead"><span>Check against</span></div>
    <select id="in-spec" class="wide"><option value="">No spec check</option>${specOpts}</select>
    <p class="gnote">globalCOAL SCoTA specifications. <a href="https://www.globalcoal.com/scota/specifications" target="_blank" rel="noopener">Source</a>; use with the agreement itself.</p>
  </div>
  <details class="pane" open><summary class="phead"><span>Spec sheet header</span></summary>
    ${REPORT.map(f => `<div class="fr txt"><label class="lb" for="in-${f.k}">${esc(f.label)}</label>${f.textarea
      ? `<textarea id="in-${f.k}" rows="3" maxlength="600"></textarea>`
      : `<input type="text" id="in-${f.k}" maxlength="80" placeholder="${esc(f.placeholder || '')}">`}</div>`).join('')}
    <div class="fr txt"><span class="lb">Logo</span>
      <div class="logo-row"><label class="btn small" for="logo-file">Choose image</label>
      <input type="file" id="logo-file" accept="image/*" hidden>
      <button class="btn small" id="logo-reset" type="button">Default</button>
      <button class="btn small" id="logo-clear" type="button">None</button></div>
      <div id="logo-prev" class="logo-prev"></div></div>
  </details>`;
  $('#inputs').innerHTML = h;

  $('#inputs').addEventListener('input', onInput);
  $('#inputs').addEventListener('change', onInput);
  $('#setall').addEventListener('change', e => {
    const b = e.target.value;
    if (!b) return;
    QUALITY.filter(f => f.basisKey).forEach(f => { state[f.basisKey] = b; });
    e.target.value = '';
    update(true);
  });
  $('#logo-file').addEventListener('change', e => { if (e.target.files[0]) loadLogo(e.target.files[0], true); e.target.value = ''; });
  $('#logo-clear').addEventListener('click', () => { logo = null; store('cqc.logo', 'none'); showLogo(); });
  $('#logo-reset').addEventListener('click', () => { store('cqc.logo', ''); logo = null; if (DEFAULT_LOGO) loadLogo(DEFAULT_LOGO, false); else showLogo(); });
}

function onInput(e) {
  const el = e.target;
  if (!el.id || !el.id.startsWith('in-')) return;
  const k = el.id.slice(3);
  if (el.type === 'checkbox') state[k] = el.checked;
  else if (el.tagName === 'SELECT') state[k] = el.value === 'true' ? true : el.value === 'false' ? false : el.value;
  else if (el.type === 'number') {
    const v = parseFloat(el.value);
    if (el.value === '' && DEFAULTS[k] === null) state[k] = null;
    else if (isFinite(v)) state[k] = v;
    else return;
  } else state[k] = el.value;
  if (KEEP.includes(k)) store('cqc.' + k, state[k]);
  update(false);
}

function syncInputs() {
  Object.keys(state).forEach(k => {
    const el = document.getElementById('in-' + k);
    if (!el || document.activeElement === el) return;
    if (el.type === 'checkbox') el.checked = !!state[k];
    else el.value = state[k] === null ? '' : String(state[k]);
  });
}

/* ---------- outputs -------------------------------------------------------- */
const COLS = [['ar', 'ARB', 'As received'], ['ad', 'ADB', 'Air dried'], ['db', 'DB', 'Dry']];
const CVTAG = { ar: ['GAR', 'NAR'], ad: ['GAD', 'NAD'], db: ['GDB', 'NDB'] };

/** Rows shared by the screen and the PDF: [label, unit, values by basis, opts]. */
function sheetRows(r) {
  const P = r.prox;
  const by = f => COLS.map(([b]) => f(b));
  return [
    { sec: 'Calorific value' },
    { label: 'Gross calorific value', unit: 'kcal/kg', v: by(b => n0(r.cv[b].gross)), tag: by(b => CVTAG[b][0]), strong: true },
    { label: 'Net calorific value', unit: 'kcal/kg', v: by(b => n0(r.cv[b].net)), tag: by(b => CVTAG[b][1]), strong: true },
    { label: 'Gross calorific value', unit: 'MJ/kg', v: by(b => fx(r.cv[b].gross * 0.0041868, 2)), sub: true },
    { label: 'Net calorific value', unit: 'MJ/kg', v: by(b => fx(r.cv[b].net * 0.0041868, 2)), sub: true },
    { sec: 'Proximate analysis' },
    { label: 'Moisture', unit: '%', v: [fx(P.ar.m, 1) + ' TM', fx(P.ad.m, 1) + ' IM', '-'] },
    { label: 'Ash', unit: '%', v: by(b => fx(P[b].ash, 1)) },
    { label: 'Volatile matter', unit: '%', v: by(b => fx(P[b].vm, 1)) },
    { label: 'Fixed carbon (by difference)', unit: '%', v: by(b => fx(P[b].fc, 1)) },
    { sec: 'Other' },
    { label: 'Total sulphur', unit: '%', v: by(b => fx(P[b].s, 2)) },
    { label: 'Hydrogen' + (state.hMeasured ? '' : ' (assumed)'), unit: '%', v: by(b => fx(r.h[b], 2)) },
    ...(state.hgi !== null && isFinite(state.hgi) ? [{ label: 'HGI', unit: '', v: [String(state.hgi), '', ''], span: true }] : []),
    ...(state.idt !== null && isFinite(state.idt) ? [{ label: 'Ash fusion IDT (reducing)', unit: '°C', v: [n0(state.idt), '', ''], span: true }] : []),
  ];
}

function renderSheet(r) {
  let h = `<table class="tb sheet"><tr><th></th>${COLS.map(([, s, l]) => `<th class="n">${s}<br><span class="thsub">${l}</span></th>`).join('')}<th>Unit</th></tr>`;
  sheetRows(r).forEach(row => {
    if (row.sec) { h += `<tr class="sec"><td colspan="5">${esc(row.sec)}</td></tr>`; return; }
    h += `<tr class="${row.strong ? 'strong' : ''} ${row.sub ? 'subr' : ''}"><td>${esc(row.label)}</td>` +
      row.v.map((v, i) => `<td class="n">${row.tag ? `<span class="tag">${row.tag[i]}</span>` : ''}${esc(v)}</td>`).join('') +
      `<td class="dimt">${esc(row.unit)}</td></tr>`;
  });
  $('#sheet').innerHTML = h + '</table>';
  $('#entered').textContent = `Entered: ${n0(state.cv)} kcal/kg ${cvKey(state.cvB, state.cvNet)}` +
    ` · GAR − NAR = ${n0(r.garMinusNar)} kcal/kg · DAF gross ${n0(r.cv.daf.gross)} kcal/kg, VM ${fx(r.prox.daf.vm, 1)}%`;
}

function renderKpis(r, chk) {
  const fails = chk ? chk.filter(c => c.ok === false) : [];
  const status = !chk ? '<span class="kv dimt">No spec</span><span class="ks">choose one to check</span>'
    : fails.length ? `<span class="kv neg">Off spec</span><span class="ks">${esc(fails.map(f => f.label).join(', '))}</span>`
      : `<span class="kv pos">On spec</span><span class="ks">${esc(SPECS[state.spec].name)}</span>`;
  $('#kpis').innerHTML = `
    <div class="kpi big"><span class="kl">NAR</span><span class="kv">${n0(r.nar)}</span><span class="ks">kcal/kg net as received</span></div>
    <div class="kpi"><span class="kl">GAR</span><span class="kv">${n0(r.gar)}</span><span class="ks">kcal/kg gross as received</span></div>
    <div class="kpi"><span class="kl">GAD / NAD</span><span class="kv">${n0(r.cv.ad.gross)} / ${n0(r.cv.ad.net)}</span><span class="ks">air dried</span></div>
    <div class="kpi"><span class="kl">GDB / NDB</span><span class="kv">${n0(r.cv.db.gross)} / ${n0(r.cv.db.net)}</span><span class="ks">dry: no moisture, so higher</span></div>
    <div class="kpi"><span class="kl">Spec</span>${status}</div>`;
}

function renderCheck(chk) {
  if (!chk) { $('#check').innerHTML = '<p class="foot">Choose a globalCOAL specification on the left to check this coal against it.</p>'; return; }
  const sp = SPECS[state.spec];
  let h = `<table class="tb"><tr><th>${esc(sp.name)} · ${esc(sp.point)}</th><th class="n">Limit</th><th class="n">This coal</th><th></th></tr>`;
  chk.forEach(c => {
    h += `<tr><td>${esc(c.label)}</td><td class="n">${esc(c.limit)}</td><td class="n">${esc(c.valueText)}</td>
      <td class="${c.ok === null ? 'dimt' : c.ok ? 'pos' : 'neg'}">${c.ok === null ? '-' : c.ok ? 'pass' : 'FAIL'}</td></tr>`;
  });
  h += '</table>';
  h += `<p class="foot">Priced basis ${n0(sp.basisNar)} kcal/kg NAR.${sp.note ? ' ' + esc(sp.note) : ''}</p>`;
  $('#check').innerHTML = h;
}

/* ---------- logo ----------------------------------------------------------- */
/* Any image -> JPEG on white (PDFs embed JPEG natively), white margin trimmed, max 1200 px wide. */
function loadLogo(src, remember) {
  const img = new Image();
  img.onload = () => {
    const full = document.createElement('canvas');
    full.width = img.naturalWidth; full.height = img.naturalHeight;
    const fg = full.getContext('2d');
    fg.fillStyle = '#fff'; fg.fillRect(0, 0, full.width, full.height);
    fg.drawImage(img, 0, 0);
    const px = fg.getImageData(0, 0, full.width, full.height).data;
    let x0 = full.width, y0 = full.height, x1 = -1, y1 = -1;
    for (let y = 0; y < full.height; y++) for (let x = 0; x < full.width; x++) {
      const i = (y * full.width + x) * 4;
      if (px[i] + px[i + 1] + px[i + 2] < 720) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = full.width - 1; y1 = full.height - 1; }
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(full.width - 1, x1 + pad); y1 = Math.min(full.height - 1, y1 + pad);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, 1200 / cw);
    const w = Math.max(1, Math.round(cw * s)), h = Math.max(1, Math.round(ch * s));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.drawImage(full, x0, y0, cw, ch, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.92);
    logo = { jpeg: atob(url.split(',')[1]), w, h, url };
    if (remember) store('cqc.logo', JSON.stringify({ url, w, h }));
    showLogo();
    if (typeof src !== 'string') URL.revokeObjectURL(img.src);
  };
  img.onerror = () => alert('That file could not be read as an image.');
  img.src = typeof src === 'string' ? src : URL.createObjectURL(src);
}
function showLogo() {
  const html = logo ? `<img src="${logo.url}" alt="Logo">` : '';
  $('#logo-prev').innerHTML = logo ? html : '<span class="small">None: the company name is printed instead.</span>';
  $('#sheet-logo').innerHTML = logo ? html : `<span class="coname">${esc(state.rptCompany || '')}</span>`;
}
function restoreReport() {
  KEEP.forEach(k => { const v = recall('cqc.' + k); if (v !== null) state[k] = v; });
  const saved = recall('cqc.logo');
  if (saved === 'none') return;
  try {
    const o = JSON.parse(saved || 'null');
    if (o && o.url) { logo = { jpeg: atob(o.url.split(',')[1]), w: o.w, h: o.h, url: o.url }; return; }
  } catch (e) { }
  if (DEFAULT_LOGO) loadLogo(DEFAULT_LOGO, false);
}

/* ---------- PDF ------------------------------------------------------------ */
function downloadPdf() {
  const r = compute(state);
  if (r.errs.length) { alert('Fix the inputs first:\n' + r.errs.join('\n')); return; }
  const chk = state.spec ? specCheck(r, SPECS[state.spec], { hgi: state.hgi, idt: state.idt }) : null;
  const doc = buildSpecSheet(state, r, sheetRows(r), chk, new Date(), logo);
  const blob = new Blob([doc.bytes()], { type: 'application/pdf' });
  const slug = s => String(s || '').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const name = ['Spec-sheet', slug(state.rptProduct), slug(state.rptReference), new Date().toISOString().slice(0, 10)]
    .filter(Boolean).join('_') + '.pdf';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- main loop ------------------------------------------------------ */
function update(sync) {
  if (sync) syncInputs();
  const r = compute(state);
  if (r.errs.length) {
    $('#errs').innerHTML = r.errs.map(esc).join('<br>');
    $('#errs').hidden = false;
    return;
  }
  $('#errs').hidden = true;
  const chk = state.spec ? specCheck(r, SPECS[state.spec], { hgi: state.hgi, idt: state.idt }) : null;
  renderKpis(r, chk); renderSheet(r); renderCheck(chk);
  $('#sheet-title').textContent = [state.rptProduct, state.rptReference].filter(Boolean).join(' · ') || 'Coal specification sheet';
  if (!logo) showLogo();
  history.replaceState(null, '', shareLink());
}

function boot() {
  readHash();
  restoreReport();
  renderInputs();
  showLogo();
  update(true);
  $('#pdf').addEventListener('click', downloadPdf);
  $('#share').addEventListener('click', () => {
    const url = shareLink();
    const done = () => { $('#share').textContent = 'Link copied'; setTimeout(() => $('#share').textContent = 'Share', 1600); };
    (navigator.clipboard ? navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link', url)) : prompt('Copy this link', url));
  });
  $('#reset').addEventListener('click', () => {
    const keep = Object.fromEntries(KEEP.map(k => [k, state[k]]));
    state = { ...DEFAULTS, ...keep }; update(true);
  });
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== b.dataset.view);
  }));
}
document.addEventListener('DOMContentLoaded', boot);
