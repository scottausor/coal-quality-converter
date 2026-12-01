/* ============================================================================
   SPEC BUILDER
   A product specification typed in by hand: your own product name, origin
   and delivery point, then one row per parameter with free-text typical /
   min / max / rejection values. Exports the WSI-style PDF and keeps a small
   library of specs in this browser (plus JSON export/import to share).
   Depends on logo.js, pdf.js, report.js (RPT, M, CW, sectionTitle, wrap),
   specreport.js.
   ========================================================================= */

const $ = s => document.querySelector(s);
const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const BASIS_CHOICES = ['ARB', 'ADB', 'DB', 'DAF', '-'];
const VALUE_COLS = [['typ', 'Typical'], ['min', 'Min'], ['max', 'Max'], ['rej', 'Rejection']];

/* The usual thermal coal parameters, labelled but with no values. */
const STANDARD_ROWS = [
  ['Net calorific value (NAR)', 'ARB', 'kcal/kg'],
  ['Gross calorific value (GAR)', 'ARB', 'kcal/kg'],
  ['Total moisture', 'ARB', '%'],
  ['Inherent moisture', 'ADB', '%'],
  ['Ash', 'ARB', '%'],
  ['Volatile matter', 'ARB', '%'],
  ['Fixed carbon', 'ARB', '%'],
  ['Total sulphur', 'ARB', '%'],
  ['Hardgrove grindability index (HGI)', '-', ''],
  ['Ash fusion IDT (reducing)', '-', '°C'],
  ['Nominal topsize', '-', 'mm'],
];

const HEADER_FIELDS = [
  { k: 'product', label: 'Product name', placeholder: 'e.g. WSI South African 5,500 NAR' },
  { k: 'origin', label: 'Origin', placeholder: 'e.g. South Africa' },
  { k: 'delivery', label: 'Delivery', placeholder: 'e.g. FOB Richards Bay' },
  { k: 'reference', label: 'Spec reference', placeholder: 'e.g. WSI-SA-5500-01' },
  { k: 'date', label: 'Date', placeholder: 'YYYY-MM-DD' },
  { k: 'preparedBy', label: 'Prepared by' },
  { k: 'company', label: 'Company' },
];

const today = () => new Date().toISOString().slice(0, 10);
function blankSpec() {
  return {
    product: '', origin: '', delivery: '', reference: '', date: today(), preparedBy: recall('cqc.rptPreparedBy') || '',
    company: recall('cqc.rptCompany') || 'WSI Resources', notes: '',
    rows: STANDARD_ROWS.map(([label, basis, unit]) => ({ label, basis, unit, typ: '', min: '', max: '', rej: '' })),
    full: fullDefault(),
  };
}

let spec = blankSpec();
let tab = 'offer';                                  // 'offer' (min / max) or 'full' (by basis)
const withFull = s => ({ ...s, full: s.full && Array.isArray(s.full.rows) ? s.full : fullDefault() });
let dirty = false;

/* ---------- library (this browser) --------------------------------------- */
function library() { try { return JSON.parse(recall('cqc.specs') || '{}'); } catch (e) { return {}; } }
function saveLibrary(lib) { store('cqc.specs', JSON.stringify(lib)); }
function specKey(s) { return (s.reference || s.product || 'Untitled').trim(); }

function renderLibrary() {
  const lib = library();
  const keys = Object.keys(lib).sort();
  $('#lib').innerHTML = keys.length
    ? keys.map(k => `<div class="librow"><button class="linkbtn" data-load="${esc(k)}">${esc(k)}</button>
        <span class="small">${esc(lib[k].product || '')}</span>
        <button class="btn small" data-del="${esc(k)}" title="Delete from this browser">Delete</button></div>`).join('')
    : '<p class="gnote">No saved specs yet. Saved specs stay in this browser; use Export to keep a file.</p>';
}

