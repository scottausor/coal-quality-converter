/* ============================================================================
   UI: inputs, basis matrix, unit table, price waterfall, share links.
   Depends on SCHEMA/DEFAULTS/PRESETS (params.js) and the engine.
   ========================================================================= */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = v => isFinite(v) ? Math.round(v).toLocaleString('en-US') : 'n/a';
const fx = (v, d) => isFinite(v) ? v.toFixed(d) : 'n/a';

let state = { ...DEFAULTS };

/* ---------- state <-> URL hash ------------------------------------------- */
function readHash() {
  if (!location.hash.startsWith('#s=')) return;
  try {
    const obj = JSON.parse(decodeURIComponent(atob(location.hash.slice(3))));
    Object.keys(DEFAULTS).forEach(k => {
      if (k in obj && typeof obj[k] === typeof DEFAULTS[k]) state[k] = obj[k];
    });
  } catch (e) { /* bad link: keep defaults */ }
}
function shareLink() {
  const diff = {};
  Object.keys(DEFAULTS).forEach(k => { if (state[k] !== DEFAULTS[k]) diff[k] = state[k]; });
  return location.href.split('#')[0] + '#s=' + btoa(encodeURIComponent(JSON.stringify(diff)));
}

/* ---------- inputs --------------------------------------------------------- */
function renderInputs() {
  const presetOpts = Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  let html = `<div class="preset"><label class="lb" for="preset">Contract spec</label>
    <select id="preset"><option value="">Choose a preset...</option>${presetOpts}</select></div>`;
  SCHEMA.forEach(g => {
    html += `<details class="grp" ${g.open ? 'open' : ''}><summary>${esc(g.title)}</summary>`;
    if (g.note) html += `<p class="gnote">${esc(g.note)}</p>`;
    html += '<div class="fields">';
    g.fields.forEach(fd => {
      const dot = fd.v === false ? '<span class="unver" title="Typical value - replace with your own"></span>' : '';
      const q = fd.help ? `<span class="q" title="${esc(fd.help)}">?</span>` : '';
      if (fd.type === 'bool') {
        html += `<label class="fr bool"><input type="checkbox" id="in-${fd.k}"><span class="lb">${esc(fd.label)}${dot}${q}</span></label>`;
      } else if (fd.type === 'text' || fd.type === 'textarea') {
        const ctl = fd.type === 'text'
          ? `<input type="text" id="in-${fd.k}" placeholder="${esc(fd.placeholder || '')}" maxlength="80">`
          : `<textarea id="in-${fd.k}" rows="3" maxlength="600"></textarea>`;
        html += `<div class="fr txt"><label class="lb" for="in-${fd.k}">${esc(fd.label)}</label>${ctl}</div>`;
      } else if (fd.type === 'select') {
        html += `<div class="fr ${fd.live ? 'live' : ''}"><label class="lb" for="in-${fd.k}">${esc(fd.label)}${q}</label>
          <span class="ib"><select id="in-${fd.k}">${fd.options.map(o => `<option value="${o}">${esc(CV_BASES[o].label)}</option>`).join('')}</select></span></div>`;
      } else {
        html += `<div class="fr ${fd.live ? 'live' : ''}"><label class="lb" for="in-${fd.k}">${esc(fd.label)}${dot}${q}</label>
          <span class="ib"><input type="number" inputmode="decimal" id="in-${fd.k}" step="${fd.step}"><em>${esc(fd.unit)}</em></span></div>`;
      }
    });
    if (g.id === 'report') html += `<div class="fr txt"><span class="lb">Logo</span>
      <div class="logo-row"><label class="btn small" for="logo-file">Choose image</label>
      <input type="file" id="logo-file" accept="image/*" hidden>
      <button class="btn small" id="logo-clear" type="button">Remove</button></div>
      <div id="logo-prev" class="logo-prev"></div></div>`;
    html += '</div></details>';
  });
  $('#inputs').innerHTML = html;

  $('#inputs').addEventListener('input', e => {
    const el = e.target;
    if (!el.id || !el.id.startsWith('in-')) return;
    const k = el.id.slice(3);
    if (el.type === 'checkbox') state[k] = el.checked;
    else if (el.tagName === 'SELECT' || el.type === 'text' || el.tagName === 'TEXTAREA') state[k] = el.value;
    else { const v = parseFloat(el.value); if (!isFinite(v)) return; state[k] = v; }
    if (KEEP.includes(k)) store('cqc.' + k, state[k]);
    update(false);
  });
  $('#logo-file').addEventListener('change', e => { if (e.target.files[0]) loadLogo(e.target.files[0]); e.target.value = ''; });
  $('#logo-clear').addEventListener('click', () => { logo = null; store('cqc.logo', ''); showLogo(); });
  $('#preset').addEventListener('change', e => {
    const p = PRESETS[e.target.value];
    if (p) { state = { ...state, ...p.p }; update(true); }
  });
}

