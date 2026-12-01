/* ============================================================================
   FULL SPEC (by basis)
   One row per parameter, one column per basis (ARB, ADB, DB, DAF). Values
   are typed in; any cell left empty can be calculated from the typed ones:
     moisture row  -> TM (ARB) and IM (ADB) set the moisture bases
     ash row       -> ash (ADB) is also needed for the DAF column
     'prop' rows   -> scale with the basis (ash, VM, FC, S, gross CV, H ...)
     'net' rows    -> net CV via gross, with hydrogen from a hydrogen row or
                      5.0% DAF assumed
     'none' rows   -> one value, not basis dependent (HGI, IDT, size)
     'manual' rows -> never calculated
   Uses fromAd / netDeduction from engine.js.
   ========================================================================= */

const FULL_BASES = [['ar', 'ARB'], ['ad', 'ADB'], ['db', 'DB'], ['daf', 'DAF']];
const KINDS = [['prop', 'Scales with basis'], ['net', 'Net calorific value'], ['moist', 'Moisture (TM / IM)'],
  ['ash', 'Ash'], ['none', 'Single value'], ['manual', 'Type every cell']];
const CV_TAGS = { gross: { ar: 'GAR', ad: 'GAD', db: 'GDB', daf: 'GDAF' }, net: { ar: 'NAR', ad: 'NAD', db: 'NDB', daf: 'NDAF' } };
const H_DEFAULT_DAF = 5.0;

function fullDefaultRows() {
  const e = () => ({ ar: '', ad: '', db: '', daf: '' });
  return [
    { label: 'Gross calorific value', unit: 'kcal/kg', kind: 'prop', cv: 'gross', v: e() },
    { label: 'Net calorific value', unit: 'kcal/kg', kind: 'net', cv: 'net', v: e() },
    { label: 'Moisture', unit: '%', kind: 'moist', v: e() },
    { label: 'Ash', unit: '%', kind: 'ash', v: e() },
    { label: 'Volatile matter', unit: '%', kind: 'prop', v: e() },
    { label: 'Fixed carbon', unit: '%', kind: 'prop', v: e() },
    { label: 'Total sulphur', unit: '%', kind: 'prop', v: e() },
    { label: 'Hydrogen', unit: '%', kind: 'prop', role: 'h', v: e() },
    { label: 'HGI', unit: '', kind: 'none', v: e() },
    { label: 'Ash fusion IDT (reducing)', unit: '°C', kind: 'none', v: e() },
  ];
}
function fullDefault() {
  return { cols: { ar: true, ad: true, db: true, daf: true }, auto: true, rows: fullDefaultRows() };
}

const num = s => {
  const t = String(s === undefined || s === null ? '' : s).replace(/,/g, '').trim();
  return /^[-+]?\d*\.?\d+$/.test(t) ? parseFloat(t) : null;
};
const decimals = s => { const m = String(s).replace(/,/g, '').match(/\.(\d+)/); return m ? m[1].length : 0; };
const fmtLike = (v, d, thousands) => thousands ? Math.round(v).toLocaleString('en-US') : v.toFixed(d);

