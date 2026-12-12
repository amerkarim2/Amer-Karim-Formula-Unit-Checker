import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const U = require("../lib.js");

const vars = { m: "kg", a: "m/s^2", v: "m/s", t: "s", d: "m", F: "N", W: "J", P: "W", R: "Ohm", I: "A", q: "C", L: "J", k: "N/m", x: "m" };

test("the units the course uses have the right dimensions", () => {
  assert.equal(U.dimsText(U.UNITS.N[0]), "kg·m·s⁻²");
  assert.equal(U.dimsText(U.UNITS.J[0]), "kg·m²·s⁻²");
  assert.equal(U.dimsText(U.UNITS.W[0]), "kg·m²·s⁻³");
  assert.equal(U.dimsText(U.UNITS.Pa[0]), "kg·m⁻¹·s⁻²");
  assert.equal(U.dimsText(U.UNITS.V[0]), "kg·m²·s⁻³·A⁻¹");
  assert.equal(U.dimsText(U.UNITS.F[0]), "kg⁻¹·m⁻²·s⁴·A²");
  assert.equal(U.dimsText(U.UNITS.T[0]), "kg·s⁻²·A⁻¹");
  assert.equal(U.dimsText(U.UNITS.rad[0]), "no units (a pure number)");
});

test("formulas from the sheet check out", () => {
  const good = [
    ["N", "kg*m/s^2"],
    ["J", "N*m"],
    ["W", "J/s"],
    ["W", "V*A"],
    ["V", "A*Ohm"],
    ["N", "kg*m/s^2"],
    ["C", "A*s"],
    ["Pa", "N/m^2"],
    ["F", "C/V"],
    ["T", "Wb/m^2"],
    ["Hz", "1/s"],
  ];
  for (const [lhs, rhs] of good) {
    const r = U.checkFormula(lhs, rhs);
    assert.equal(r.ok, true, `${lhs} = ${rhs}: ${r.reason}`);
    assert.equal(r.same, true, `${lhs} = ${rhs} should match, got ${r.leftText} vs ${r.rightText}`);
  }
});

test("a formula that does not balance is caught", () => {
  const bad = [
    ["N", "kg*m"],
    ["J", "N"],
    ["W", "J"],
    ["m", "s"],
  ];
  for (const [lhs, rhs] of bad) {
    const r = U.checkFormula(lhs, rhs);
    assert.equal(r.ok, true, `${lhs} = ${rhs} should parse`);
    assert.equal(r.same, false, `${lhs} = ${rhs} should not balance`);
    assert.match(r.verdict, /do not match/);
  }
});

test("a formula with named quantities", () => {
  assert.equal(U.checkFormula("F", "m*a", vars).same, true, "Newton's second law");
  assert.equal(U.checkFormula("P", "W/t", vars).same, true);
  assert.equal(U.checkFormula("v", "d/t", vars).same, true);
  assert.equal(U.checkFormula("F", "k*x", vars).same, true, "Hooke's law");
  assert.equal(U.checkFormula("F", "m*v", vars).same, false, "momentum is not a force");
});

test("mixing units that do not add is refused with a reason", () => {
  assert.throws(() => U.parse("m + s"), /cannot add/);
  assert.throws(() => U.parse("J - N"), /cannot subtract/);
});

test("the exponent has to be a plain number", () => {
  assert.throws(() => U.parse("m^s"), /exponent/);
  assert.equal(U.dimsText(U.parse("m^2").dims), "m²");
  assert.equal(U.dimsText(U.parse("s^-1").dims), "s⁻¹", "a negative power is written s^-1");
});

test("square roots halve the dimensions", () => {
  assert.equal(U.dimsText(U.parse("sqrt(m^2)").dims), "m");
  assert.equal(U.dimsText(U.parse("sqrt(N/kg)").dims), "m^(0.5)·s⁻¹", "sqrt of m/s^2 is m^0.5 per second");
  assert.equal(U.dimsText(U.parse("sqrt(2)").dims), "no units (a pure number)");
});

test("trig functions need a plain number", () => {
  assert.equal(U.parse("sin(rad)").dims.join(","), U.zero().join(","));
  assert.throws(() => U.parse("sin(m)"), /dimensionless/);
});

test("reading a unit and its factor to SI", () => {
  const kmh = U.parseUnit("km/h");
  assert.equal(kmh.ok, true);
  assert.equal(kmh.text, "m·s⁻¹");
  assert.ok(Math.abs(kmh.factor - 1000 / 3600) < 1e-12, "km/h is 0.2778 m/s");
  assert.ok(Math.abs(U.parseUnit("g").factor - 0.001) < 1e-15);
  assert.ok(Math.abs(U.parseUnit("eV").factor - 1.602176634e-19) < 1e-30);
  assert.equal(U.parseUnit("banana").ok, false);
});

test("bad input is refused, not guessed", () => {
  const r = U.checkFormula("N", "kg*m/s^");
  assert.equal(r.ok, false);
  assert.equal(r.side, "right");
  const unknown = U.checkFormula("blah", "N");
  assert.equal(unknown.ok, false);
  assert.match(unknown.reason, /unknown symbol/);
  assert.throws(() => U.parse("m @ s"));
  assert.throws(() => U.parse("(m"), /expected/);
});

test("the page loads the same library the tests run", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const lib = readFileSync(new URL("../lib.js", import.meta.url), "utf8");
  assert.match(html, /<script src="lib\.js"><\/script>/);
  assert.match(lib, /root\.DimLib = api/);
  for (const fn of ["checkFormula", "parseUnit"]) {
    assert.match(html, new RegExp("DimLib\\." + fn + "\\("), `page never calls DimLib.${fn}`);
  }
  assert.match(html, /Amer Karim/);
});
