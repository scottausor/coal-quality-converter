# Coal Quality Converter

Type in a coal quality as you received it, with whatever basis each value is
reported on, and get the full spec sheet on **ARB, ADB and DB**, checked
against a globalCOAL SCoTA specification and downloadable as a PDF.

**To use it:** double-click `index.html`. No server, no install, no network.

```
node build.js     rebuild index.html from the sources
node check.js     run the assertions
node serve.js     local preview on http://localhost:8139
```

## How it works

1. **Enter the quality.** Calorific value (gross or net), total moisture (ARB),
   inherent moisture (ADB), ash, volatile matter, sulphur, and optionally
   hydrogen, HGI and ash fusion IDT. Next to each value, pick the basis printed
   on the certificate: ARB, ADB or DB. **Set all to** switches every one at
   once, for a certificate reported entirely on a dry basis.
2. **Read the sheet.** Every value on ARB, ADB and DB side by side, with each
   calorific value labelled by its basis: GAR / NAR, GAD / NAD, GDB / NDB.
3. **Check it.** Pick a globalCOAL spec (RB1, RB2 5700, RB3, RB3 5200, RB4 4800,
   NEWC, NCIG, High Ash Australia, COL 5700, FOB INDO 3800, DES ARA and DES ARA
   5700 by origin). Each limit is compared on the basis it is stated on.
4. **Download PDF.** An A4 spec sheet with the WSI Resources header (or any
   company name and logo you set under *Spec sheet header*).

A dry-basis value is always higher than the as-received one: a 6,000 kcal/kg
NAR coal with 11% total moisture is about 7,030 kcal/kg GDB. That is the same
coal without its water, not a different grade. Contracts and indices price NAR.

## Default logo

Put the logo next to `build.js` as `logo.png` (or `logo.jpg`) and run
`node build.js`: it is embedded as the default header logo. Anyone can still
choose a different image, or none, in the app; their choice is kept in their
browser only. White margin around the image is trimmed automatically.

## The maths

```
X_ARB = X_ADB × (100 − TM) ÷ (100 − IM)           any property, ADB → ARB
X_DB  = X_ADB × 100 ÷ (100 − IM)
net   = gross − 5.83 × (M + 8.937 × H)           kcal/kg, ISO 1928 simplified
```

5.83 kcal/kg per percent is the latent heat of water at 25 °C; 8.937 is the
water formed per unit of hydrogen burned. If no hydrogen is given, 5.0% DAF is
assumed and the sheet says so. Full write-up in the Methodology tab.

## Files

| | |
|---|---|
| `engine.js` | conversions: bases, gross/net, units, mixed-basis input, spec check |
| `specs.js` | globalCOAL SCoTA thermal coal specifications |
| `params.js` | input rows and defaults |
| `ui.js` | the page: input table, sheet, spec check, logo, PDF download |
| `report.js` | the PDF layout |
| `pdf.js` | minimal PDF writer: text, lines, rectangles and JPEG images |
| `template.html`, `style.css`, `methodology.html` | page shell and content |
| `check.js` | assertions: units, bases, same coal entered three ways, spec checks, PDF structure |

## Sources and limits

Specifications are from the globalCOAL SCoTA summary table
(<https://www.globalcoal.com/scota/specifications>, read 1 December 2026), which
globalCOAL publishes for convenience; the agreement itself governs. The sheet
is calculated from the analysis entered and is not a certificate of analysis.
Gross-to-net leaves out ISO 1928's small oxygen and nitrogen term.

## Licence

MIT
