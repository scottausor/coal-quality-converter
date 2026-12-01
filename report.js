/* ============================================================================
   SPEC SHEET REPORT
   Lays out an A4 specification sheet from a computed result: calorific value
   (gross and net) and the proximate analysis on ARB, ADB and DB, then the
   price build-up. Depends on PdfDoc (pdf.js) and the engine's result shape.
   ========================================================================= */

/* Charcoal and warm taupe: a sober palette that sits well next to most logos. */
const RPT = {
  ink: [37, 41, 44], muted: [112, 112, 108], rule: [205, 201, 194],
  accent: [157, 146, 128], zebra: [246, 245, 242], head: [234, 231, 225],
  neg: [176, 42, 42], pos: [38, 112, 72],
};
const M = 42;                      // page margin, pt
const CW = A4.w - 2 * M;           // content width

const r0 = v => isFinite(v) ? Math.round(v).toLocaleString('en-US') : 'n/a';
const rd = (v, d) => isFinite(v) ? v.toFixed(d) : 'n/a';

/** Draw a table. cols: [{h, w, align}] with widths summing to CW. */
function table(doc, top, cols, rows, o = {}) {
  const rh = o.rowH || 17;
  let x = M;
  doc.rect(M, top, CW, rh, RPT.head);
  cols.forEach(c => {
    const tx = c.align === 'right' ? x + c.w - 6 : x + 6;
    doc.text(tx, top + rh - 5.5, c.h, { size: 8, bold: true, align: c.align, color: RPT.ink });
    x += c.w;
  });
  let y = top + rh;
  rows.forEach((row, i) => {
    if (i % 2 === 1) doc.rect(M, y, CW, rh, RPT.zebra);
    if (row.hl) doc.rect(M, y, 2.5, rh, RPT.accent);
    x = M;
    cols.forEach((c, j) => {
      const cell = row.cells[j];
      const s = typeof cell === 'object' && cell !== null ? cell.t : cell;
      const color = typeof cell === 'object' && cell !== null && cell.c ? cell.c : (j === 0 && row.sub ? RPT.muted : RPT.ink);
      const tx = c.align === 'right' ? x + c.w - 6 : x + 6 + (j === 0 && row.sub ? 8 : 0);
      doc.text(tx, y + rh - 5.5, s === undefined ? '' : s, { size: 8.5, bold: !!row.bold, align: c.align, color });
      x += c.w;
    });
    y += rh;
  });
  doc.line(M, y, M + CW, y, { color: RPT.rule, w: 0.6 });
  return y;
}

function sectionTitle(doc, top, title, sub) {
  doc.text(M, top, title.toUpperCase(), { size: 9.5, bold: true, color: RPT.ink });
  if (sub) doc.text(M + CW, top, sub, { size: 7.5, align: 'right', color: RPT.muted });
  doc.line(M, top + 4, M + CW, top + 4, { color: RPT.accent, w: 1 });
  return top + 12;
}

