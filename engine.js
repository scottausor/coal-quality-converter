/* ============================================================================
   COAL QUALITY ENGINE
   Pure calculation, no DOM.

   Bases (ISO 1170 / ASTM D3180):
     AR   as received          moisture = total moisture TM
     AD   air dried            moisture = inherent moisture IM (the lab basis)
     DB   dry                  moisture = 0
     DAF  dry, ash free        moisture = 0, ash = 0
   Gross -> net (constant pressure, simplified ISO 1928):
     net = gross - 5.83 x (M + 8.937 x H)          kcal/kg, M and H in %
   5.83 kcal/kg per % is the latent heat of water at 25 C (2442 kJ/kg);
   8.937 is the mass of water formed per unit mass of hydrogen burned.
   ========================================================================= */

const KCAL_KJ = 4.1868;
const LATENT = 2442 / KCAL_KJ / 100;   // 5.833 kcal/kg per 1% of water
const H2O_PER_H = 8.937;

const BASES = ['ar', 'ad', 'db', 'daf'];
const CV_BASES = {
  NAR: { basis: 'ar', net: true, label: 'NAR - net as received' },
  GAR: { basis: 'ar', net: false, label: 'GAR - gross as received' },
  NAD: { basis: 'ad', net: true, label: 'NAD - net air dried' },
  GAD: { basis: 'ad', net: false, label: 'GAD - gross air dried' },
  GDB: { basis: 'db', net: false, label: 'GDB - gross dry' },
  GDAF: { basis: 'daf', net: false, label: 'GDAF - gross dry ash free' },
};

/** Factor that converts a property from the AD basis to `basis`. */
function fromAd(basis, q) {
  const { tm, im, ashAd } = q;
  switch (basis) {
    case 'ar': return (100 - tm) / (100 - im);
    case 'ad': return 1;
    case 'db': return 100 / (100 - im);
    case 'daf': return 100 / (100 - im - ashAd);
  }
  throw new Error('unknown basis ' + basis);
}

function moisture(basis, q) {
  return basis === 'ar' ? q.tm : basis === 'ad' ? q.im : 0;
}

/** Ash, sulphur and volatile matter on every basis (inputs are AD). */
function proximate(q) {
  const out = {};
  BASES.forEach(b => {
    const f = fromAd(b, q);
    out[b] = {
      m: moisture(b, q),
      ash: b === 'daf' ? 0 : q.ashAd * f,
      s: q.sAd * f,
      vm: q.vmAd * f,
      fc: 100 - moisture(b, q) - (b === 'daf' ? 0 : q.ashAd * f) - q.vmAd * f,
    };
  });
  return out;
}

/** Hydrogen (excluding moisture) on a basis, from the DAF value. */
function hydrogen(basis, q) {
  if (basis === 'daf') return q.hDaf;
  return q.hDaf * fromAd(basis, q) / fromAd('daf', q);
}

/** Gross minus net on a basis, kcal/kg. */
function netDeduction(basis, q) {
  return LATENT * (moisture(basis, q) + H2O_PER_H * hydrogen(basis, q));
}

/** Gross CV on the air-dried basis from a value on any basis. */
function toGad(value, cvBasis, q) {
  const cb = CV_BASES[cvBasis];
  if (!cb) throw new Error('unknown CV basis ' + cvBasis);
  const gross = cb.net ? value + netDeduction(cb.basis, q) : value;
  return gross / fromAd(cb.basis, q);
}

/** Gross and net CV on every basis. */
function cvTable(value, cvBasis, q) {
  const gad = toGad(value, cvBasis, q);
  const out = {};
  BASES.forEach(b => {
    const gross = gad * fromAd(b, q);
    out[b] = { gross, net: gross - netDeduction(b, q) };
  });
  return out;
}

