/* ============================================================================
   PARAMETER SCHEMA + CONTRACT PRESETS
   `v: false` marks a typical value, not a verified one (amber dot in the UI).
   Contract presets are generic illustrations of common seaborne specs; real
   contracts and index specifications differ, so check yours.
   ========================================================================= */

const SCHEMA = [
  {
    id: 'cv', title: 'Calorific value', open: true,
    fields: [
      { k: 'cvValue', label: 'Calorific value', unit: 'kcal/kg', step: 10, live: true },
      { k: 'cvBasis', label: 'Quoted on', type: 'select', live: true,
        options: ['NAR', 'GAR', 'NAD', 'GAD', 'GDB', 'GDAF'],
        help: 'The basis of the number above. Lab certificates usually report GAD; seaborne thermal coal trades on NAR; Indonesian and some Asian contracts use GAR.' },
    ],
  },
  {
    id: 'analysis', title: 'Analysis', open: true,
    note: 'Total moisture is as received; everything else is air dried, as on most certificates.',
    fields: [
      { k: 'tm', label: 'Total moisture (ar)', unit: '%', step: 0.1, live: true },
      { k: 'im', label: 'Inherent moisture (ad)', unit: '%', step: 0.1 },
      { k: 'ashAd', label: 'Ash (ad)', unit: '%', step: 0.1 },
      { k: 'vmAd', label: 'Volatile matter (ad)', unit: '%', step: 0.1 },
      { k: 'sAd', label: 'Total sulphur (ad)', unit: '%', step: 0.01 },
      { k: 'hDaf', label: 'Hydrogen (daf)', unit: '%', step: 0.1, v: false,
        help: 'Only needed for gross-to-net. If you have no ultimate analysis, 5.0% daf is typical for bituminous coal and about 5.5% for sub-bituminous. Each 0.5 point moves NAR by roughly 25 kcal/kg.' },
      { k: 'hDafMeasured', label: 'Hydrogen was measured', type: 'bool',
        help: 'Tick if the hydrogen comes from an ultimate analysis. The spec sheet says whether it was measured or assumed.' },
    ],
  },
  {
    id: 'report', title: 'Spec sheet', open: false,
    note: 'Printed on the PDF. Company, prepared by and logo are remembered in this browser.',
    fields: [
      { k: 'rptCompany', label: 'Company', type: 'text', placeholder: 'e.g. WSI Resources' },
      { k: 'rptProduct', label: 'Product', type: 'text', placeholder: 'e.g. RB2 5,500 NAR' },
      { k: 'rptReference', label: 'Reference', type: 'text', placeholder: 'cargo, vessel or sample' },
      { k: 'rptPreparedBy', label: 'Prepared by', type: 'text' },
      { k: 'rptNotes', label: 'Notes', type: 'textarea' },
    ],
  },
  {
    id: 'price', title: 'Price', open: true,
    fields: [
      { k: 'basePrice', label: 'Index / contract price', unit: '$/t', step: 0.25, live: true },
      { k: 'refKcal', label: 'Priced at', unit: 'kcal/kg NAR', step: 50,
        help: 'The reference grade of the price above, e.g. 6,000 NAR for API2/API4/NEWC, 5,500 NAR, or 4,800 NAR for RB3-style coal.' },
      { k: 'proRata', label: 'Adjust pro rata for CV', type: 'bool',
        help: 'Scale the price by actual NAR ÷ reference NAR, the usual seaborne convention.' },
    ],
  },
  {
    id: 'spec', title: 'Penalties and rejection', open: false,
    note: 'Illustrative limits and rates. Use the ones in your contract.',
    fields: [
      { k: 'sMax', label: 'Sulphur penalty above (ar)', unit: '%', step: 0.05, v: false },
      { k: 'sPenPer01', label: 'Sulphur penalty', unit: '$/t per 0.1%', step: 0.05, v: false },
      { k: 'sReject', label: 'Reject sulphur above (ar)', unit: '%', step: 0.05, v: false },
      { k: 'ashMax', label: 'Ash penalty above (ar)', unit: '%', step: 0.5, v: false },
      { k: 'ashPenPer1', label: 'Ash penalty', unit: '$/t per 1%', step: 0.05, v: false },
      { k: 'ashReject', label: 'Reject ash above (ar)', unit: '%', step: 0.5, v: false },
      { k: 'cvReject', label: 'Reject below', unit: 'kcal/kg NAR', step: 50, v: false },
    ],
  },
];

const DEFAULTS = {
  cvValue: 6750, cvBasis: 'GAD',
  tm: 11, im: 3, ashAd: 14, vmAd: 25, sAd: 0.75, hDaf: 5.0, hDafMeasured: false,
  rptCompany: '', rptProduct: '', rptReference: '', rptPreparedBy: '', rptNotes: '',
  basePrice: 100, refKcal: 6000, proRata: true,
  sMax: 1.0, sPenPer01: 1.0, sReject: 1.2,
  ashMax: 15, ashPenPer1: 1.0, ashReject: 20, cvReject: 5700,
};

/* Generic specs. Each only touches the price block. */
const PRESETS = {
  hi:   { label: '6,000 NAR, 1% S (API2 / API4-style)',
    p: { refKcal: 6000, sMax: 1.0, sReject: 1.2, ashMax: 15, ashReject: 20, cvReject: 5700 } },
  newc: { label: '6,000 NAR, 0.75% S (NEWC-style)',
    p: { refKcal: 6000, sMax: 0.75, sReject: 1.0, ashMax: 16, ashReject: 23, cvReject: 5700 } },
  mid:  { label: '5,500 NAR (mid-CV Asia)',
    p: { refKcal: 5500, sMax: 1.0, sReject: 1.2, ashMax: 20, ashReject: 25, cvReject: 5200 } },
  rb3:  { label: '4,800 NAR (RB3-style)',
    p: { refKcal: 4800, sMax: 1.0, sReject: 1.2, ashMax: 25, ashReject: 30, cvReject: 4500 } },
};

if (typeof module !== 'undefined') module.exports = { SCHEMA, DEFAULTS, PRESETS };
