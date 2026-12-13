# Amer Karim — Formula Unit Checker

Type a physics formula and the page checks that both sides carry the same units,
using the dimensions of mass, length, time, current, temperature, amount and
luminous intensity. It is the fastest way to catch a formula you have remembered
wrongly.

Live page: <https://amerkarim2.github.io/Amer-Karim-Formula-Unit-Checker/>

The page is Arabic throughout: heading, labels, hints, card captions, the verdict rows, the preset names
and every refusal message. Formulas, symbols and units stay Latin, inside left-to-right spans.

## How to use it

Put the left side and the right side of the formula in the two boxes, and give
any named quantity a unit, for example:

```
F  =  m*a        with  m = kg,  a = m/s^2
W  =  J/s
V  =  A*Ohm
```

The page says whether the units match, and if they do not it shows the
dimensions of each side so you can see where the mismatch is.

## Units it knows

m, km, cm, mm, kg, g, s, ms, min, h, A, K, mol, cd, N, J, W, Pa, C, V, Ohm, Hz,
F, T, Wb, rad, eV. Functions `sqrt`, `sin`, `cos`, `tan`, `exp`, `ln`, `log` are
understood: the trig and log functions demand a plain number, and `sqrt` halves
the dimensions.

## What it does not do

It does not convert between systems (no feet, pounds or horsepower), it does not
know constants as units, and it does not check that a formula is physically the
right one, only that its units agree. A dimensionally correct formula can still
be wrong.

## Why the numbers can be trusted

`lib.js` holds the dimension table and the parser and is loaded by both the page
and the test suite. The suite checks the dimensions of every derived unit
against its definition (N = kg·m·s⁻², J = N·m, W = J/s, V = A·Ω, F = C/V,
T = Wb/m², and so on), eleven formulas that must balance and four that must not,
the refusal when two different dimensions are added, the exponent rule, square
roots, the trig rule, unit factors to SI (km/h is 0.2778 m/s), and the refusals
for unknown symbols and unfinished input.

## Run it

```sh
git clone https://github.com/amerkarim2/Amer-Karim-Formula-Unit-Checker.git
cd Amer-Karim-Formula-Unit-Checker
node --test        # 11 tests, Node 18 or newer
```

Open `index.html` in a browser. No build step, no network calls.

## Files

- `lib.js` — the unit table, the parser and the check (UMD: `require("./lib.js")` in Node, `DimLib` in the browser).
- `index.html` — the page.
- `test/units.test.mjs` — dimension tests and page wiring.
- `.github/workflows/ci.yml` — runs the suite on Node 18, 20 and 22.

## Licence

MIT. See `LICENSE`.

Built by Amer Karim.
