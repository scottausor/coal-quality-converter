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
  NDB: { basis: 'db', net: true, label: 'NDB - net dry' },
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

/* ---------- input model ---------------------------------------------------
   Every value arrives with the basis it was reported on, as on a lab
   certificate:  { ash: 12.5, ashB: 'db', vm: 26, vmB: 'db', s: 0.8, sB: 'db',
   cv: 7050, cvB: 'db', cvNet: false, h: 5, hB: 'daf', tm: 11, im: 3 }.
   Total moisture is always as received, inherent moisture always air dried.
   ------------------------------------------------------------------------- */

/** Convert a value reported on basis `b` to air dried. Ash must already be
    known (in q.ashAd) before anything is converted from the DAF basis. */
function toAd(value, b, q) {
  return value / fromAd(b, q);
}

/** Inputs on mixed bases -> the air-dried set the converters work from. */
function normalize(s) {
  const base = { tm: s.tm, im: s.im };
  if (s.ashB === 'daf') throw new Error('ash cannot be given on a dry ash-free basis');
  const ashAd = toAd(s.ash, s.ashB, base);
  const q = { ...base, ashAd };
  q.vmAd = toAd(s.vm, s.vmB, q);
  q.sAd = toAd(s.s, s.sB, q);
  q.hDaf = s.h * fromAd('daf', q) / fromAd(s.hB, q);
  return q;
}

function cvKey(b, net) {
  return { ar: net ? 'NAR' : 'GAR', ad: net ? 'NAD' : 'GAD', db: net ? 'NDB' : 'GDB', daf: 'GDAF' }[b];
}

function compute(s) {
  const errs = validate(s);
  if (errs.length) return { errs };
  const q = normalize(s);
  const cv = cvTable(s.cv, cvKey(s.cvB, s.cvNet && s.cvB !== 'daf'), q);
  const prox = proximate(q);
  const nar = cv.ar.net, gar = cv.ar.gross;
  return { errs: [], q, cv, prox, nar, gar, garMinusNar: gar - nar,
    units: { nar: units(nar), gar: units(gar) },
    h: Object.fromEntries(BASES.map(b => [b, hydrogen(b, q)])) };
}

function validate(s) {
  const e = [];
  const num = v => typeof v === 'number' && isFinite(v);
  if (!(num(s.cv) && s.cv > 0)) e.push('Enter a calorific value.');
  if (!(num(s.tm) && s.tm >= 0 && s.tm < 70)) e.push('Total moisture (ARB) must be between 0 and 70%.');
  if (!(num(s.im) && s.im >= 0 && s.im <= s.tm)) e.push('Inherent moisture (ADB) must be between 0 and the total moisture.');
  if (!(num(s.ash) && s.ash >= 0 && s.ash < 70)) e.push('Ash must be between 0 and 70%.');
  if (s.ashB === 'daf') e.push('Ash cannot be on a dry ash-free basis.');
  if (!(num(s.vm) && s.vm >= 0 && s.vm < 80)) e.push('Volatile matter must be between 0 and 80%.');
  if (!(num(s.s) && s.s >= 0 && s.s < 10)) e.push('Sulphur must be between 0 and 10%.');
  if (!(num(s.h) && s.h >= 0 && s.h < 10)) e.push('Hydrogen must be between 0 and 10%.');
  if (!e.length) {
    const q = normalize(s);
    if (q.im + q.ashAd + q.vmAd >= 100) e.push('Moisture, ash and volatile matter add up to more than 100% - check the bases.');
  }
  return e;
}

/* ---------- spec check ----------------------------------------------------- */
const PNAME = { nar: 'Net CV (NAR)', gar: 'Gross CV (GAR)', tm: 'Total moisture', im: 'Inherent moisture',
  vm: 'Volatile matter', ash: 'Ash', s: 'Sulphur', hgi: 'HGI', idt: 'Ash fusion IDT' };
const BNAME = { ar: 'ARB', ad: 'ADB', db: 'DB', daf: 'DAF' };

/** Compare a result with a spec's limits. extra = { hgi, idt } (optional, may be blank). */
function specCheck(r, spec, extra = {}) {
  return spec.limits.map(l => {
    let v = null, unit = '%', dec = 1;
    switch (l.p) {
      case 'nar': v = r.nar; unit = 'kcal/kg'; dec = 0; break;
      case 'gar': v = r.gar; unit = 'kcal/kg'; dec = 0; break;
      case 'tm': v = r.prox.ar.m; break;
      case 'im': v = r.prox.ad.m; break;
      case 'vm': case 'ash': v = r.prox[l.b][l.p]; break;
      case 's': v = r.prox[l.b].s; dec = 2; break;
      case 'hgi': v = isFinite(extra.hgi) && extra.hgi !== null ? extra.hgi : null; unit = ''; dec = 0; break;
      case 'idt': v = isFinite(extra.idt) && extra.idt !== null ? extra.idt : null; unit = '°C'; dec = 0; break;
    }
    const lim = [l.min !== undefined && l.min !== null ? `min ${fmtN(l.min, dec)}` : '',
      l.max !== undefined ? `max ${fmtN(l.max, dec)}` : ''].filter(Boolean).join(' / ');
    const ok = v === null ? null : (l.min === undefined || l.min === null || v >= l.min - 1e-9) && (l.max === undefined || v <= l.max + 1e-9);
    const label = PNAME[l.p] + (l.b ? ` (${BNAME[l.b]})` : (l.p === 'tm' ? ' (ARB)' : ''));
    return { label, limit: lim + (unit && lim ? ' ' + unit : ''), value: v, valueText: v === null ? 'not given' : fmtN(v, dec) + (unit ? ' ' + unit : ''), ok };
  });
}
function fmtN(v, d) { return d === 0 ? Math.round(v).toLocaleString('en-US') : v.toFixed(d); }

if (typeof module !== 'undefined') {
  module.exports = { LATENT, H2O_PER_H, BASES, CV_BASES, fromAd, proximate, hydrogen,
    netDeduction, toGad, cvTable, units, toAd, normalize, compute, validate, specCheck };
}