/** logo (optional): { jpeg: binary string, w: px, h: px } */
function buildSpecSheet(state, r, now = new Date(), logo = null) {
  const company = (state.rptCompany || '').trim();
  const doc = new PdfDoc((company ? company + ' - ' : '') + 'Coal specification sheet' + (state.rptProduct ? ' - ' + state.rptProduct : ''));
  const date = now.toISOString().slice(0, 10);

  // ---- header: logo (or company name) left, title right, taupe rule ------
  const HH = 78;
  if (logo) {
    // fit inside 230 x 52 pt, keeping the aspect ratio
    const s = Math.min(230 / logo.w, 52 / logo.h);
    const w = logo.w * s, h = logo.h * s;
    doc.image(logo.jpeg, logo.w, logo.h, M, (HH - h) / 2 + 2, w, h);
  } else {
    doc.text(M, 46, company || 'Coal specification sheet', { size: company ? 22 : 16, bold: true, color: RPT.ink });
  }
  doc.text(A4.w - M, 38, 'COAL SPECIFICATION SHEET', { size: 11, bold: true, align: 'right', color: RPT.ink });
  doc.text(A4.w - M, 52, 'Issued ' + date, { size: 8.5, align: 'right', color: RPT.muted });
  doc.rect(M, HH, CW, 2, RPT.accent);

  // ---- particulars -----------------------------------------------------------
  let y = HH + 28;
  const parts = [
    ['Product', state.rptProduct || '-'],
    ['Reference', state.rptReference || '-'],
    ['Prepared by', state.rptPreparedBy || '-'],
    ['CV entered as', `${r0(state.cvValue)} kcal/kg ${state.cvBasis}`],
  ];
  const colW = CW / 2;
  parts.forEach(([k, v], i) => {
    const x = M + (i % 2) * colW, yy = y + Math.floor(i / 2) * 15;
    doc.text(x, yy, k, { size: 8, color: RPT.muted });
    doc.text(x + 70, yy, v, { size: 9, bold: true });
  });
  y += 40;

  // ---- calorific value -------------------------------------------------------
  y = sectionTitle(doc, y, 'Calorific value', 'ARB = as received · ADB = air dried · DB = dry');
  const B = ['ar', 'ad', 'db'];
  const cvCols = [{ h: '', w: 150 }, { h: 'ARB', w: 70, align: 'right' }, { h: 'ADB', w: 70, align: 'right' },
    { h: 'DB', w: 70, align: 'right' }, { h: 'Unit', w: CW - 360 }];
  const cvRows = [
    { cells: ['Gross calorific value', ...B.map(b => r0(r.cv[b].gross)), 'kcal/kg'], bold: true, hl: true },
    { cells: ['', ...B.map(b => rd(r.cv[b].gross * 0.0041868, 2)), 'MJ/kg'], sub: true },
    { cells: ['', ...B.map(b => r0(r.cv[b].gross * 1.8)), 'Btu/lb'], sub: true },
    { cells: ['Net calorific value', ...B.map(b => r0(r.cv[b].net)), 'kcal/kg'], bold: true, hl: true },
    { cells: ['', ...B.map(b => rd(r.cv[b].net * 0.0041868, 2)), 'MJ/kg'], sub: true },
    { cells: ['', ...B.map(b => r0(r.cv[b].net * 1.8)), 'Btu/lb'], sub: true },
  ];
  y = table(doc, y, cvCols, cvRows);
  doc.text(M, y + 12, `GAR ${r0(r.gar)} · NAR ${r0(r.nar)} · GAR − NAR ${r0(r.garMinusNar)} kcal/kg · ` +
    `NAR = ${rd(r.units.nar.mjkg, 2)} GJ/t = ${rd(r.units.nar.mmbtut, 2)} MMBtu/t = ${rd(r.units.nar.mwht, 3)} MWh/t`,
    { size: 8, color: RPT.muted });
  y += 30;

  // ---- proximate analysis ----------------------------------------------------
  y = sectionTitle(doc, y, 'Proximate analysis and sulphur', '% by weight');
  const P = r.prox;
  const pxRows = [
    { cells: ['Moisture (total on ARB, inherent on ADB)', ...B.map(b => rd(P[b].m, 1)), '%'] },
    { cells: ['Ash', ...B.map(b => rd(P[b].ash, 1)), '%'] },
    { cells: ['Volatile matter', ...B.map(b => rd(P[b].vm, 1)), '%'] },
    { cells: ['Fixed carbon (by difference)', ...B.map(b => rd(P[b].fc, 1)), '%'] },
    { cells: ['Total sulphur', ...B.map(b => rd(P[b].s, 2)), '%'] },
    { cells: ['Hydrogen (excl. moisture)', ...B.map(b => rd(hydrogen(b, state), 2)), '%'] },
  ];
  y = table(doc, y, cvCols, pxRows);
  doc.text(M, y + 12, `Dry ash free: gross CV ${r0(r.cv.daf.gross)} kcal/kg, volatile matter ${rd(P.daf.vm, 1)}%, hydrogen ${rd(state.hDaf, 2)}%.`,
    { size: 8, color: RPT.muted });
  y += 30;

  // ---- commercial ------------------------------------------------------------
  y = sectionTitle(doc, y, 'Indicative price', `index priced at ${r0(state.refKcal)} kcal/kg NAR`);
  const p = r.price;
  const sgn = v => (v >= 0 ? '+' : '') + rd(v, 2);
  const lim = (v, d) => rd(v, d) + '%';
  const prRows = [
    { cells: [`Index / contract price @ ${r0(state.refKcal)} NAR`, '', rd(p.base, 2), '$/t'] },
    { cells: [state.proRata ? `Calorific value pro rata (${r0(r.nar)} / ${r0(state.refKcal)})` : 'Calorific value (no pro rata)', '', sgn(p.cvAdj), '$/t'] },
    { cells: [`Sulphur ARB ${rd(P.ar.s, 2)}% (penalty above ${lim(state.sMax, 2)})`, '', { t: sgn(p.sPen), c: p.sPen < 0 ? RPT.neg : RPT.ink }, '$/t'] },
    { cells: [`Ash ARB ${rd(P.ar.ash, 1)}% (penalty above ${lim(state.ashMax, 1)})`, '', { t: sgn(p.ashPen), c: p.ashPen < 0 ? RPT.neg : RPT.ink }, '$/t'] },
    { cells: ['Price for this coal', '', rd(p.final, 2), '$/t'], bold: true, hl: true },
    { cells: ['Energy price', '', rd(p.perGj, 3), '$/GJ'], sub: true },
    { cells: ['', '', rd(p.perMmbtu, 3), '$/MMBtu'], sub: true },
  ];
  const prCols = [{ h: '', w: 290 }, { h: '', w: 30 }, { h: 'Value', w: 80, align: 'right' }, { h: 'Unit', w: CW - 400 }];
  y = table(doc, y, prCols, prRows);

  const status = p.reject.length ? 'REJECTABLE: ' + p.reject.join('; ')
    : (p.sPen + p.ashPen < 0 ? 'Within rejection limits; quality penalties apply.' : 'Within specification: no quality penalty.');
  doc.rect(M, y + 10, CW, 20, p.reject.length ? [250, 234, 232] : (p.sPen + p.ashPen < 0 ? [246, 240, 226] : [234, 243, 236]));
  doc.text(M + 8, y + 23.5, status, { size: 9, bold: true,
    color: p.reject.length ? RPT.neg : (p.sPen + p.ashPen < 0 ? [140, 100, 20] : RPT.pos) });
  y += 42;
  doc.text(M, y, `Rejection limits: NAR below ${r0(state.cvReject)} kcal/kg, sulphur ARB above ${lim(state.sReject, 2)}, ash ARB above ${lim(state.ashReject, 1)}.`,
    { size: 8, color: RPT.muted });

  if (state.rptNotes) {
    y += 22;
    y = sectionTitle(doc, y, 'Notes');
    wrap(state.rptNotes, 105).slice(0, 6).forEach(line => { doc.text(M, y + 4, line, { size: 8.5 }); y += 12; });
  }

  // ---- footer ----------------------------------------------------------------
  const fy = A4.h - 58;
  doc.line(M, fy, M + CW, fy, { color: RPT.rule, w: 0.6 });
  const foot = 'Calculated values, not a certificate of analysis. Basis conversions per ISO 1170; net calorific value by ISO 1928 ' +
    '(constant pressure, simplified: net = gross - 5.83 x (M + 8.937 x H)), hydrogen ' + rd(state.hDaf, 1) + '% daf' +
    (state.hDafMeasured ? ' (measured).' : ' (assumed, not measured).') + ' Price and penalties are indicative.';
  wrap(foot, 135).forEach((line, i) => doc.text(M, fy + 12 + i * 10, line, { size: 7, color: RPT.muted }));
  doc.text(M, A4.h - 20, (company ? company + ' · ' : '') + 'Coal specification sheet · ' + date, { size: 7, bold: true, color: RPT.muted });
  doc.text(A4.w - M, A4.h - 20, 'Page 1 of 1', { size: 7, align: 'right', color: RPT.muted });
  return doc;
}

function wrap(text, maxChars) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let cur = '';
  words.forEach(w => {
    if ((cur + ' ' + w).trim().length > maxChars) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  });
  if (cur) lines.push(cur);
  return lines;
}

if (typeof module !== 'undefined') module.exports = { buildSpecSheet };
