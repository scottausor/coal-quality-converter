/* ============================================================================
   INPUTS
   QUALITY rows are typed in as received from the lab or seller, each with
   the basis it was reported on. Total moisture is always ARB and inherent
   moisture always ADB, as on every certificate.
   ========================================================================= */

const BASIS_OPTS = [['ar', 'ARB'], ['ad', 'ADB'], ['db', 'DB']];

const QUALITY = [
  { k: 'cv', label: 'Calorific value', unit: 'kcal/kg', step: 10, basisKey: 'cvB', netKey: 'cvNet' },
  { k: 'tm', label: 'Total moisture', unit: '%', step: 0.1, fixed: 'ARB' },
  { k: 'im', label: 'Inherent moisture', unit: '%', step: 0.1, fixed: 'ADB',
    help: 'Needed to move between ADB and DB. Use the moisture in the analysis sample (often reported as IM or M ad).' },
  { k: 'ash', label: 'Ash', unit: '%', step: 0.1, basisKey: 'ashB' },
  { k: 'vm', label: 'Volatile matter', unit: '%', step: 0.1, basisKey: 'vmB' },
  { k: 's', label: 'Total sulphur', unit: '%', step: 0.01, basisKey: 'sB' },
  { k: 'h', label: 'Hydrogen', unit: '%', step: 0.1, basisKey: 'hB', daf: true, optional: true,
    help: 'Only used to work out net CV from gross. If the certificate has no hydrogen, leave 5.0% DAF (typical for bituminous coal): the sheet then says it was assumed.' },
  { k: 'hgi', label: 'HGI', unit: '', step: 1, optional: true, noBasis: true },
  { k: 'idt', label: 'Ash fusion IDT', unit: '°C', step: 10, optional: true, noBasis: true },
];

const REPORT = [
  { k: 'rptCompany', label: 'Company' },
  { k: 'rptProduct', label: 'Product', placeholder: 'e.g. RB1 6,000 NAR' },
  { k: 'rptReference', label: 'Reference', placeholder: 'vessel, cargo or sample' },
  { k: 'rptSource', label: 'Analysis source', placeholder: 'e.g. SGS certificate 12345' },
  { k: 'rptPreparedBy', label: 'Prepared by' },
  { k: 'rptNotes', label: 'Notes', textarea: true },
];

const DEFAULTS = {
  // a 6,000 NAR South African coal, as it might arrive on an ARB certificate
  cv: 6000, cvB: 'ar', cvNet: true,
  tm: 11, im: 3,
  ash: 14, ashB: 'ar', vm: 24, vmB: 'ar', s: 0.8, sB: 'ar',
  h: 5.0, hB: 'daf', hMeasured: false,
  hgi: 55, idt: null,
  spec: 'RB1',
  rptCompany: 'WSI Resources', rptProduct: '', rptReference: '', rptSource: '', rptPreparedBy: '', rptNotes: '',
};

if (typeof module !== 'undefined') module.exports = { BASIS_OPTS, QUALITY, REPORT, DEFAULTS };
