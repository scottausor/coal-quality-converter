# Coal Quality Converter

Type in a coal quality as you received it, with whatever basis each value is
reported on, and get the full spec sheet on **ARB, ADB and DB**, checked
against a globalCOAL SCoTA specification and downloadable as a PDF.

**To use it:** double-click `index.html`. No server, no install, no network.

A second page, **`spec.html` (Spec builder)**, writes your own product
specification from scratch, for example to re-issue a spec you received under
your own product name without the supplier's details. See below.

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

## Spec builder (`spec.html`)

For a specification you write yourself, with nothing carried over from the
supplier's sheet. Two tabs share the same header, saved specs and PDF style;
**Download PDF** exports the tab that is open.

### Offer spec (min / max)

For offers: typical, min, max and rejection values, all typed in.

1. **Header:** product name, origin, delivery point, your spec reference, date,
   prepared by. The company is WSI Resources with its logo by default.
2. **Parameters:** the usual rows are already there (NAR, GAR, TM, IM, ash, VM,
   fixed carbon, sulphur, HGI, IDT, topsize) with basis and unit. Type values in
   any of Typical / Min / Max / Rejection. Every cell is free text, so
   `5,500`, `45 – 70` or `12.0 max` all work. Rename, add, remove and reorder
   rows as you like.
3. **Download PDF.** Rows you leave empty and value columns nobody uses are left
   off the sheet.
4. **Save** keeps the spec in this browser's list; **Export** writes all saved
   specs to a `.json` file, and **Import** reads one back (on another computer,
   or for a colleague).

### Full spec (by basis)

A full analysis with **ARB, ADB, DB and DAF as columns** (tick the ones to show)
and one row per parameter: gross and net CV, moisture, ash, volatile matter,
fixed carbon, sulphur, hydrogen, HGI, IDT, plus any you add.

- Type each value in the column you have it on: a dry-basis certificate goes
  in DB, a lab report in ADB, and so on.
- With **Calculate empty cells** on, the rest fill in (in grey) once the
  moisture row has total moisture in ARB and inherent moisture in ADB. The DAF
  column also needs ash. Gross and net CV fill each other (hydrogen from the
  hydrogen row, else 5.0% DAF, stated on the sheet). Fixed carbon is worked
  out by difference.
- Typing in a grey cell overrides it; clearing it brings the calculation back.
  Turn calculation off to type every cell yourself.
- **Converts as** on each row sets how it is calculated: scales with basis,
  net CV, moisture, ash, a single value (HGI, IDT, size) or type every cell.
- The PDF states the moisture, ash and hydrogen any calculated values came from.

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
| `ui.js` | the converter page: input table, sheet, spec check, PDF download |
| `builder.js` | the spec builder page: header, parameter rows, saved specs, PDF download |
| `specreport.js` | the offer spec PDF layout |
| `fullspec.js` | the full spec (by basis): cell calculation and PDF layout |
| `logo.js` | shared: browser storage and the logo pipeline |
| `report.js` | the PDF layout |
| `pdf.js` | minimal PDF writer: text, lines, rectangles and JPEG images |
| `template.html`, `spec-template.html`, `style.css`, `methodology.html` | page shells and content |
| `check.js` | assertions: units, bases, same coal entered three ways, spec checks, PDF structure |

## Sources and limits

Specifications are from the globalCOAL SCoTA summary table
(<https://www.globalcoal.com/scota/specifications>, read 1 December 2026), which
globalCOAL publishes for convenience; the agreement itself governs. The sheet
is calculated from the analysis entered and is not a certificate of analysis.
Gross-to-net leaves out ISO 1928's small oxygen and nitrogen term.

## Licence

MIT
