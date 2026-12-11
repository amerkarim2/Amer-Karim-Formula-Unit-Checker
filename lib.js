(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.DimLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  // mass, length, time, current, temperature, amount, luminous intensity
  var BASE = ['kg', 'm', 's', 'A', 'K', 'mol', 'cd'];
  function D(arr) { return arr.slice(0, 7).concat([0, 0, 0, 0, 0, 0, 0]).slice(0, 7); }
  function zero() { return [0, 0, 0, 0, 0, 0, 0]; }
  function add(a, b, sign) { var o = []; for (var i = 0; i < 7; i++) o.push(clean(a[i] + sign * b[i])); return o; }
  function scale(a, k) { var o = []; for (var i = 0; i < 7; i++) o.push(clean(a[i] * k)); return o; }
  function clean(v) { return Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9; }
  function same(a, b) { for (var i = 0; i < 7; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return false; return true; }
  function isDimensionless(a) { return same(a, zero()); }

  // symbol -> [dims, factor to SI]
  var UNITS = {
    m: [D([0, 1, 0, 0, 0, 0, 0]), 1],
    km: [D([0, 1, 0, 0, 0, 0, 0]), 1000],
    cm: [D([0, 1, 0, 0, 0, 0, 0]), 0.01],
    mm: [D([0, 1, 0, 0, 0, 0, 0]), 0.001],
    kg: [D([1, 0, 0, 0, 0, 0, 0]), 1],
    g: [D([1, 0, 0, 0, 0, 0, 0]), 0.001],
    s: [D([0, 0, 1, 0, 0, 0, 0]), 1],
    ms: [D([0, 0, 1, 0, 0, 0, 0]), 0.001],
    min: [D([0, 0, 1, 0, 0, 0, 0]), 60],
    h: [D([0, 0, 1, 0, 0, 0, 0]), 3600],
    A: [D([0, 0, 0, 1, 0, 0, 0]), 1],
    K: [D([0, 0, 0, 0, 1, 0, 0]), 1],
    mol: [D([0, 0, 0, 0, 0, 1, 0]), 1],
    cd: [D([0, 0, 0, 0, 0, 0, 1]), 1],
    N: [D([1, 1, -2, 0, 0, 0, 0]), 1],
    J: [D([1, 2, -2, 0, 0, 0, 0]), 1],
    W: [D([1, 2, -3, 0, 0, 0, 0]), 1],
    Pa: [D([1, -1, -2, 0, 0, 0, 0]), 1],
    C: [D([0, 0, 1, 1, 0, 0, 0]), 1],
    V: [D([1, 2, -3, -1, 0, 0, 0]), 1],
    Ohm: [D([1, 2, -3, -2, 0, 0, 0]), 1],
    Hz: [D([0, 0, -1, 0, 0, 0, 0]), 1],
    F: [D([-1, -2, 4, 2, 0, 0, 0]), 1],
    T: [D([1, 0, -2, -1, 0, 0, 0]), 1],
    Wb: [D([1, 2, -2, -1, 0, 0, 0]), 1],
    rad: [zero(), 1],
    eV: [D([1, 2, -2, 0, 0, 0, 0]), 1.602176634e-19]
  };

  function unitEntry(sym) {
    if (Object.prototype.hasOwnProperty.call(UNITS, sym)) return UNITS[sym];
    return null;
  }

  function tokenize(src) {
    var t = [], i = 0;
    while (i < src.length) {
      var c = src.charAt(i);
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var j = i;
        while (j < src.length && /[0-9.]/.test(src.charAt(j))) j++;
        t.push({ k: 'num', v: parseFloat(src.slice(i, j)) });
        i = j; continue;
      }
      if (/[A-Za-zµΩ]/.test(c)) {
        var k = i;
        while (k < src.length && /[A-Za-zµΩ]/.test(src.charAt(k))) k++;
        t.push({ k: 'id', v: src.slice(i, k) });
        i = k; continue;
      }
      if ('+-*/^()'.indexOf(c) >= 0) { t.push({ k: c }); i++; continue; }
      throw new Error('unexpected character "' + c + '"');
    }
    return t;
  }

  var FUNCS = { sqrt: 1, sin: 1, cos: 1, tan: 1, exp: 1, ln: 1, log: 1 };

  function parse(src, vars) {
    var toks = tokenize(src), pos = 0;
    vars = vars || {};
    function peek() { return toks[pos]; }
    function eat(k) {
      var t = toks[pos];
      if (!t || t.k !== k) throw new Error('expected "' + k + '"' + (t ? ' but found "' + (t.v !== undefined ? t.v : t.k) + '"' : ' at the end'));
      pos++;
      return t;
    }
    function expr() {
      var left = term();
      while (peek() && (peek().k === '+' || peek().k === '-')) {
        var op = toks[pos++].k;
        var right = term();
        if (!same(left.dims, right.dims)) {
          throw new Error('cannot ' + (op === '+' ? 'add' : 'subtract') + ' ' + dimsText(left.dims) + ' and ' + dimsText(right.dims));
        }
        left = { dims: left.dims, factor: op === '+' ? left.factor + right.factor : left.factor - right.factor };
      }
      return left;
    }
    function term() {
      var left = unary();
      while (peek() && (peek().k === '*' || peek().k === '/')) {
        var op = toks[pos++].k;
        var right = unary();
        left = op === '*'
          ? { dims: add(left.dims, right.dims, 1), factor: left.factor * right.factor }
          : { dims: add(left.dims, right.dims, -1), factor: left.factor / right.factor };
      }
      return left;
    }
    function unary() {
      if (peek() && peek().k === '-') { pos++; var v = unary(); return { dims: v.dims, factor: -v.factor }; }
      if (peek() && peek().k === '+') { pos++; return unary(); }
      return power();
    }
    function power() {
      var base = atom();
      if (peek() && peek().k === '^') {
        pos++;
        var e = unary(); // so s^-1 and s^(-1) both work
        if (!isDimensionless(e.dims)) throw new Error('the exponent must be a plain number');
        var n = e.factor;
        return { dims: scale(base.dims, n), factor: Math.pow(base.factor, n) };
      }
      return base;
    }
    function atom() {
      var t = peek();
      if (!t) throw new Error('the formula ends too early');
      if (t.k === '(') { pos++; var v = expr(); eat(')'); return v; }
      if (t.k === 'num') { pos++; return { dims: zero(), factor: t.v }; }
      if (t.k === 'id') {
        pos++;
        var name = t.v;
        if (peek() && peek().k === '(' && FUNCS[name]) {
          eat('(');
          var arg = expr();
          eat(')');
          if (name === 'sqrt') return { dims: scale(arg.dims, 0.5), factor: Math.sqrt(Math.abs(arg.factor)) };
          if (!isDimensionless(arg.dims)) throw new Error(name + '() needs a dimensionless argument, but got ' + dimsText(arg.dims));
          return { dims: zero(), factor: 1 };
        }
        if (Object.prototype.hasOwnProperty.call(vars, name)) {
          var u = parse(vars[name], {});
          return { dims: u.dims, factor: u.factor };
        }
        var e2 = unitEntry(name);
        if (e2) return { dims: e2[0].slice(), factor: e2[1] };
        throw new Error('unknown symbol "' + name + '" (give it a unit, or use a known unit)');
      }
      throw new Error('unexpected "' + (t.v !== undefined ? t.v : t.k) + '"');
    }
    var out = expr();
    if (pos !== toks.length) throw new Error('unexpected trailing text in the formula');
    return out;
  }

  var SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function sup(n) { return String(n).split('').map(function (c) { return SUP[c] || c; }).join(''); }
  // a whole power prints as a superscript, a fractional one as ^(0.5) so it stays readable
  function expText(e) {
    if (Math.abs(e - Math.round(e)) < 1e-9) return sup(Math.round(e));
    return '^(' + (Math.round(e * 100) / 100) + ')';
  }
  function dimsText(d) {
    var parts = [];
    for (var i = 0; i < 7; i++) {
      if (Math.abs(d[i]) < 1e-9) continue;
      parts.push(BASE[i] + (Math.abs(d[i] - 1) < 1e-9 ? '' : expText(d[i])));
    }
    return parts.length ? parts.join('·') : 'no units (a pure number)';
  }

  function checkFormula(lhs, rhs, vars) {
    var L, R;
    try { L = parse(lhs, vars); } catch (e) { return { ok: false, side: 'left', reason: e.message }; }
    try { R = parse(rhs, vars); } catch (e) { return { ok: false, side: 'right', reason: e.message }; }
    return {
      ok: true,
      same: same(L.dims, R.dims),
      leftDims: L.dims, rightDims: R.dims,
      leftText: dimsText(L.dims), rightText: dimsText(R.dims),
      leftFactor: L.factor, rightFactor: R.factor,
      verdict: same(L.dims, R.dims) ? 'the units match on both sides' : 'the units do not match'
    };
  }

  function parseUnit(text) {
    try {
      var r = parse(text, {});
      return { ok: true, dims: r.dims, factor: r.factor, text: dimsText(r.dims) };
    } catch (e) { return { ok: false, reason: e.message }; }
  }

  return {
    BASE: BASE, UNITS: UNITS, zero: zero, same: same, isDimensionless: isDimensionless,
    parse: parse, parseUnit: parseUnit, checkFormula: checkFormula, dimsText: dimsText
  };
});