/** One calorific value (kcal/kg) in every common unit. */
function units(kcal) {
  const mj = kcal * KCAL_KJ / 1000;
  return {
    kcal,
    mjkg: mj,                 // MJ/kg = GJ/t
    btulb: kcal * 1.8,        // 1 kcal/kg = 1.8 Btu/lb
    mmbtut: mj * 0.947817,    // MMBtu per tonne
    mwht: mj / 3.6,           // MWh per tonne
  };
}

/** Price and penalties. `c` is the contract: reference NAR, limits, rates. */
function price(nar, prox, c) {
  const base = c.basePrice;
  const cvAdj = c.proRata ? base * (nar / c.refKcal) - base : 0;
  const sAr = prox.ar.s, ashAr = prox.ar.ash;
  const sOver = Math.max(0, sAr - c.sMax);
  const ashOver = Math.max(0, ashAr - c.ashMax);
  const sPen = -(sOver / 0.1) * c.sPenPer01;
  const ashPen = -ashOver * c.ashPenPer1;
  const final = base + cvAdj + sPen + ashPen;
  const reject = [];
  if (nar < c.cvReject) reject.push(`NAR ${nar.toFixed(0)} below ${c.cvReject}`);
  if (sAr > c.sReject) reject.push(`sulphur ${sAr.toFixed(2)}% above ${c.sReject}%`);
  if (ashAr > c.ashReject) reject.push(`ash ${ashAr.toFixed(1)}% above ${c.ashReject}%`);
  const gj = units(nar).mjkg;
  return {
    base, cvAdj, sPen, ashPen, final, reject,
    perGj: final / gj,
    perMmbtu: final / (gj * 0.947817),
    perMwh: final / (gj / 3.6),
  };
}

/** Same energy price expressed per tonne of another grade. */
function equivalent(finalPrice, nar, otherKcal) {
  return finalPrice * otherKcal / nar;
}

function compute(s) {
  const q = { tm: s.tm, im: s.im, ashAd: s.ashAd, sAd: s.sAd, vmAd: s.vmAd, hDaf: s.hDaf };
  const errs = validate(s);
  if (errs.length) return { errs };
  const cv = cvTable(s.cvValue, s.cvBasis, q);
  const prox = proximate(q);
  const nar = cv.ar.net, gar = cv.ar.gross;
  const p = price(nar, prox, s);
  // what one extra point of total moisture costs, all else equal
  const wetter = cvTable(s.cvValue, s.cvBasis, { ...q, tm: q.tm + 1 });
  const fixedLab = s.cvBasis === 'NAR' || s.cvBasis === 'GAR'
    ? null       // the as-received CV was measured; moisture is already in it
    : { dNar: wetter.ar.net - nar, dPrice: price(wetter.ar.net, proximate({ ...q, tm: q.tm + 1 }), s).final - p.final };
  return { errs: [], cv, prox, nar, gar, garMinusNar: gar - nar, units: { nar: units(nar), gar: units(gar) },
    price: p, tmSensitivity: fixedLab, hAr: hydrogen('ar', q) };
}

function validate(s) {
  const e = [];
  if (!(s.cvValue > 0)) e.push('Calorific value must be positive.');
  if (!(s.tm >= 0 && s.tm < 60)) e.push('Total moisture must be between 0 and 60%.');
  if (!(s.im >= 0 && s.im <= s.tm)) e.push('Inherent moisture must be between 0 and total moisture.');
  if (!(s.ashAd >= 0 && s.im + s.ashAd < 100)) e.push('Moisture plus ash must stay under 100%.');
  if (!(s.hDaf >= 0 && s.hDaf < 10)) e.push('Hydrogen (daf) should be between 0 and 10%.');
  if (!(s.refKcal > 0)) e.push('Reference calorific value must be positive.');
  return e;
}

if (typeof module !== 'undefined') {
  module.exports = { LATENT, H2O_PER_H, BASES, CV_BASES, fromAd, proximate, hydrogen,
    netDeduction, toGad, cvTable, units, price, equivalent, compute, validate };
}
