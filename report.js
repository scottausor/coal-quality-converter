/* ============================================================================
   SPEC SHEET PDF
   A4 sheet: header (logo or company name), particulars, the quality on ARB,
   ADB and DB (the same rows as the screen), the spec check, notes, footer.
   Depends on PdfDoc / A4 (pdf.js).
   ========================================================================= */

const RPT = {
  ink: [37, 41, 44], muted: [112, 112, 108], rule: [205, 201, 194],
  accent: [157, 146, 128], zebra: [247, 246, 243], head: [234, 231, 225], sec: [242, 240, 235],
  neg: [176, 42, 42], pos: [38, 112, 72],
};
const M = 42, CW = A4.w - 2 * M;

function sectionTitle(doc, top, title, sub) {
  doc.text(M, top, title.toUpperCase(), { size: 9.5, bold: true, color: RPT.ink });
  if (sub) doc.text(M + CW, top, sub, { size: 7.5, align: 'right', color: RPT.muted });
  doc.line(M, top + 4, M + CW, top + 4, { color: RPT.accent, w: 1 });
  return top + 12;
}

function wrap(text, maxChars) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let cur = '';
  words.forEach(w => {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  });
  if (cur) lines.push(cur);
  return lines;
}

/**
 * state: inputs · r: compute() result · rows: sheetRows(r) · chk: specCheck() or null
 * logo (optional): { jpeg: binary string, w, h } in pixels
 */
