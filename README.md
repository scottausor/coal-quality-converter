# Coal Quality Converter

Convert a coal analysis between every reporting basis and unit, then price it
against an index with calorific-value, sulphur and ash adjustments. A single
self-contained web page: no server, no install, no network.

**To use it:** double-click `index.html`.

```
node build.js     rebuild index.html from the sources
node check.js     run the engine assertions
node serve.js     local preview on http://localhost:8139
```

## What it does

- **Every basis at once.** Enter a calorific value on any basis (NAR, GAR,
  NAD, GAD, GDB or GDAF) plus the proximate analysis, and get gross and net CV,
  moisture, ash, volatiles, fixed carbon and sulphur on as-received, air-dried,
  dry and dry-ash-free bases.
- **Every unit.** kcal/kg, MJ/kg (= GJ/t), Btu/lb, MMBtu/t and MWh/t.
- **Price.** Scales an index price pro rata from its reference grade (6,000,
  5,500 or 4,800 NAR), deducts sulphur and ash penalties, flags rejectable
  cargoes, and shows the result in $/t, $/GJ, $/MMBtu and $/MWh, as a waterfall.
- **Same energy, other grades.** What the cargo's energy price is worth per
  tonne of 6,000 / 5,500 / 4,800 NAR coal and so on.
- **What moisture costs.** For a lab (air-dried) CV, how many kcal/kg and
  dollars one extra point of total moisture takes off.

## The maths

```
X_ar  = X_ad × (100 − TM) ÷ (100 − IM)            any property, AD → AR
X_db  = X_ad × 100 ÷ (100 − IM)
X_daf = X_ad × 100 ÷ (100 − IM − Ash_ad)
net   = gross − 5.83 × (M + 8.937 × H)            kcal/kg, ISO 1928 simplified
price = index × NAR ÷ reference NAR − penalties
```

5.83 kcal/kg per percent is the latent heat of water at 25 °C; 8.937 is the
water formed per unit of hydrogen burned. The full write-up is in the
Methodology tab.

## Files

| | |
|---|---|
| `engine.js` | pure calculation, no DOM: `cvTable`, `proximate`, `units`, `price`, `compute` |
| `params.js` | input schema, defaults and contract presets |
| `ui.js` | inputs, tables, waterfall, share links |
| `template.html`, `style.css`, `methodology.html` | page shell and content |
| `check.js` | engine assertions: units, basis round trips, price arithmetic |

## Conventions

- **Amber dots mark typical values.** The contract presets, penalty rates and
  rejection limits are generic illustrations, not any index's official
  specification. Put your contract's numbers in.
- **Share scenario** puts every changed input into the URL.

## Known limits

Gross-to-net leaves out the small oxygen and nitrogen term of ISO 1928 (a few
kcal/kg). Penalties are linear and on the as-received basis; real contracts
may use steps, bands, caps or air-dried limits.

## Licence

MIT
