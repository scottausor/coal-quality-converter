/* Engine assertions. Run after any change to engine.js:  node check.js */
const fs = require('fs');
const E = require('./engine.js');
const { DEFAULTS } = require('./params.js');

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

console.log('\n--- mixed-basis input: the same coal entered three ways');
const arb = { ...DEFAULTS };
const R1 = E.compute(arb);
near('default sheet NAR is the 6000 entered', R1.nar, 6000, 1e-6);
const onDb = { ...arb, cv: R1.cv.db.gross, cvB: 'db', cvNet: false,
  ash: R1.prox.db.ash, ashB: 'db', vm: R1.prox.db.vm, vmB: 'db', s: R1.prox.db.s, sB: 'db' };
const onAd = { ...arb, cv: R1.cv.ad.net, cvB: 'ad', cvNet: true,
  ash: R1.prox.ad.ash, ashB: 'ad', vm: R1.prox.ad.vm, vmB: 'ad', s: R1.prox.ad.s, sB: 'ad', h: R1.h.ad, hB: 'ad' };
for (const [name, inp] of [['all on DB (gross CV)', onDb], ['all on ADB (net CV, H on ADB)', onAd]]) {
  const R = E.compute(inp);
  near(name + ': NAR', R.nar, R1.nar, 1e-6);
  near(name + ': ash ARB', R.prox.ar.ash, R1.prox.ar.ash, 1e-9);
  near(name + ': VM ARB', R.prox.ar.vm, R1.prox.ar.vm, 1e-9);
  near(name + ': sulphur ARB', R.prox.ar.s, R1.prox.ar.s, 1e-9);
}
const mixed = { ...arb, cv: R1.cv.ad.gross, cvB: 'ad', cvNet: false, ash: R1.prox.db.ash, ashB: 'db', s: R1.prox.ad.s, sB: 'ad' };
near('mixed bases on one certificate: NAR', E.compute(mixed).nar, R1.nar, 1e-6);
near('6000 NAR at 11% TM is ~7030 GDB (same coal, no water)', R1.cv.db.gross, 7033, 5);

console.log('\n--- globalCOAL spec check');
const { SPECS, SPEC_ORDER } = require('./specs.js');
truthy('all ' + SPEC_ORDER.length + ' specs in the list exist', SPEC_ORDER.every(k => SPECS[k] && SPECS[k].limits.length));
const rb1 = E.specCheck(R1, SPECS.RB1, { hgi: 55, idt: null });
truthy('default coal passes RB1 on CV, TM, VM, ash, S, HGI', rb1.filter(c => c.ok !== null).every(c => c.ok));
truthy('IDT not given is reported, not failed', rb1.find(c => c.label.startsWith('Ash fusion')).ok === null);
const wet = E.specCheck(E.compute({ ...arb, tm: 13 }), SPECS.RB1, {});
truthy('13% TM fails RB1 (max 12%)', wet.find(c => c.label.startsWith('Total moisture')).ok === false);
const low = E.compute({ ...arb, cv: 5800 });
truthy('5800 NAR fails RB1 (min 5850) and passes RB2 (min 5700)',
  E.specCheck(low, SPECS.RB1, {})[0].ok === false && E.specCheck(low, SPECS.RB2, {})[0].ok === true);
const indo = SPECS.INDO3800.limits.find(l => l.p === 'ash');
truthy('INDO ash limit is on ADB', indo.b === 'ad' && indo.max === 8);

console.log('\n--- validation');
truthy('rejects IM above TM', E.compute({ ...DEFAULTS, im: 15, tm: 10 }).errs.length > 0);
truthy('rejects ash on DAF', E.compute({ ...DEFAULTS, ashB: 'daf' }).errs.length > 0);