/** Work out every cell: { cells[i][b] = { text, calc }, basis: {tm, im, ashAd, hDaf, hAssumed} | null, why } */
function fullCalc(full) {
  const rows = full.rows;
  const cells = rows.map(r => Object.fromEntries(FULL_BASES.map(([b]) => [b, { text: String(r.v[b] || ''), calc: false }])));
  const out = { cells, basis: null, why: '' };
  if (!full.auto) return out;

  // moisture: TM on ARB, IM on ADB
  const mi = rows.findIndex(r => r.kind === 'moist');
  const tm = mi >= 0 ? num(rows[mi].v.ar) : null, im = mi >= 0 ? num(rows[mi].v.ad) : null;
  if (tm === null || im === null) { out.why = 'Enter total moisture (ARB) and inherent moisture (ADB) on the moisture row to calculate the other bases.'; return out; }
  if (im > tm) { out.why = 'Inherent moisture is higher than total moisture: check the moisture row.'; return out; }
  const q = { tm, im, ashAd: null };
  // ash on ADB (needed for DAF), from whichever of ARB / ADB / DB was typed
  const ai = rows.findIndex(r => r.kind === 'ash');
  if (ai >= 0) {
    const src = ['ad', 'ar', 'db'].find(b => num(rows[ai].v[b]) !== null);
    if (src) q.ashAd = num(rows[ai].v[src]) / fromAd(src, { tm, im, ashAd: 0 });
  }
  const hasDaf = q.ashAd !== null && q.im + q.ashAd < 100;
  const qq = hasDaf ? q : { ...q, ashAd: 0 };
  const can = b => b !== 'daf' || hasDaf;
  const toB = (v, from, to) => v * fromAd(to, qq) / fromAd(from, qq);

  // hydrogen for net CV: a hydrogen row, else assumed
  const hi = rows.findIndex(r => r.role === 'h' || /^hydrogen/i.test(r.label));
  let hDaf = H_DEFAULT_DAF, hAssumed = true;
  if (hi >= 0 && hasDaf) {
    const src = FULL_BASES.map(([b]) => b).find(b => num(rows[hi].v[b]) !== null);
    if (src) { hDaf = toB(num(rows[hi].v[src]), src, 'daf'); hAssumed = false; }
  }
  const qh = { ...qq, hDaf };
  out.basis = { tm, im, ashAd: hasDaf ? q.ashAd : null, hDaf, hAssumed };

  // calorific value: gross on ADB from a typed gross value, else from a typed net
  // value, so the gross and net rows fill each other
  const firstTyped = r => r ? FULL_BASES.map(([b]) => b).find(b => num(r.v[b]) !== null && (b !== 'daf' || hasDaf)) : undefined;
  const gRow = rows.find(r => r.cv === 'gross'), nRow = rows.find(r => r.cv === 'net' || r.kind === 'net');
  let grossAd = null;
  const gs = firstTyped(gRow), ns = firstTyped(nRow);
  if (gs) grossAd = num(gRow.v[gs]) / fromAd(gs, qh);
  else if (ns) grossAd = (num(nRow.v[ns]) + netDeduction(ns, qh)) / fromAd(ns, qh);

  rows.forEach((r, i) => {
    const typed = FULL_BASES.map(([b]) => b).filter(b => num(r.v[b]) !== null);
    const fill = (b, v, d, th) => { if (!cells[i][b].text && can(b)) cells[i][b] = { text: fmtLike(v, d, th), calc: true }; };
    if (r.cv && grossAd !== null) {
      const th = !r.unit || /kcal|btu/i.test(r.unit);
      FULL_BASES.forEach(([b]) => {
        if (!can(b)) return;
        const g = grossAd * fromAd(b, qh);
        fill(b, r.cv === 'gross' ? g : g - netDeduction(b, qh), 0, th);
      });
      return;
    }
    switch (r.kind) {
      case 'moist':
        fill('db', 0, 1); fill('daf', 0, 1);
        break;
      case 'ash':
      case 'prop': {
        const src = typed[0];
        if (!src || (src === 'daf' && !hasDaf)) break;
        const v = num(r.v[src]), d = decimals(r.v[src]), th = r.unit && /kcal|btu/i.test(r.unit);
        FULL_BASES.forEach(([b]) => { if (r.kind === 'ash' && b === 'daf') fill(b, 0, d); else fill(b, toB(v, src, b), d, th); });
        break;
      }
      case 'net': {
        const src = typed[0];
        if (!src || (src === 'daf' && !hasDaf)) break;
        const grossSrc = num(r.v[src]) + netDeduction(src, qh);
        const grossAd = grossSrc / fromAd(src, qh);
        const th = !r.unit || /kcal|btu/i.test(r.unit);
        FULL_BASES.forEach(([b]) => { if (can(b)) fill(b, grossAd * fromAd(b, qh) - netDeduction(b, qh), 0, th); });
        break;
      }
      default: break;   // 'none' and 'manual' are never calculated
    }
  });
  // fixed carbon by difference, on any basis where it wasn't typed or scaled
  const fci = rows.findIndex(r => /^fixed carbon/i.test(r.label) && r.kind !== 'manual');
  const vmi = rows.findIndex(r => /^volatile/i.test(r.label));
  if (fci >= 0 && vmi >= 0 && mi >= 0 && ai >= 0) {
    FULL_BASES.forEach(([b]) => {
      if (cells[fci][b].text || !can(b)) return;
      const m = num(cells[mi][b].text), a = num(cells[ai][b].text), v = num(cells[vmi][b].text);
      if (m !== null && a !== null && v !== null) cells[fci][b] = { text: (100 - m - a - v).toFixed(Math.max(1, decimals(cells[vmi][b].text))), calc: true };
    });
  }
  if (!hasDaf) out.why = 'Enter ash on the ash row to calculate the DAF column.';
  return out;
}

