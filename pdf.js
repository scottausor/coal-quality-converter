/* ============================================================================
   MINIMAL PDF WRITER
   Text, lines and filled rectangles on A4 pages, in the two built-in
   Helvetica fonts. No dependencies, works offline, so the page stays a
   single self-contained file. Coordinates are points from the TOP-LEFT.
   ========================================================================= */

const A4 = { w: 595.28, h: 841.89 };

/* Unicode -> WinAnsi byte for the few non-ASCII characters a report uses. */
const WINANSI = { '€': 0x80, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92,
  '“': 0x93, '”': 0x94, '•': 0x95, '…': 0x85 };
const SUBST = { '−': '-', '≤': '<=', '≥': '>=', '≈': '~', '→': '->' };

function winAnsi(str) {
  let out = '';
  for (const ch of String(str)) {
    if (SUBST[ch]) { out += SUBST[ch]; continue; }
    const c = ch.codePointAt(0);
    if (c < 0x80 || (c >= 0xa0 && c <= 0xff)) out += String.fromCharCode(c);
    else if (WINANSI[ch]) out += String.fromCharCode(WINANSI[ch]);
    else out += '?';
  }
  return out;
}
const pdfStr = s => '(' + winAnsi(s).replace(/[\\()]/g, m => '\\' + m) + ')';

/* Helvetica advance widths (per 1000 em) for the characters used in tables;
   anything else falls back to an average. Good enough to right-align numbers. */
const W_REG = { ' ': 278, ',': 278, '.': 278, '-': 333, '+': 584, '%': 889, '/': 278, '(': 333, ')': 333,
  ':': 278, '$': 556, 'i': 222, 'l': 222, 'j': 222, 't': 278, 'f': 278, 'r': 333, 'I': 278,
  'm': 833, 'w': 722, 'M': 833, 'W': 944 };
const W_BOLD = { ' ': 278, ',': 278, '.': 278, '-': 333, '+': 584, '%': 889, '/': 278, '(': 333, ')': 333,
  ':': 333, '$': 556, 'i': 278, 'l': 278, 'j': 278, 't': 333, 'f': 333, 'r': 389, 'I': 278,
  'm': 889, 'w': 778, 'M': 833, 'W': 944 };
function textWidth(s, size, bold) {
  const tbl = bold ? W_BOLD : W_REG;
  let w = 0;
  for (const ch of winAnsi(s)) {
    if (tbl[ch] !== undefined) w += tbl[ch];
    else if (ch >= '0' && ch <= '9') w += 556;
    else if (ch >= 'A' && ch <= 'Z') w += bold ? 722 : 667;
    else w += bold ? 590 : 540;
  }
  return w * size / 1000;
}

const rgb = c => c.map(v => (v / 255).toFixed(3)).join(' ');

class PdfDoc {
  constructor(title) { this.title = title || 'Document'; this.pages = []; this.images = []; this.addPage(); }
  addPage() { this.cur = []; this.pages.push(this.cur); return this; }

  /** Place a baseline JPEG. `jpeg` is a binary string (one char per byte);
      pxW/pxH are its pixel size. Drawn at x, top with width w, height h (pt). */
  image(jpeg, pxW, pxH, x, top, w, h) {
    const name = 'Im' + (this.images.length + 1);
    this.images.push({ name, jpeg, pxW, pxH });
    this.cur.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(A4.h - top - h).toFixed(2)} cm /${name} Do Q`);
    return this;
  }
  y(top) { return (A4.h - top).toFixed(2); }

  text(x, top, s, o = {}) {
    const size = o.size || 9, bold = !!o.bold;
    let xx = x;
    if (o.align === 'right') xx = x - textWidth(s, size, bold);
    else if (o.align === 'center') xx = x - textWidth(s, size, bold) / 2;
    this.cur.push(`BT ${rgb(o.color || [20, 20, 20])} rg /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${xx.toFixed(2)} ${this.y(top)} Tm ${pdfStr(s)} Tj ET`);
    return this;
  }
  line(x1, t1, x2, t2, o = {}) {
    this.cur.push(`${(o.w || 0.5).toFixed(2)} w ${rgb(o.color || [150, 150, 150])} RG ${x1.toFixed(2)} ${this.y(t1)} m ${x2.toFixed(2)} ${this.y(t2)} l S`);
    return this;
  }
  rect(x, top, w, h, fill) {
    this.cur.push(`${rgb(fill)} rg ${x.toFixed(2)} ${(A4.h - top - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    return this;
  }

  /** The whole file as a binary string (one char = one byte). */
  output() {
    const objs = [];
    const add = body => { objs.push(body); return objs.length; };
    const catalog = add(null), pages = add(null);
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const xobj = this.images.map(im => `/${im.name} ` + add(
      `<< /Type /XObject /Subtype /Image /Width ${im.pxW} /Height ${im.pxH} /ColorSpace /DeviceRGB ` +
      `/BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n${im.jpeg}\nendstream`) + ' 0 R').join(' ');
    const kids = this.pages.map(ops => {
      const stream = ops.join('\n');
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      return add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] ` +
        `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xobj ? ` /XObject << ${xobj} >>` : ''} >> /Contents ${content} 0 R >>`);
    });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pages} 0 R >>`;
    objs[pages - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Title ${pdfStr(this.title)} /Producer (Coal Quality Converter) >>`);

    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets = [];
    objs.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
      offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return out;
  }

  /** Bytes for a Blob or for fs.writeFileSync. */
  bytes() {
    const s = this.output();
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
    return b;
  }
}

if (typeof module !== 'undefined') module.exports = { PdfDoc, A4, textWidth, winAnsi };