function buildSpecSheet(state, r, rows, chk, now = new Date(), logo = null) {
  const company = (state.rptCompany || '').trim();
  const doc = new PdfDoc([company, 'Coal specification sheet', state.rptProduct].filter(Boolean).join(' - '));
  const date = now.toISOString().slice(0, 10);

  // ---- header ----------------------------------------------------------------
  const HH = 78;
  if (logo) {
    const s = Math.min(230 / logo.w, 52 / logo.h);
    doc.image(logo.jpeg, logo.w, logo.h, M, (HH - logo.h * s) / 2 + 2, logo.w * s, logo.h * s);
  } else if (company) {
    doc.text(M, 46, company, { size: 20, bold: true, color: RPT.ink });
  }
  doc.text(A4.w - M, 38, 'COAL SPECIFICATION SHEET', { size: 11, bold: true, align: 'right', color: RPT.ink });
  doc.text(A4.w - M, 52, 'Issued ' + date, { size: 8.5, align: 'right', color: RPT.muted });
  doc.rect(M, HH, CW, 2, RPT.accent);

  // ---- particulars -----------------------------------------------------------
  let y = HH + 26;
  const parts = [['Product', state.rptProduct], ['Reference', state.rptReference],
    ['Analysis source', state.rptSource], ['Prepared by', state.rptPreparedBy]];
  parts.forEach(([k, v], i) => {
    const x = M + (i % 2) * (CW / 2), yy = y + Math.floor(i / 2) * 15;
    doc.text(x, yy, k, { size: 8, color: RPT.muted });
    doc.text(x + 78, yy, v || '-', { size: 9, bold: true });
  });
  y += 38;

  // ---- quality on ARB / ADB / DB ----------------------------------------------
  y = sectionTitle(doc, y, 'Quality', 'ARB = as received · ADB = air dried · DB = dry');
  const cols = [{ w: 190 }, { w: 82, h: 'ARB', s: 'As received' }, { w: 82, h: 'ADB', s: 'Air dried' },
    { w: 82, h: 'DB', s: 'Dry' }, { w: CW - 436, h: 'Unit' }];
  const xs = []; cols.reduce((x, c) => { xs.push(x); return x + c.w; }, M);
  const rh = 16;
  doc.rect(M, y, CW, 26, RPT.head);
  cols.forEach((c, i) => {
    if (!c.h) return;
    const right = i >= 1 && i <= 3, tx = right ? xs[i] + c.w - 6 : xs[i] + 6;
    doc.text(tx, y + 11, c.h, { size: 8.5, bold: true, align: right ? 'right' : 'left' });
    if (c.s) doc.text(tx, y + 21, c.s, { size: 6.5, align: 'right', color: RPT.muted });
  });
  y += 26;
  let zebra = 0;
  rows.forEach(row => {
    if (row.sec) {
      doc.rect(M, y, CW, rh, RPT.sec);
      doc.text(M + 6, y + 11, row.sec.toUpperCase(), { size: 7, bold: true, color: RPT.accent });
      y += rh; zebra = 0; return;
    }
    if (zebra++ % 2 === 1) doc.rect(M, y, CW, rh, RPT.zebra);
    if (row.strong) doc.rect(M, y, 2.5, rh, RPT.accent);
    doc.text(M + 6 + (row.sub ? 8 : 0), y + 11, row.label, { size: 8.5, bold: !!row.strong, color: row.sub ? RPT.muted : RPT.ink });
    row.v.forEach((v, i) => {
      const x = xs[i + 1] + cols[i + 1].w - 6;
      doc.text(x, y + 11, v, { size: 8.5, bold: !!row.strong, align: 'right' });
      if (row.tag) doc.text(x - 40, y + 11, row.tag[i], { size: 6.5, bold: true, align: 'right', color: RPT.accent });
    });
    doc.text(xs[4] + 6, y + 11, row.unit, { size: 8, color: RPT.muted });
    y += rh;
  });
  doc.line(M, y, M + CW, y, { color: RPT.rule, w: 0.6 });
  doc.text(M, y + 12, `Entered as ${Math.round(state.cv).toLocaleString('en-US')} kcal/kg ${cvKey(state.cvB, state.cvNet)}. ` +
    `GAR - NAR = ${Math.round(r.garMinusNar)} kcal/kg. NAR = ${r.units.nar.mjkg.toFixed(2)} GJ/t = ${r.units.nar.mwht.toFixed(3)} MWh/t.`,
    { size: 7.5, color: RPT.muted });
  y += 30;

  // ---- spec check ------------------------------------------------------------
  if (chk) {
    const sp = SPECS[state.spec];
    y = sectionTitle(doc, y, `Check against ${sp.name}`, `globalCOAL SCoTA · ${sp.point} · priced basis ${sp.basisNar.toLocaleString('en-US')} NAR`);
    // right edges of the Limit, This coal and Result columns
    const rx = [M + 6, M + 300, M + 420, M + CW - 6];
    doc.rect(M, y, CW, rh, RPT.head);
    [['Parameter', 0], ['Limit', 1], ['This coal', 2], ['Result', 3]].forEach(([t, i]) =>
      doc.text(rx[i], y + 11, t, { size: 8, bold: true, align: i === 0 ? 'left' : 'right' }));
    y += rh;
    chk.forEach((c, i) => {
      if (i % 2) doc.rect(M, y, CW, rh, RPT.zebra);
      doc.text(rx[0], y + 11, c.label, { size: 8.5 });
      doc.text(rx[1], y + 11, c.limit, { size: 8.5, align: 'right' });
      doc.text(rx[2], y + 11, c.valueText, { size: 8.5, align: 'right', color: c.value === null ? RPT.muted : RPT.ink });
      doc.text(rx[3], y + 11, c.ok === null ? '-' : c.ok ? 'Pass' : 'FAIL',
        { size: 8.5, bold: c.ok === false, align: 'right', color: c.ok === null ? RPT.muted : c.ok ? RPT.pos : RPT.neg });
      y += rh;
    });
    doc.line(M, y, M + CW, y, { color: RPT.rule, w: 0.6 });
    const fails = chk.filter(c => c.ok === false);
    doc.rect(M, y + 8, CW, 20, fails.length ? [250, 234, 232] : [234, 243, 236]);
    doc.text(M + 8, y + 21.5, fails.length ? `Outside ${sp.name}: ${fails.map(f => f.label).join(', ')}.` : `Meets every ${sp.name} limit checked.`,
      { size: 9, bold: true, color: fails.length ? RPT.neg : RPT.pos });
    y += 40;
  }

  // ---- notes -----------------------------------------------------------------
  if (state.rptNotes) {
    y = sectionTitle(doc, y, 'Notes');
    wrap(state.rptNotes, 110).slice(0, 6).forEach(line => { doc.text(M, y + 4, line, { size: 8.5 }); y += 12; });
  }

  // ---- footer ----------------------------------------------------------------
  const fy = A4.h - 68;
  doc.line(M, fy, M + CW, fy, { color: RPT.rule, w: 0.6 });
  const foot = 'Values converted between bases per ISO 1170 from the analysis entered; this is not a certificate of analysis. ' +
    'Net calorific value per ISO 1928 (constant pressure, simplified): net = gross - 5.83 x (M + 8.937 x H), hydrogen ' +
    `${r.h.daf.toFixed(1)}% DAF (${state.hMeasured ? 'measured' : 'assumed'}).` +
    (chk ? ' Specification limits from the globalCOAL SCoTA summary table, to be read with the agreement.' : '');
  wrap(foot, 140).forEach((line, i) => doc.text(M, fy + 12 + i * 10, line, { size: 7, color: RPT.muted }));
  doc.text(M, A4.h - 20, [company, 'Coal specification sheet', date].filter(Boolean).join(' · '), { size: 7, bold: true, color: RPT.muted });
  doc.text(A4.w - M, A4.h - 20, 'Page 1 of 1', { size: 7, align: 'right', color: RPT.muted });
  return doc;
}

if (typeof module !== 'undefined') module.exports = { buildSpecSheet };