console.log('\n--- spec sheet PDF');
{
  const P = require('./pdf.js');
  global.A4 = P.A4; global.PdfDoc = P.PdfDoc; global.SPECS = SPECS; Object.assign(global, E);
  global.cvKey = (b, n) => ({ ar: n ? 'NAR' : 'GAR', ad: n ? 'NAD' : 'GAD', db: n ? 'NDB' : 'GDB' })[b];
  const { buildSpecSheet } = require('./report.js');
  const rows = [{ sec: 'Calorific value' },
    { label: 'Gross calorific value', unit: 'kcal/kg', v: ['1', '2', '3'], tag: ['GAR', 'GAD', 'GDB'], strong: true },
    { label: 'Net calorific value', unit: 'kcal/kg', v: ['1', '2', '3'], tag: ['NAR', 'NAD', 'NDB'], strong: true }];
  const pdf = buildSpecSheet({ ...arb, spec: 'RB1', rptProduct: 'Test \u2013 6,000 NAR' }, R1, rows, rb1,
    new Date('2026-01-01'), { jpeg: '\xff\xd8 fake jpeg \xff\xd9', w: 40, h: 10 }).output();
  truthy('starts with %PDF-1.4 and ends with %%EOF', pdf.startsWith('%PDF-1.4') && pdf.trimEnd().endsWith('%%EOF'));
  const startxref = +pdf.match(/startxref\n(\d+)/)[1];
  truthy('startxref points at the xref table', pdf.slice(startxref, startxref + 4) === 'xref');
  const offs = [...pdf.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  truthy('all ' + offs.length + ' xref offsets point at their objects', offs.every((o, i) => pdf.slice(o).startsWith((i + 1) + ' 0 obj')));
  truthy('every stream /Length matches its data', [...pdf.matchAll(/\/Length (\d+)[^]*?>>\nstream\n/g)]
    .every(m => pdf.slice(m.index + m[0].length + +m[1], m.index + m[0].length + +m[1] + 10) === '\nendstream'));
  truthy('ARB, ADB, DB, GAR, NAR, NDB are on the sheet', ['ARB', 'ADB', 'DB', 'GAR', 'NAR', 'NDB'].every(t => pdf.includes('(' + t + ')')));
  truthy('WSI Resources is the default header', /\(WSI Resources/.test(pdf));
  truthy('spec check printed', pdf.includes('(CHECK AGAINST RB1)'));
  truthy('en dash written as WinAnsi 0x96', pdf.includes('(Test \x96 6,000 NAR)'));
  truthy('logo embedded as a DCT image', /\/Subtype \/Image \/Width 40 \/Height 10[^]*\/DCTDecode/.test(pdf));
}

console.log('\n--- spec builder PDF');
{
  // report.js + specreport.js share top-level helpers, so run them together as the page does
  const vm = require('vm');
  const src = ['report.js', 'specreport.js'].map(f => fs.readFileSync(__dirname + '/' + f, 'utf8')).join('\n')
    .replace(/if \(typeof module !== 'undefined'\)[^\n]*\n/g, '');
  const ctx = { PdfDoc: require('./pdf.js').PdfDoc, A4: require('./pdf.js').A4 };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.spec = { product: 'Own Spec 5,500', origin: 'South Africa', delivery: 'FOB Richards Bay', reference: 'REF-1',
    company: 'WSI Resources', notes: 'Line one\nLine two', date: '2026-12-01', rows: [
      { label: 'Net calorific value (NAR)', basis: 'ARB', unit: 'kcal/kg', typ: '5,500', min: '5,300', max: '', rej: '' },
      { label: 'Ash fusion IDT', basis: '-', unit: '°C', typ: '', min: '', max: '', rej: '' },
      { label: 'Total moisture', basis: 'ARB', unit: '%', typ: '12.0', min: '', max: '14.0', rej: '' }] };
  const printed = vm.runInContext('printedRows(spec).map(r => r.label)', ctx);
  truthy('rows without values are left off', printed.length === 2 && !printed.includes('Ash fusion IDT'));
  const pdf = vm.runInContext("buildProductSpec(spec, [['typ','Typical'],['min','Min'],['max','Max']], null).output()", ctx);
  const sx = +pdf.match(/startxref\n(\d+)/)[1];
  const offs = [...pdf.slice(sx).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  truthy('product spec PDF xref is valid', pdf.slice(sx, sx + 4) === 'xref' && offs.every((o, i) => pdf.slice(o).startsWith((i + 1) + ' 0 obj')));
  truthy('product name, values and WSI header printed', ['(Own Spec 5,500)', '(5,300)', '(14.0)', '(WSI Resources)'].every(t => pdf.includes(t)));
  truthy('an unused value column is not printed', !pdf.includes('(Rejection)'));
}

console.log('\n--- full spec (by basis): calculated cells agree with the converter');
{
  const F = require('./fullspec.js');
  Object.assign(global, E);
  const full = F.fullDefault();
  const row = l => full.rows.find(r => r.label === l);
  // a dry-basis certificate, typed in as received
  row('Moisture').v.ar = '11.0'; row('Moisture').v.ad = '3.0';
  row('Gross calorific value').v.db = '7,050'; row('Ash').v.db = '15.2';
  row('Volatile matter').v.db = '26.5'; row('Total sulphur').v.db = '0.85';
  const c = F.fullCalc(full);
  const cell = (l, b) => c.cells[full.rows.indexOf(row(l))][b];
  const R = E.compute({ cv: 7050, cvB: 'db', cvNet: false, tm: 11, im: 3, ash: 15.2, ashB: 'db', vm: 26.5, vmB: 'db', s: 0.85, sB: 'db', h: 5, hB: 'daf' });
  const n = t => parseFloat(String(t).replace(/,/g, ''));
  ['ar', 'ad', 'daf'].forEach(b => near(`GCV ${b.toUpperCase()}`, n(cell('Gross calorific value', b).text), R.cv[b].gross, 0.5));
  ['ar', 'ad', 'db', 'daf'].forEach(b => near(`NCV ${b.toUpperCase()} (H 5% DAF)`, n(cell('Net calorific value', b).text), R.cv[b].net, 0.5));
  ['ar', 'ad'].forEach(b => near(`ash ${b.toUpperCase()}`, n(cell('Ash', b).text), R.prox[b].ash, 0.05));
  ['ar', 'ad', 'daf'].forEach(b => near(`VM ${b.toUpperCase()}`, n(cell('Volatile matter', b).text), R.prox[b].vm, 0.05));
  ['ar', 'ad', 'daf'].forEach(b => near(`sulphur ${b.toUpperCase()}`, n(cell('Total sulphur', b).text), R.prox[b].s, 0.005));
  ['ar', 'ad', 'db'].forEach(b => near(`fixed carbon ${b.toUpperCase()} by difference`, n(cell('Fixed carbon', b).text), R.prox[b].fc, 0.1));
  truthy('typed cells stay as typed', cell('Gross calorific value', 'db').text === '7,050' && !cell('Gross calorific value', 'db').calc);
  truthy('calculated cells are flagged', cell('Ash', 'ar').calc && cell('Net calorific value', 'ar').calc);
  truthy('DB and DAF moisture are zero', cell('Moisture', 'db').text === '0.0' && cell('Moisture', 'daf').text === '0.0');
  truthy('DAF ash is zero', cell('Ash', 'daf').text === '0.0');
  const noMoist = F.fullDefault(); noMoist.rows.find(r => r.label === 'Ash').v.ar = '14';
  const cm = F.fullCalc(noMoist);
  truthy('without moisture nothing is calculated, and it says why', /moisture/i.test(cm.why) && cm.cells.every(r => Object.values(r).every(x => !x.calc)));
  const off = JSON.parse(JSON.stringify(full)); off.auto = false;
  truthy('calculation off: only typed cells', F.fullCalc(off).cells.every(r => Object.values(r).every(x => !x.calc)));
  const hTyped = JSON.parse(JSON.stringify(full)); hTyped.rows.find(r => r.role === 'h').v.daf = '5.5';
  const RH = E.compute({ cv: 7050, cvB: 'db', cvNet: false, tm: 11, im: 3, ash: 15.2, ashB: 'db', vm: 26.5, vmB: 'db', s: 0.85, sB: 'db', h: 5.5, hB: 'daf' });
  const ch = F.fullCalc(hTyped);
  near('NAR uses a typed hydrogen (5.5% DAF)', n(ch.cells[hTyped.rows.findIndex(r => r.cv === 'net')].ar.text), RH.nar, 0.5);

  // the PDF
  const vm = require('vm');
  const src = ['engine.js', 'report.js', 'fullspec.js'].map(f => fs.readFileSync(__dirname + '/' + f, 'utf8')).join('\n')
    .replace(/if \(typeof module !== 'undefined'\) \{[\s\S]*?\n\}/g, '').replace(/if \(typeof module !== 'undefined'\)[^\n]*\n/g, '');
  const ctx = { PdfDoc: require('./pdf.js').PdfDoc, A4: require('./pdf.js').A4 };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  ctx.spec = { product: 'Full Spec Test', company: 'WSI Resources', date: '2026-12-01', notes: '', rows: [], full };
  const pdf = vm.runInContext('buildFullSpec(spec, null).output()', ctx);
  const sx = +pdf.match(/startxref\n(\d+)/)[1];
  const offs = [...pdf.slice(sx).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  truthy('full spec PDF xref is valid', pdf.slice(sx, sx + 4) === 'xref' && offs.every((o, i) => pdf.slice(o).startsWith((i + 1) + ' 0 obj')));
  truthy('ARB / ADB / DB / DAF columns and GDAF / NAR tags printed', ['(ARB)', '(ADB)', '(DB)', '(DAF)', '(GDAF)', '(NAR)', '(7,050)'].every(t => pdf.includes(t)));
  truthy('conversion basis is stated on the sheet', pdf.includes('total moisture 11% \\(ARB\\)'));
  ctx.spec.full = { ...full, cols: { ar: true, ad: false, db: true, daf: false } };
  const pdf2 = vm.runInContext('buildFullSpec(spec, null).output()', ctx);
  truthy('hidden columns are left off', !pdf2.includes('(ADB)') && !pdf2.includes('(DAF)') && pdf2.includes('(DB)'));
}

console.log('\n--- defaults');
console.log('   ' + ['ar', 'ad', 'db'].map(b => b.toUpperCase() + ' G' + R1.cv[b].gross.toFixed(0) + ' / N' + R1.cv[b].net.toFixed(0)).join('   '));

console.log(fails ? `\n${fails} assertion(s) FAILED` : '\nassertions OK');
process.exit(fails ? 1 : 0);
