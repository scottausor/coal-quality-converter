/* ============================================================================
   PRODUCT SPECIFICATION PDF (spec builder)
   Same look as the converter's spec sheet: logo or company name, title,
   particulars, then the parameter table with only the value columns used.
   Uses RPT, M, CW, sectionTitle and wrap from report.js.
   ========================================================================= */

/** Rows that go on the sheet: named, with at least one value. */
function printedRows(spec) {
  return spec.rows.filter(r => String(r.label || '').trim() && ['typ', 'min', 'max', 'rej'].some(k => String(r[k] || '').trim()));
}

/** spec: builder state · cols: [[key, label], ...] value columns to print */
function buildProductSpec(spec, cols, logo = null, now = new Date()) {
  const company = (spec.company || '').trim();
  const doc = new PdfDoc([company, 'Product specification', spec.product].filter(Boolean).join(' - '));
  const date = (spec.date || '').trim() || now.toISOString().slice(0, 10);

  // ---- header ----------------------------------------------------------------
  const HH = 78;
  if (logo) {
    const s = Math.min(230 / logo.w, 52 / logo.h);
    doc.image(logo.jpeg, logo.w, logo.h, M, (HH - logo.h * s) / 2 + 2, logo.w * s, logo.h * s);
  } else if (company) {
    doc.text(M, 46, company, { size: 20, bold: true, color: RPT.ink });
  }
  doc.text(A4.w - M, 38, 'PRODUCT SPECIFICATION', { size: 11, bold: true, align: 'right', color: RPT.ink });
  doc.text(A4.w - M, 52, date, { size: 8.5, align: 'right', color: RPT.muted });
  doc.rect(M, HH, CW, 2, RPT.accent);

  // ---- title and particulars -----------------------------------------------
  let y = HH + 34;
  doc.text(M, y, spec.product || 'Product specification', { size: 16, bold: true, color: RPT.ink });
  y += 22;
  const parts = [['Origin', spec.origin], ['Delivery', spec.delivery], ['Reference', spec.reference], ['Prepared by', spec.preparedBy]]
    .filter(([, v]) => String(v || '').trim());
  parts.forEach(([k, v], i) => {
    const x = M + (i % 2) * (CW / 2), yy = y + Math.floor(i / 2) * 15;
    doc.text(x, yy, k, { size: 8, color: RPT.muted });
    doc.text(x + 70, yy, v, { size: 9, bold: true });
  });
  y += Math.ceil(parts.length / 2) * 15 + 14;

  // ---- parameters ------------------------------------------------------------
  y = sectionTitle(doc, y, 'Specification', 'ARB = as received · ADB = air dried · DB = dry · DAF = dry ash free');
  const valW = 72, fixedW = 52 + 56;                 // basis + unit columns
  const labelW = CW - fixedW - cols.length * valW;
  const rh = 17;
  doc.rect(M, y, CW, rh, RPT.head);
  let x = M + 6;
  doc.text(x, y + 11.5, 'Parameter', { size: 8, bold: true });
  doc.text(M + labelW + 6, y + 11.5, 'Basis', { size: 8, bold: true });
  doc.text(M + labelW + 58, y + 11.5, 'Unit', { size: 8, bold: true });
  cols.forEach(([, l], i) => doc.text(M + labelW + fixedW + (i + 1) * valW - 6, y + 11.5, l, { size: 8, bold: true, align: 'right' }));
  y += rh;
  printedRows(spec).forEach((r, i) => {
    if (y > A4.h - 120) { doc.addPage(); y = 50; }
    if (i % 2) doc.rect(M, y, CW, rh, RPT.zebra);
    doc.text(M + 6, y + 11.5, r.label, { size: 8.5 });
    doc.text(M + labelW + 6, y + 11.5, r.basis === '-' ? '' : r.basis, { size: 8.5, color: RPT.muted });
    doc.text(M + labelW + 58, y + 11.5, r.unit || '', { size: 8.5, color: RPT.muted });
    cols.forEach(([k], j) => doc.text(M + labelW + fixedW + (j + 1) * valW - 6, y + 11.5, String(r[k] || ''),
      { size: 8.5, bold: k === 'typ', align: 'right' }));
    y += rh;
  });
  doc.line(M, y, M + CW, y, { color: RPT.rule, w: 0.6 });
  y += 26;

  // ---- notes -----------------------------------------------------------------
  if (String(spec.notes || '').trim()) {
    y = sectionTitle(doc, y, 'Notes');
    String(spec.notes).split(/\n/).forEach(par => {
      wrap(par, 110).forEach(line => {
        if (y > A4.h - 90) return;
        doc.text(M, y + 4, line, { size: 8.5 }); y += 12;
      });
    });
  }

  // ---- footer (every page) ---------------------------------------------------
  const pages = doc.pages.length;
  doc.pages.forEach((p, i) => {
    doc.cur = p;
    const fy = A4.h - 50;
    doc.line(M, fy, M + CW, fy, { color: RPT.rule, w: 0.6 });
    doc.text(M, fy + 12, 'Typical values are indicative. Only the limits agreed in the sales contract are binding.', { size: 7, color: RPT.muted });
    doc.text(M, A4.h - 20, [company, 'Product specification', spec.reference || spec.product].filter(Boolean).join(' · '), { size: 7, bold: true, color: RPT.muted });
    doc.text(A4.w - M, A4.h - 20, `Page ${i + 1} of ${pages}`, { size: 7, align: 'right', color: RPT.muted });
  });
  return doc;
}

if (typeof module !== 'undefined') module.exports = { buildProductSpec, printedRows };