function syncInputs() {
  Object.keys(state).forEach(k => {
    const el = document.getElementById('in-' + k);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = !!state[k];
    else if (document.activeElement !== el) el.value = state[k];
  });
}

/* ---------- results -------------------------------------------------------- */
function renderKpis(r) {
  const p = r.price;
  const status = p.reject.length
    ? `<span class="kv neg">Rejectable</span><span class="ks">${esc(p.reject.join('; '))}</span>`
    : (p.sPen + p.ashPen < 0
      ? `<span class="kv warnc">Penalties apply</span><span class="ks">${fx(p.sPen + p.ashPen, 2)} $/t</span>`
      : `<span class="kv pos">Within spec</span><span class="ks">no quality penalty</span>`);
  $('#kpis').innerHTML = `
    <div class="kpi big"><span class="kl">NAR</span><span class="kv">${n0(r.nar)}</span><span class="ks">kcal/kg · ${fx(r.units.nar.mjkg, 2)} MJ/kg</span></div>
    <div class="kpi"><span class="kl">GAR</span><span class="kv">${n0(r.gar)}</span><span class="ks">GAR − NAR = ${n0(r.garMinusNar)}</span></div>
    <div class="kpi"><span class="kl">Price for this coal</span><span class="kv">${fx(p.final, 2)}</span><span class="ks">$/t · from ${fx(p.base, 2)} at ${n0(state.refKcal)} NAR</span></div>
    <div class="kpi"><span class="kl">Energy price</span><span class="kv">${fx(p.perGj, 3)}</span><span class="ks">$/GJ · ${fx(p.perMmbtu, 3)} $/MMBtu · ${fx(p.perMwh, 2)} $/MWh</span></div>
    <div class="kpi"><span class="kl">Spec</span>${status}</div>`;
}

const BASIS_NAME = { ar: 'As received', ad: 'Air dried', db: 'Dry', daf: 'Dry ash free' };

function renderMatrix(r) {
  let h = `<table class="tb"><tr><th>Basis</th><th class="n">Gross kcal/kg</th><th class="n">Net kcal/kg</th>
    <th class="n">Gross MJ/kg</th><th class="n">Moisture %</th><th class="n">Ash %</th><th class="n">Volatiles %</th><th class="n">Fixed C %</th><th class="n">Sulphur %</th></tr>`;
  BASES.forEach(b => {
    const c = r.cv[b], p = r.prox[b];
    const tag = b === 'ar' ? ' <em>GAR / NAR</em>' : b === 'ad' ? ' <em>GAD / NAD · lab</em>' : '';
    h += `<tr class="${b === 'ar' ? 'hl' : ''}"><td>${BASIS_NAME[b]}${tag}</td><td class="n">${n0(c.gross)}</td><td class="n">${n0(c.net)}</td>
      <td class="n">${fx(c.gross * 0.0041868, 2)}</td><td class="n">${fx(p.m, 1)}</td><td class="n">${fx(p.ash, 1)}</td>
      <td class="n">${fx(p.vm, 1)}</td><td class="n">${fx(p.fc, 1)}</td><td class="n">${fx(p.s, 2)}</td></tr>`;
  });
  h += '</table>';
  const t = r.tmSensitivity;
  h += `<p class="foot">Hydrogen as received ${fx(r.hAr, 2)}% (from ${fx(state.hDaf, 1)}% daf).
    ${t ? `<b>Each extra point of total moisture costs ${fx(-t.dNar, 0)} kcal/kg NAR and ${fx(-t.dPrice, 2)} $/t</b>: water both dilutes the coal and takes heat to evaporate.`
        : 'The calorific value was entered as received, so it already reflects the moisture.'}</p>`;
  $('#matrix').innerHTML = h;
}

