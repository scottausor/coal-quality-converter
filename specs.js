/* ============================================================================
   globalCOAL SCoTA QUALITY SPECIFICATIONS (thermal coal)
   Source: globalCOAL, "Coal Specifications for SCoTA" summary table,
   https://www.globalcoal.com/scota/specifications, read 2026-12-01.
   globalCOAL says the table is for convenience and should only be used with
   the agreement itself. Check it before relying on a limit.

   Each limit: p = parameter, b = basis it is stated on, min / max.
     p: nar (net CV as received), gar, tm, im, vm, ash, s, hgi, idt
     b: ar | ad | db | daf     (not used for nar / gar / tm / im / hgi / idt)
   ========================================================================= */

const SA_LIKE = (o) => o;   // readability helper for the origin tables below

const SPECS = {
  NEWC: { name: 'NEWC', point: 'FOB Newcastle', basisNar: 6000, limits: [
    { p: 'nar', min: 5850 }, { p: 'tm', max: 15 }, { p: 'vm', b: 'ar', min: 27, max: 35 },
    { p: 'ash', b: 'ar', max: 14 }, { p: 's', b: 'ar', max: 0.75 }, { p: 'hgi', min: 45, max: 70 }] },
  NCIG: { name: 'NCIG', point: 'FOB Newcastle (NCIG)', basisNar: 6000, limits: [
    { p: 'nar', min: 5850 }, { p: 'tm', max: 15 }, { p: 'vm', b: 'ar', min: 27, max: 35 },
    { p: 'ash', b: 'ar', max: 14 }, { p: 's', b: 'ar', max: 0.75 }, { p: 'hgi', min: 45, max: 70 }] },
  HAAUS: { name: 'High Ash Australia', point: 'FOB Australia', basisNar: 5500, limits: [
    { p: 'nar', min: 5300 }, { p: 'tm', max: 15 }, { p: 'vm', b: 'ad', min: 23, max: 32 },
    { p: 'ash', b: 'ar', max: 23 }, { p: 's', b: 'ad', max: 1.0 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1200 }] },
  RB1: { name: 'RB1', point: 'FOB Richards Bay', basisNar: 6000, limits: [
    { p: 'nar', min: 5850 }, { p: 'tm', max: 12 }, { p: 'vm', b: 'ar', min: 22 },
    { p: 'ash', b: 'ar', max: 15 }, { p: 's', b: 'ar', max: 1.0 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1250 }] },
  RB2: { name: 'RB2 5700', point: 'FOB Richards Bay', basisNar: 6000, limits: [
    { p: 'nar', min: 5700 }, { p: 'tm', max: 13 }, { p: 'vm', b: 'ar', min: 21 },
    { p: 'ash', b: 'ar', max: 17 }, { p: 's', b: 'ar', max: 1.0 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1250 }] },
  RB3: { name: 'RB3', point: 'FOB Richards Bay', basisNar: 5500, limits: [
    { p: 'nar', min: 5300 }, { p: 'tm', max: 14 }, { p: 'vm', b: 'ar', min: 20 },
    { p: 'ash', b: 'ar', max: 23 }, { p: 's', b: 'ar', max: 1.0 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1150 }] },
  RB3_5200: { name: 'RB3 5200', point: 'FOB Richards Bay', basisNar: 5500, limits: [
    { p: 'nar', min: 5200 }, { p: 'tm', max: 14 }, { p: 'vm', b: 'ar', min: 20 },
    { p: 'ash', b: 'ar', max: 23 }, { p: 's', b: 'ar', max: 1.0 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1150 }] },
  RB4: { name: 'RB4 4800', point: 'FOB Richards Bay', basisNar: 4800, limits: [
    { p: 'nar', min: 4500 }, { p: 'tm', max: 14 }, { p: 'vm', b: 'ar', min: 18 },
    { p: 'ash', b: 'ar', max: 32 }, { p: 's', b: 'ar', max: 1.2 }, { p: 'hgi', min: 45, max: 70 },
    { p: 'idt', min: 1150 }] },
  COL5700: { name: 'COL 5700', point: 'FOB Colombia', basisNar: 6000, limits: [
    { p: 'nar', min: 5700 }, { p: 'tm', max: 17 }, { p: 'vm', b: 'ar', min: 31, max: 37 },
    { p: 'vm', b: 'daf', max: 48 }, { p: 'ash', b: 'ar', max: 12 }, { p: 's', b: 'ar', max: 0.85 },
    { p: 'hgi', min: 45, max: 70 }, { p: 'idt', min: 1150 }] },
  INDO3800: { name: 'FOB INDO 3800', point: 'FOB Indonesia', basisNar: 3800, limits: [
    { p: 'nar', min: 3500 }, { p: 'tm', max: 39 }, { p: 'vm', b: 'ad', min: 35, max: 45 },
    { p: 'ash', b: 'ad', max: 8 }, { p: 's', b: 'ad', max: 0.5 }],
    note: 'Rejection limits shown. Typical: 3,800 NAR, 4,200 GAR, 36% TM, 12% IM (ADB), 40% VM, 6% ash, 0.4% S (ADB), HGI 50.' },
};

/* DES ARA and DES ARA 5700: one column per origin in the SCoTA table. */
const ARA = {
  //            TM   VMmin VMmax ash   S     IDT
  Aus: [[15, 24, 35, 15, 0.75, 1250], [15, 24, 35, 17, 0.85, 1250]],
  Col: [[14, 31, 37, 11, 0.85, 1170], [17, 31, 37, 12, 0.85, 1150]],
  Pol: [[14, 25, 32, 15, 1.0, 1150], [14, 25, 32, 15, 1.0, 1150]],
  Rus: [[14, 26, 35, 15, 0.75, 1250], [15, 26, 35, 15, 0.75, 1200]],
  SA:  [[12, 22, null, 15, 1.0, 1250], [13, 21, null, 17, 1.0, 1250]],
  USA: [[12, 27, 35, 14, 1.0, 1430], [15, 27, 35, 15, 1.0, 1250]],
};
const ORIGIN = { Aus: 'Australia', Col: 'Colombia', Pol: 'Poland', Rus: 'Russia', SA: 'South Africa', USA: 'USA' };
Object.entries(ARA).forEach(([o, rows]) => {
  rows.forEach(([tm, vmMin, vmMax, ash, s, idt], i) => {
    const nar = i ? 5700 : 5850;
    const limits = [{ p: 'nar', min: nar }, { p: 'tm', max: tm },
      { p: 'vm', b: 'ar', min: vmMin, ...(vmMax ? { max: vmMax } : {}) },
      { p: 'ash', b: 'ar', max: ash }, { p: 's', b: 'ar', max: s }, { p: 'hgi', min: 45, max: 70 }, { p: 'idt', min: idt }];
    if (i && o === 'Col') limits.splice(3, 0, { p: 'vm', b: 'daf', max: 48 });
    SPECS[`ARA${i ? '5700' : ''}_${o}`] = SA_LIKE({ name: `DES ARA${i ? ' 5700' : ''} (${ORIGIN[o]})`, point: 'DES ARA', basisNar: 6000, limits });
  });
});

const SPEC_ORDER = ['RB1', 'RB2', 'RB3', 'RB3_5200', 'RB4', 'NEWC', 'NCIG', 'HAAUS', 'COL5700', 'INDO3800',
  ...Object.keys(ARA).map(o => 'ARA_' + o), ...Object.keys(ARA).map(o => 'ARA5700_' + o)];

if (typeof module !== 'undefined') module.exports = { SPECS, SPEC_ORDER };