/* ---------- header form ---------------------------------------------------- */
function renderHeader() {
  $('#hdr').innerHTML = HEADER_FIELDS.map(f => `<div class="fr txt"><label class="lb" for="h-${f.k}">${esc(f.label)}</label>
    <input type="text" id="h-${f.k}" maxlength="90" placeholder="${esc(f.placeholder || '')}" value="${esc(spec[f.k])}"></div>`).join('') +
    `<div class="fr txt"><label class="lb" for="h-notes">Notes</label><textarea id="h-notes" rows="4" maxlength="900">${esc(spec.notes)}</textarea></div>`;
}

/* ---------- parameter table ----------------------------------------------- */
function renderRows() {
  let h = `<table class="tb ed"><tr><th></th><th>Parameter</th><th>Basis</th><th>Unit</th>${VALUE_COLS.map(([, l]) => `<th>${l}</th>`).join('')}<th></th></tr>`;
  spec.rows.forEach((r, i) => {
    h += `<tr data-i="${i}">
      <td class="mv"><button class="ico" data-up="${i}" title="Move up" ${i ? '' : 'disabled'}>&#9650;</button><button class="ico" data-down="${i}" title="Move down" ${i < spec.rows.length - 1 ? '' : 'disabled'}>&#9660;</button></td>
      <td><input class="w-label" data-f="label" value="${esc(r.label)}" maxlength="70"></td>
      <td><select data-f="basis">${BASIS_CHOICES.map(b => `<option ${b === r.basis ? 'selected' : ''}>${b}</option>`).join('')}</select></td>
      <td><input class="w-unit" data-f="unit" value="${esc(r.unit)}" maxlength="12"></td>
      ${VALUE_COLS.map(([k]) => `<td><input class="w-val" data-f="${k}" value="${esc(r[k])}" maxlength="24"></td>`).join('')}
      <td><button class="ico del" data-rm="${i}" title="Remove row">&#10005;</button></td></tr>`;
  });
  $('#rows').innerHTML = h + '</table>';
}

function readForm() {
  HEADER_FIELDS.forEach(f => { spec[f.k] = $('#h-' + f.k).value; });
  spec.notes = $('#h-notes').value;
  document.querySelectorAll('#rows tr[data-i]').forEach(tr => {
    const r = spec.rows[+tr.dataset.i];
    tr.querySelectorAll('[data-f]').forEach(el => { r[el.dataset.f] = el.value; });
  });
}

/* ---------- preview (same content as the PDF) ------------------------------ */
function usedCols() {
  const cols = VALUE_COLS.filter(([k]) => spec.rows.some(r => String(r[k]).trim()));
  return cols.length ? cols : [VALUE_COLS[0]];
}
function renderPreview() {
  if (tab === 'full') return renderFullPreview();
  const cols = usedCols();
  const rows = printedRows(spec);
  $('#p-title').textContent = spec.product || 'Product specification';
  $('#p-sub').textContent = [spec.origin && 'Origin: ' + spec.origin, spec.delivery, spec.reference].filter(Boolean).join(' · ');
  $('#p-table').innerHTML = `<table class="tb sheet"><tr><th>Parameter</th><th>Basis</th><th>Unit</th>${cols.map(([, l]) => `<th class="n">${l}</th>`).join('')}</tr>` +
    rows.map(r => `<tr><td>${esc(r.label)}</td><td class="dimt">${esc(r.basis === '-' ? '' : r.basis)}</td><td class="dimt">${esc(r.unit)}</td>${cols.map(([k]) => `<td class="n">${esc(r[k])}</td>`).join('')}</tr>`).join('') + '</table>';
  $('#p-notes').textContent = spec.notes;
  $('#p-kind').textContent = 'PRODUCT SPECIFICATION';
}

function showLogo() {
  const html = logo ? `<img src="${logo.url}" alt="Logo">` : '';
  $('#logo-prev').innerHTML = logo ? html : '<span class="small">None: the company name is printed instead.</span>';
  $('#sheet-logo').innerHTML = logo ? html : `<span class="coname">${esc(spec.company)}</span>`;
}

function refresh() { readForm(); renderPreview(); if (!logo) showLogo(); }
function rerender() { renderHeader(); renderRows(); renderFull(); renderPreview(); showLogo(); }