function renderUnits(r) {
  const row = (name, u) => `<tr><td>${name}</td><td class="n">${n0(u.kcal)}</td><td class="n">${fx(u.mjkg, 3)}</td>
    <td class="n">${n0(u.btulb)}</td><td class="n">${fx(u.mmbtut, 3)}</td><td class="n">${fx(u.mwht, 3)}</td></tr>`;
  $('#units').innerHTML = `<table class="tb"><tr><th></th><th class="n">kcal/kg</th><th class="n">MJ/kg = GJ/t</th>
    <th class="n">Btu/lb</th><th class="n">MMBtu/t</th><th class="n">MWh/t</th></tr>${row('Net as received', r.units.nar)}${row('Gross as received', r.units.gar)}</table>`;
}

function renderEquiv(r) {
  const grades = [6000, 5500, 5000, 4800, 4200, 3800];
  const rows = grades.map(g => `<tr class="${Math.abs(g - r.nar) < 1 ? 'hl' : ''}"><td>${n0(g)} NAR</td>
    <td class="n">${fx(equivalent(r.price.final, r.nar, g), 2)}</td><td class="n">${fx(r.price.final * g / r.nar - state.basePrice * g / state.refKcal, 2)}</td></tr>`).join('');
  $('#equiv').innerHTML = `<table class="tb"><tr><th>Grade</th><th class="n">$/t at the same $/GJ</th><th class="n">vs index pro rata</th></tr>${rows}</table>
    <p class="foot">What this cargo's energy price is worth per tonne of another grade. The last column is the gap to the index price scaled to that grade: penalties show up here.</p>`;
}