/* ---------- PDF -------------------------------------------------------------- */
function buildFullSpec(spec, logo = null, now = new Date()) {
  const full = spec.full;
  const company = (spec.company || '').trim();
  const doc = new PdfDoc([company, 'Coal specification', spec.product].filter(Boolean).join(' - '));
  const date = (spec.date || '').trim() || now.toISOString().slice(0, 10);
  const cols = FULL_BASES.filter(([b]) => full.cols[b]);
  const calc = fullCalc(full);

  const HH = 78;
  if (logo) {
    const s = Math.min(230 / logo.w, 52 / logo.h);
    doc.image(logo.jpeg, logo.w, logo.h, M, (HH - logo.h * s) / 2 + 2, logo.w * s, logo.h * s);
  } else if (company) doc.text(M, 46, company, { size: 20, bold: true, color: RPT.ink });
  doc.text(A4.w - M, 38, 'COAL SPECIFICATION', { size: 11, bold: true, align: 'right', color: RPT.ink });
  doc.text(A4.w - M, 52, date, { size: 8.5, align: 'right', color: RPT.muted });
  doc.rect(M, HH, CW, 2, RPT.accent);

  let y = HH + 34;
  doc.text(M, y, spec.product || 'Coal specification', { size: 16, bold: true, color: RPT.ink });
  y += 22;
  const parts = [['Origin', spec.origin], ['Delivery', spec.delivery], ['Reference', spec.reference], ['Prepared by', spec.preparedBy]]
    .filter(([, v]) => String(v || '').trim());
  parts.forEach(([k, v], i) => {
    const x = M + (i % 2) * (CW / 2), yy = y + Math.floor(i / 2) * 15;
    doc.text(x, yy, k, { size: 8, color: RPT.muted });
    doc.text(x + 70, yy, v, { size: 9, bold: true });
  });
  y += Math.ceil(parts.length / 2) * 15 + 14;

  y = sectionTitle(doc, y, 'Analysis', 'ARB = as received · ADB = air dried · DB = dry · DAF = dry ash free');
  const unitW = 56, colW = Math.min(88, (CW - 200 - unitW) / Math.max(cols.length, 1));
  const labelW = CW - unitW - cols.length * colW;
  const rh = 17;
  doc.rect(M, y, CW, rh, RPT.head);
  doc.text(M + 6, y + 11.5, 'Parameter', { size: 8, bold: true });
  doc.text(M + labelW + 6, y + 11.5, 'Unit', { size: 8, bold: true });
  cols.forEach(([, l], j) => doc.text(M + labelW + unitW + (j + 1) * colW - 6, y + 11.5, l, { size: 8, bold: true, align: 'right' }));
  y += rh;
  let z = 0;
  full.rows.forEach((r, i) => {
    if (!String(r.label || '').trim()) return;
    const vals = cols.map(([b]) => calc.cells[i][b]);
    if (!vals.some(c => c.text.trim())) return;              // nothing to print
    if (y > A4.h - 130) { doc.addPage(); y = 50; }
    if (z++ % 2) doc.rect(M, y, CW, rh, RPT.zebra);
    const strong = !!r.cv;
    if (strong) doc.rect(M, y, 2.5, rh, RPT.accent);
    doc.text(M + 6, y + 11.5, r.label, { size: 8.5, bold: strong });
    doc.text(M + labelW + 6, y + 11.5, r.unit || '', { size: 8.5, color: RPT.muted });
    vals.forEach((c, j) => {
      const xr = M + labelW + unitW + (j + 1) * colW - 6;
      doc.text(xr, y + 11.5, c.text, { size: 8.5, bold: strong, align: 'right' });
      if (r.cv && c.text) doc.text(xr - 30, y + 11.5, CV_TAGS[r.cv][cols[j][0]], { size: 6, bold: true, align: 'right', color: RPT.accent });
    });
    y += rh;
  });
  doc.line(M, y, M + CW, y, { color: RPT.rule, w: 0.6 });
  y += 12;
  const anyCalc = calc.cells.some(row => FULL_BASES.some(([b]) => full.cols[b] && row[b].calc));
  if (anyCalc && calc.basis) {
    const b = calc.basis;
    const txt = `Values not reported on a basis were converted per ISO 1170 from total moisture ${b.tm}% (ARB), inherent moisture ${b.im}% (ADB)` +
      (b.ashAd !== null ? ` and ash ${b.ashAd.toFixed(1)}% (ADB)` : '') +
      (full.rows.some(r => r.kind === 'net') ? `; net CV per ISO 1928 (simplified), hydrogen ${b.hDaf.toFixed(1)}% DAF${b.hAssumed ? ' (assumed)' : ''}.` : '.');
    wrap(txt, 135).forEach(line => { doc.text(M, y, line, { size: 7.5, color: RPT.muted }); y += 10; });
  }
  y += 14;

  if (String(spec.notes || '').trim()) {
    y = sectionTitle(doc, y, 'Notes');
    String(spec.notes).split(/\n/).forEach(par => wrap(par, 110).forEach(line => {
      if (y > A4.h - 90) return;
      doc.text(M, y + 4, line, { size: 8.5 }); y += 12;
    }));
  }

  const pages = doc.pages.length;
  doc.pages.forEach((p, i) => {
    doc.cur = p;
    const fy = A4.h - 50;
    doc.line(M, fy, M + CW, fy, { color: RPT.rule, w: 0.6 });
    doc.text(M, fy + 12, 'Typical values are indicative. Only the limits agreed in the sales contract are binding.', { size: 7, color: RPT.muted });
    doc.text(M, A4.h - 20, [company, 'Coal specification', spec.reference || spec.product].filter(Boolean).join(' · '), { size: 7, bold: true, color: RPT.muted });
    doc.text(A4.w - M, A4.h - 20, `Page ${i + 1} of ${pages}`, { size: 7, align: 'right', color: RPT.muted });
  });
  return doc;
}

if (typeof module !== 'undefined') module.exports = { FULL_BASES, KINDS, fullDefault, fullDefaultRows, fullCalc, buildFullSpec };
