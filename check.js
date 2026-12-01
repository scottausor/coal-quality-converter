/* Engine assertions. Run after any change to engine.js:  node check.js */
const E = require('./engine.js');
const { DEFAULTS, PRESETS } = require('./params.js');

let fails = 0;
function near(name, got, want, tol = 0.01) {
  const ok = isFinite(got) && Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name.padEnd(50) + (+got).toFixed(4) + (ok ? '' : '   want ' + want));
}
function truthy(name, cond) {
  if (!cond) fails++;
  console.log((cond ? '  ok   ' : '  FAIL ') + name);
}

console.log('\n--- units');
const u = E.units(6000);
near('6000 kcal/kg = 25.1208 MJ/kg', u.mjkg, 25.1208, 1e-4);
near('6000 kcal/kg = 10800 Btu/lb', u.btulb, 10800, 1e-9);
near('6000 kcal/kg = 6.978 MWh/t', u.mwht, 6.978, 1e-3);
near('6000 kcal/kg = 23.81 MMBtu/t', u.mmbtut, 23.8099, 1e-3);
near('latent heat 5.833 kcal/kg per % water', E.LATENT, 5.8326, 1e-3);

console.log('\n--- moisture bases (textbook example: GAD 6500, IM 4, TM 12, ash 10 ad)');
const q = { tm: 12, im: 4, ashAd: 10, sAd: 0.8, vmAd: 28, hDaf: 5 };
const t = E.cvTable(6500, 'GAD', q);
near('GAR = GAD x 88/96', t.ar.gross, 6500 * 88 / 96, 1e-9);
near('GDB = GAD x 100/96', t.db.gross, 6500 * 100 / 96, 1e-9);
near('GDAF = GAD x 100/86', t.daf.gross, 6500 * 100 / 86, 1e-9);
const pr = E.proximate(q);
near('ash ar = 10 x 88/96', pr.ar.ash, 10 * 88 / 96, 1e-9);
near('sulphur db = 0.8 x 100/96', pr.db.s, 0.8 * 100 / 96, 1e-9);
near('proximate sums to 100 on AD', pr.ad.m + pr.ad.ash + pr.ad.vm + pr.ad.fc, 100, 1e-9);
near('proximate sums to 100 on AR', pr.ar.m + pr.ar.ash + pr.ar.vm + pr.ar.fc, 100, 1e-9);

console.log('\n--- gross to net');
// H_ar = 5 x (100 - 12 - 9.1667) / 100 = 3.9417 ; deduction = 5.8326 x (12 + 8.937 x 3.9417)
const hAr = 5 * (100 - 12 - 10 * 88 / 96) / 100;
near('hydrogen ar from daf', E.hydrogen('ar', q), hAr, 1e-9);
near('NAR = GAR - 5.83 (TM + 8.937 H)', t.ar.net, t.ar.gross - E.LATENT * (12 + 8.937 * hAr), 1e-9);
truthy('GAR - NAR in the usual 250-330 kcal/kg band', t.ar.gross - t.ar.net > 250 && t.ar.gross - t.ar.net < 330);
truthy('net < gross on every basis', E.BASES.every(b => t[b].net < t[b].gross));

console.log('\n--- round trips: every basis back to the same coal');
for (const cb of Object.keys(E.CV_BASES)) {
  const b = E.CV_BASES[cb];
  const v = b.net ? t[b.basis].net : t[b.basis].gross;
  const back = E.cvTable(v, cb, q);
  near(`${cb.padEnd(4)} ${v.toFixed(1)} -> GAD`, back.ad.gross, 6500, 1e-6);
}

console.log('\n--- price');
const s = { ...DEFAULTS, ...PRESETS.hi.p };
const r = E.compute(s);
near('pro rata: price x NAR / 6000', r.price.base + r.price.cvAdj, 100 * r.nar / 6000, 1e-9);
near('no penalty inside spec', r.price.sPen + r.price.ashPen, 0, 1e-12);
const dirty = E.compute({ ...s, sAd: 1.1 });     // ~1.0% ar... push over
const sAr = dirty.prox.ar.s;
near('sulphur penalty = over/0.1 x rate', dirty.price.sPen, -Math.max(0, sAr - 1.0) / 0.1 * 1.0, 1e-9);
truthy('rejects coal over the sulphur reject limit', E.compute({ ...s, sAd: 2 }).price.reject.length > 0);
near('$/GJ x GJ/t = $/t', r.price.perGj * E.units(r.nar).mjkg, r.price.final, 1e-9);
near('energy-equivalent price at same CV is unchanged', E.equivalent(r.price.final, r.nar, r.nar), r.price.final, 1e-12);

console.log('\n--- validation');
truthy('rejects IM above TM', E.compute({ ...DEFAULTS, im: 15, tm: 10 }).errs.length > 0);

console.log('\n--- spec sheet PDF');
{
  const P = require('./pdf.js');
  global.A4 = P.A4; global.PdfDoc = P.PdfDoc; Object.assign(global, E);
  const { buildSpecSheet } = require('./report.js');
  const pdf = buildSpecSheet({ ...s, rptCompany: 'Example Co', rptProduct: 'Test – 6,000 NAR' }, r,
    new Date('2026-01-01'), { jpeg: '\xff\xd8 fake jpeg \xff\xd9', w: 40, h: 10 }).output();
  truthy('starts with %PDF-1.4 and ends with %%EOF', pdf.startsWith('%PDF-1.4') && pdf.trimEnd().endsWith('%%EOF'));
  const startxref = +pdf.match(/startxref\n(\d+)/)[1];
  truthy('startxref points at the xref table', pdf.slice(startxref, startxref + 4) === 'xref');
  const offs = [...pdf.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  truthy(`all ${offs.length} xref offsets point at their objects`,
    offs.every((o, i) => pdf.slice(o).startsWith(`${i + 1} 0 obj`)));
  truthy('every stream /Length matches its data', [...pdf.matchAll(/\/Length (\d+)[^]*?>>\nstream\n/g)]
    .every(m => pdf.slice(m.index + m[0].length + +m[1], m.index + m[0].length + +m[1] + 10) === '\nendstream'));
  truthy('GAR, NAR and the three bases are on the sheet', ['ARB', 'ADB', 'DB', 'Gross calorific value', 'Net calorific value']
    .every(t => pdf.includes(`(${t})`)));
  truthy('en dash written as WinAnsi 0x96', pdf.includes('(Test \x96 6,000 NAR)'));
  truthy('logo embedded as a DCT image', /\/Subtype \/Image \/Width 40 \/Height 10[^]*\/DCTDecode/.test(pdf));
}

console.log('\n--- defaults');
console.log(`   NAR ${r.nar.toFixed(0)}  GAR ${r.gar.toFixed(0)}  GAR-NAR ${r.garMinusNar.toFixed(0)}  ` +
  `price ${r.price.final.toFixed(2)} $/t  ${r.price.perGj.toFixed(3)} $/GJ`);
if (r.tmSensitivity) console.log(`   +1% TM: ${r.tmSensitivity.dNar.toFixed(1)} kcal/kg NAR, ${r.tmSensitivity.dPrice.toFixed(2)} $/t`);

console.log(fails ? `\n${fails} assertion(s) FAILED` : '\nassertions OK');
process.exit(fails ? 1 : 0);