/* ---------- full spec (by basis) ------------------------------------------ */
function renderFull() {
  const f = spec.full;
  const cols = FULL_BASES.filter(([b]) => f.cols[b]);
  $('#full-opts').innerHTML = `<span class="lb">Columns</span>` +
    FULL_BASES.map(([b, l]) => `<label class="chk"><input type="checkbox" data-col="${b}" ${f.cols[b] ? 'checked' : ''}> ${l}</label>`).join('') +
    `<span class="spacer"></span><label class="chk"><input type="checkbox" id="full-auto" ${f.auto ? 'checked' : ''}> Calculate empty cells</label>`;
  let h = `<table class="tb ed full"><tr><th></th><th>Parameter</th><th>Unit</th>${cols.map(([, l]) => `<th class="n">${l}</th>`).join('')}<th>Converts as</th><th></th></tr>`;
  f.rows.forEach((r, i) => {
    h += `<tr data-i="${i}">
      <td class="mv"><button class="ico" data-fup="${i}" title="Move up" ${i ? '' : 'disabled'}>&#9650;</button><button class="ico" data-fdown="${i}" title="Move down" ${i < f.rows.length - 1 ? '' : 'disabled'}>&#9660;</button></td>
      <td><input class="w-label" data-ff="label" value="${esc(r.label)}" maxlength="70"></td>
      <td><input class="w-unit" data-ff="unit" value="${esc(r.unit)}" maxlength="12"></td>
      ${cols.map(([b]) => `<td><input class="w-val" data-cell="${b}" maxlength="24"></td>`).join('')}
      <td><select data-ff="kind" title="How empty cells in this row are calculated">${KINDS.map(([k, l]) => `<option value="${k}" ${k === r.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
      <td><button class="ico del" data-frm="${i}" title="Remove row">&#10005;</button></td></tr>`;
  });
  $('#full-rows').innerHTML = h + '</table>';
  updateFullCells();
}

/** Typed values stay as typed; empty cells show the calculated value in grey. */
function updateFullCells() {
  const c = fullCalc(spec.full);
  document.querySelectorAll('#full-rows tr[data-i]').forEach(tr => {
    const i = +tr.dataset.i;
    tr.querySelectorAll('[data-cell]').forEach(el => {
      const cell = c.cells[i][el.dataset.cell];
      el.classList.toggle('calc', cell.calc);
      el.title = cell.calc ? 'Calculated - type to override' : '';
      if (document.activeElement !== el) el.value = cell.text;
    });
  });
  $('#full-why').textContent = spec.full.auto ? c.why : 'Calculation is off: every cell is exactly as typed.';
  return c;
}

function renderFullPreview() {
  const f = spec.full, cols = FULL_BASES.filter(([b]) => f.cols[b]);
  const c = fullCalc(f);
  $('#p-kind').textContent = 'COAL SPECIFICATION';
  $('#p-title').textContent = spec.product || 'Coal specification';
  $('#p-sub').textContent = [spec.origin && 'Origin: ' + spec.origin, spec.delivery, spec.reference].filter(Boolean).join(' · ');
  let h = `<table class="tb sheet"><tr><th>Parameter</th><th>Unit</th>${cols.map(([, l]) => `<th class="n">${l}</th>`).join('')}</tr>`;
  f.rows.forEach((r, i) => {
    const vals = cols.map(([b]) => c.cells[i][b]);
    if (!r.label.trim() || !vals.some(v => v.text.trim())) return;
    h += `<tr class="${r.cv ? 'strong' : ''}"><td>${esc(r.label)}</td><td class="dimt">${esc(r.unit)}</td>` +
      vals.map((v, j) => `<td class="n">${r.cv && v.text ? `<span class="tag">${CV_TAGS[r.cv][cols[j][0]]}</span>` : ''}${esc(v.text)}</td>`).join('') + '</tr>';
  });
  $('#p-table').innerHTML = h + '</table>';
  $('#p-notes').textContent = spec.notes;
}

function setTab(t) {
  tab = t;
  document.querySelectorAll('#mode button').forEach(x => x.classList.toggle('on', x.dataset.mode === t));
  $('#offer-card').hidden = t !== 'offer';
  $('#full-card').hidden = t !== 'full';
  renderPreview();
}

/* ---------- actions -------------------------------------------------------- */
function downloadPdf() {
  readForm();
  const empty = tab === 'full'
    ? !spec.full.rows.some(r => FULL_BASES.some(([k]) => String(r.v[k]).trim()))
    : !spec.rows.some(r => r.label.trim() && VALUE_COLS.some(([k]) => String(r[k]).trim()));
  if (empty) { alert('Enter at least one value first.'); return; }
  const doc = tab === 'full' ? buildFullSpec(spec, logo) : buildProductSpec(spec, usedCols(), logo);
  const blob = new Blob([doc.bytes()], { type: 'application/pdf' });
  const slug = s => String(s || '').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = [tab === 'full' ? 'Coal-spec' : 'Specification', slug(spec.product), slug(spec.reference)].filter(Boolean).join('_') + '.pdf';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function saveSpec() {
  readForm();
  const key = specKey(spec);
  const lib = library();
  if (lib[key] && !confirm(`Replace the saved spec "${key}"?`)) return;
  lib[key] = JSON.parse(JSON.stringify(spec));
  saveLibrary(lib);
  dirty = false;
  renderLibrary();
  flash('#save', 'Saved');
}

function exportSpecs() {
  readForm();
  const lib = library();
  const data = Object.keys(lib).length ? lib : { [specKey(spec)]: spec };
  const blob = new Blob([JSON.stringify({ kind: 'coal-specs', version: 1, specs: data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'coal-specs.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function importSpecs(file) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const o = JSON.parse(fr.result);
      const specs = o && o.kind === 'coal-specs' ? o.specs : null;
      if (!specs || typeof specs !== 'object') throw new Error('not a spec file');
      const lib = library();
      let n = 0;
      Object.entries(specs).forEach(([k, s]) => {
        if (!s || !Array.isArray(s.rows)) return;
        lib[k] = { ...withFull({ ...blankSpec(), ...s }), rows: s.rows.map(r => ({ label: '', basis: '-', unit: '', typ: '', min: '', max: '', rej: '', ...r })) };
        n++;
      });
      saveLibrary(lib); renderLibrary();
      alert(`Imported ${n} spec${n === 1 ? '' : 's'}.`);
    } catch (e) { alert('That file is not a spec export from this tool.'); }
  };
  fr.readAsText(file);
}

function flash(sel, text) {
  const el = $(sel), old = el.textContent;
  el.textContent = text; setTimeout(() => { el.textContent = old; }, 1400);
}

/* ---------- boot ----------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  restoreLogo();
  rerender();
  renderLibrary();

  $('#hdr').addEventListener('input', e => {
    dirty = true; refresh();
    if (e.target.id === 'h-company') store('cqc.rptCompany', e.target.value);
    if (e.target.id === 'h-preparedBy') store('cqc.rptPreparedBy', e.target.value);
  });
  $('#rows').addEventListener('input', () => { dirty = true; refresh(); });
  $('#rows').addEventListener('change', () => { dirty = true; refresh(); });
  $('#rows').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    readForm();
    const i = +(b.dataset.up ?? b.dataset.down ?? b.dataset.rm);
    if (b.dataset.rm !== undefined) spec.rows.splice(i, 1);
    else if (b.dataset.up !== undefined && i > 0) [spec.rows[i - 1], spec.rows[i]] = [spec.rows[i], spec.rows[i - 1]];
    else if (b.dataset.down !== undefined && i < spec.rows.length - 1) [spec.rows[i + 1], spec.rows[i]] = [spec.rows[i], spec.rows[i + 1]];
    dirty = true; renderRows(); renderPreview();
  });
  $('#add').addEventListener('click', () => {
    readForm(); spec.rows.push({ label: '', basis: '-', unit: '', typ: '', min: '', max: '', rej: '' });
    renderRows(); renderPreview();
    const ins = document.querySelectorAll('#rows .w-label'); ins[ins.length - 1].focus();
  });
  $('#new').addEventListener('click', () => {
    if (dirty && !confirm('Start a new blank spec? Unsaved changes will be lost.')) return;
    spec = blankSpec(); dirty = false; rerender();
  });
  $('#save').addEventListener('click', saveSpec);
  $('#pdf').addEventListener('click', downloadPdf);
  $('#export').addEventListener('click', exportSpecs);
  $('#import-file').addEventListener('change', e => { if (e.target.files[0]) importSpecs(e.target.files[0]); e.target.value = ''; });
  $('#lib').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const lib = library();
    if (b.dataset.load !== undefined) {
      if (dirty && !confirm('Load this spec? Unsaved changes will be lost.')) return;
      spec = withFull(JSON.parse(JSON.stringify(lib[b.dataset.load]))); dirty = false; rerender();
    } else if (b.dataset.del !== undefined) {
      if (!confirm(`Delete "${b.dataset.del}" from this browser?`)) return;
      delete lib[b.dataset.del]; saveLibrary(lib); renderLibrary();
    }
  });
  $('#logo-file').addEventListener('change', e => { if (e.target.files[0]) loadLogo(e.target.files[0], true); e.target.value = ''; });
  $('#logo-clear').addEventListener('click', () => { logo = null; store('cqc.logo', 'none'); showLogo(); });
  $('#logo-reset').addEventListener('click', () => { store('cqc.logo', ''); logo = null; if (DEFAULT_LOGO) loadLogo(DEFAULT_LOGO, false); else showLogo(); });
  // ---- full spec tab ----
  document.querySelectorAll('#mode button').forEach(b => b.addEventListener('click', () => { readForm(); setTab(b.dataset.mode); }));
  $('#full-opts').addEventListener('change', e => {
    if (e.target.dataset.col) {
      spec.full.cols[e.target.dataset.col] = e.target.checked;
      if (!FULL_BASES.some(([b]) => spec.full.cols[b])) { spec.full.cols[e.target.dataset.col] = true; e.target.checked = true; }
      renderFull();
    } else if (e.target.id === 'full-auto') { spec.full.auto = e.target.checked; updateFullCells(); }
    dirty = true; renderPreview();
  });
  const onFull = e => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr) return;
    const r = spec.full.rows[+tr.dataset.i];
    if (e.target.dataset.cell) r.v[e.target.dataset.cell] = e.target.value.trim() === '' ? '' : e.target.value;
    else if (e.target.dataset.ff) {
      r[e.target.dataset.ff] = e.target.value;
      if (e.target.dataset.ff === 'kind') { if (r.kind === 'net') r.cv = 'net'; else if (r.cv === 'net') delete r.cv; }
    }
    e.target.classList.remove('calc');
    dirty = true; updateFullCells(); renderPreview();
  };
  $('#full-rows').addEventListener('input', onFull);
  $('#full-rows').addEventListener('change', onFull);
  // leaving a cell: show its calculated value again if it was cleared
  $('#full-rows').addEventListener('focusout', () => setTimeout(updateFullCells, 0));
  $('#full-rows').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const rows = spec.full.rows, i = +(b.dataset.fup ?? b.dataset.fdown ?? b.dataset.frm);
    if (b.dataset.frm !== undefined) rows.splice(i, 1);
    else if (b.dataset.fup !== undefined && i > 0) [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]];
    else if (b.dataset.fdown !== undefined && i < rows.length - 1) [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]];
    dirty = true; renderFull(); renderPreview();
  });
  $('#full-add').addEventListener('click', () => {
    spec.full.rows.push({ label: '', unit: '%', kind: 'prop', v: { ar: '', ad: '', db: '', daf: '' } });
    renderFull(); renderPreview();
    const ins = document.querySelectorAll('#full-rows .w-label'); ins[ins.length - 1].focus();
  });
  $('#full-reset').addEventListener('click', () => {
    if (!confirm('Clear every value in the full spec?')) return;
    spec.full = fullDefault(); dirty = true; renderFull(); renderPreview();
  });

  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
});