/* Waterfall: base price -> CV adjustment -> sulphur -> ash -> final. */
function renderWaterfall(r) {
  const p = r.price;
  const steps = [
    { l: `Index @ ${n0(state.refKcal)}`, v: p.base, abs: true },
    { l: 'CV pro rata', v: p.cvAdj },
    { l: 'Sulphur', v: p.sPen },
    { l: 'Ash', v: p.ashPen },
    { l: 'This coal', v: p.final, abs: true, tot: true },
  ];
  const W = 560, H = 240, L = 44, R = 12, T = 16, B = 30;
  let run = 0;
  const bars = steps.map(s => {
    const from = s.abs ? 0 : run, to = s.abs ? s.v : run + s.v;
    if (!s.tot) run = s.abs ? s.v : run + s.v;
    return { ...s, from, to };
  });
  const hi = Math.max(...bars.map(b => Math.max(b.from, b.to))) * 1.08;
  const lo = Math.min(0, ...bars.map(b => Math.min(b.from, b.to)));
  const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const bw = (W - L - R) / bars.length;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price waterfall">`;
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4;
    s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3}">${v.toFixed(0)}</text>`;
  }
  bars.forEach((b, i) => {
    const x = L + i * bw + bw * 0.18, w = bw * 0.64;
    const top = y(Math.max(b.from, b.to)), h = Math.max(1, Math.abs(y(b.from) - y(b.to)));
    const col = b.abs ? (b.tot ? 'var(--accent)' : 'var(--coal)') : (b.v >= 0 ? 'var(--pos)' : 'var(--neg)');
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${col}"><title>${esc(b.l)}: ${b.v.toFixed(2)}</title></rect>
      <text class="bv ${!b.abs && b.v < 0 ? 'neg' : ''}" x="${x + w / 2}" y="${top - 5}">${b.abs ? b.v.toFixed(2) : (b.v >= 0 ? '+' : '') + b.v.toFixed(2)}</text>
      <text class="bl" x="${x + w / 2}" y="${H - 10}">${esc(b.l)}</text>`;
    if (i < bars.length - 1 && !b.tot) {
      const nx = L + (i + 1) * bw + bw * 0.18;
      s += `<line class="cn" x1="${x + w}" x2="${nx}" y1="${y(b.to)}" y2="${y(b.to)}"/>`;
    }
  });
  $('#waterfall').innerHTML = s + '</svg>';
}

/* ---------- spec sheet PDF + logo ------------------------------------------ */
const KEEP = ['rptCompany', 'rptPreparedBy'];           // remembered per browser
let logo = null;                                        // { jpeg, w, h, url }

function store(k, v) { try { v === '' ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
function recall(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

/* Any image -> baseline JPEG on white (PDFs embed JPEG natively), max 1200 px wide. */
function loadLogo(fileOrUrl) {
  const img = new Image();
  img.onload = () => {
    // 1. flatten onto white at full size
    const full = document.createElement('canvas');
    full.width = img.naturalWidth; full.height = img.naturalHeight;
    const fg = full.getContext('2d');
    fg.fillStyle = '#fff'; fg.fillRect(0, 0, full.width, full.height);
    fg.drawImage(img, 0, 0);
    // 2. trim the white margin most logo files carry, keeping a small pad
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
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    // 3. scale to at most 1200 px wide
    const s = Math.min(1, 1200 / cw);
    const w = Math.max(1, Math.round(cw * s)), h = Math.max(1, Math.round(ch * s));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.drawImage(full, x0, y0, cw, ch, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.92);
    logo = { jpeg: atob(url.split(',')[1]), w, h, url };
    store('cqc.logo', JSON.stringify({ url, w, h }));
    showLogo();
    if (typeof fileOrUrl !== 'string') URL.revokeObjectURL(img.src);
  };
  img.onerror = () => alert('That file could not be read as an image.');
  img.src = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
}
function showLogo() {
  const el = $('#logo-prev');
  if (el) el.innerHTML = logo ? `<img src="${logo.url}" alt="Logo preview">` : '<span class="small">None: the company name is printed instead.</span>';
}
function restoreReport() {
  KEEP.forEach(k => { const v = recall('cqc.' + k); if (v !== null && !state[k]) state[k] = v; });
  try {
    const saved = JSON.parse(recall('cqc.logo') || 'null');
    if (saved && saved.url) logo = { jpeg: atob(saved.url.split(',')[1]), w: saved.w, h: saved.h, url: saved.url };
  } catch (e) { logo = null; }
}

function downloadPdf() {
  const r = compute(state);
  if (r.errs.length) { alert('Fix the inputs first:\n' + r.errs.join('\n')); return; }
  const doc = buildSpecSheet(state, r, new Date(), logo);
  const blob = new Blob([doc.bytes()], { type: 'application/pdf' });
  const slug = s => String(s || '').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const name = ['spec-sheet', slug(state.rptProduct), slug(state.rptReference), new Date().toISOString().slice(0, 10)]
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
  renderKpis(r); renderMatrix(r); renderUnits(r); renderEquiv(r); renderWaterfall(r);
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
    const done = () => { $('#share').textContent = 'Link copied'; setTimeout(() => $('#share').textContent = 'Share scenario', 1600); };
    (navigator.clipboard ? navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link', url)) : prompt('Copy this link', url));
  });
  $('#reset').addEventListener('click', () => { state = { ...DEFAULTS }; $('#preset').value = ''; update(true); });
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== b.dataset.view);
  }));
}
document.addEventListener('DOMContentLoaded', boot);
