/* ============================================================================
   DTU 10060 / 10063 PHYSICS EXAM MASTER TOOLKIT — 100% OFFLINE ENGINE
   ============================================================================ */

// ---------- CONSTANTS & HELPERS ----------
const PHYS = {
  get g() {
    const sel = document.getElementById('globalG');
    if (sel?.value === 'custom') {
      const v = parseFloat(document.getElementById('globalGCustom')?.value);
      return Number.isFinite(v) && v > 0 ? v : 9.82;   // invalid custom → DTU default (flagged in sidebar)
    }
    return parseFloat(sel?.value || '9.82');
  },
  g0: 9.80665,
  G: 6.67430e-11,
  c: 299792458,
  R: 8.314462618,
  kB: 1.380649e-23,
  NA: 6.02214076e23,
  e: 1.602176634e-19,
  me: 9.1093837015e-31,
  mp: 1.67262192369e-27,
  mn: 1.67492749804e-27,
  u: 1.66053906660e-27,
  eps0: 8.8541878128e-12,
  mu0: 4 * Math.PI * 1e-7,
  kC: 8.9875517923e9,
  sigma: 5.670374419e-8,
  atm: 101325,
  ME: 5.9722e24,
  RE: 6.371e6,
  MS: 1.9885e30,
  AU: 1.495978707e11
};

const CONST_LIST = [
  ['Gravity (Denmark / DTU)', 'g', '9.82', 'm/s²'],
  ['Standard gravity', 'g0', '9.80665', 'm/s²'],
  ['Gravitational constant', 'G', '6.67430 × 10⁻¹¹', 'N·m²/kg²'],
  ['Speed of light', 'c', '2.99792458 × 10⁸', 'm/s'],
  ['Molar gas constant', 'R', '8.31446', 'J/(mol·K)'],
  ['Boltzmann constant', 'kB', '1.380649 × 10⁻²³', 'J/K'],
  ['Avogadro constant', 'NA', '6.02214 × 10²³', 'mol⁻¹'],
  ['Elementary charge', 'e', '1.6021766 × 10⁻¹⁹', 'C'],
  ['Electron mass', 'me', '9.10938 × 10⁻³¹', 'kg'],
  ['Proton mass', 'mp', '1.67262 × 10⁻²⁷', 'kg'],
  ['Neutron mass', 'mn', '1.67493 × 10⁻²⁷', 'kg'],
  ['Atomic mass unit', 'u', '1.66054 × 10⁻²⁷', 'kg'],
  ['Vacuum permittivity', 'eps0', '8.85419 × 10⁻¹²', 'F/m (C²/(N·m²))'],
  ['Vacuum permeability', 'mu0', '4π × 10⁻⁷ (1.2566e-6)', 'T·m/A'],
  ['Coulomb constant 1/(4πε₀)', 'kC', '8.98755 × 10⁹', 'N·m²/C²'],
  ['Stefan-Boltzmann', 'sigma', '5.67037 × 10⁻⁸', 'W/(m²·K⁴)'],
  ['Standard atmosphere', 'atm', '101325', 'Pa'],
  ['Earth mass', 'ME', '5.9722 × 10²⁴', 'kg'],
  ['Earth radius (mean)', 'RE', '6.371 × 10⁶', 'm'],
  ['Sun mass', 'MS', '1.9885 × 10³⁰', 'kg'],
  ['Astronomical unit (1 AU)', 'AU', '1.49598 × 10¹¹', 'm']
];

const $ = id => document.getElementById(id);
const num = id => {
  const s = ($(id)?.value ?? '').trim();
  if (s === '') return NaN;
  return Number(s);
};
const isNum = x => typeof x === 'number' && Number.isFinite(x);

function fmt(x, sig = 5) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e5 || (ax > 0 && ax < 1e-3)) return x.toExponential(sig - 1);
  return Number(x.toPrecision(sig)).toString();
}

function resGrid(items) {
  return '<div class="res-grid">' + items.map(([label, val, hi]) =>
    `<div class="res-item${hi ? ' hi' : ''}"><div class="res-label">${label}</div><div class="res-val mono">${val}</div></div>`
  ).join('') + '</div>';
}

function renderMath(el) {
  if (!el || typeof renderMathInElement !== 'function') return;
  try {
    renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false }
      ],
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'input', 'select', 'option'],
      throwOnError: false,
      strict: false
    });
  } catch (_) {}
}

function tex(expr, displayMode = false) {
  if (typeof katex !== 'undefined' && typeof katex.renderToString === 'function') {
    try { return katex.renderToString(String(expr), { displayMode, throwOnError: false, strict: false }); }
    catch (_) {}
  }
  return String(expr);
}

function setOut(id, html, cls = '') {
  const el = $(id);
  el.className = 'out-box' + (cls ? ' ' + cls : '');
  el.innerHTML = html;
  if (typeof html === 'string' && (html.includes('$') || html.includes('\\(') || html.includes('\\['))) {
    renderMath(el);
  }
}

function clearInputs(ids) { ids.forEach(i => { if ($(i)) $(i).value = ''; }); }

// DTU 1-2-3 uncertainty rounding rule:
// Leading digit of uncertainty is 1, 2, or 3 -> 2 sig figs; 4-9 -> 1 sig fig.
function formatDTU(val, unc) {
  if (!Number.isFinite(val) || !Number.isFinite(unc) || unc <= 0) return `${fmt(val)} ± ${fmt(unc)}`;
  const exp = Math.floor(Math.log10(unc));
  const pow10 = Math.pow(10, exp);
  const lead = unc / pow10;
  const sig = (lead < 4 - 1e-12) ? 2 : 1; // 1, 2, or 3 -> 2 sig figs; 4..9 -> 1 sig fig
  const place = exp - (sig - 1);
  const decimals = Math.max(0, -place);
  const factor = Math.pow(10, place);
  let rUnc = Math.round(unc / factor) * factor;
  let rVal = Math.round(val / factor) * factor;
  if (Object.is(rVal, -0)) rVal = 0;
  if (Object.is(rUnc, -0)) rUnc = 0;
  if (exp >= 4 || exp <= -4) {
    const sciDec = sig - 1;
    let sVal = rVal / pow10;
    let sUnc = rUnc / pow10;
    if (Object.is(sVal, -0)) sVal = 0;
    return `(${sVal.toFixed(sciDec)} ± ${sUnc.toFixed(sciDec)}) × 10^${exp}`;
  }
  return `${rVal.toFixed(decimals)} ± ${rUnc.toFixed(decimals)}`;
}

// Exactly n numbers from one typed line, or null (never a silent guess or a dropped value).
// Separated by space or ";": a comma inside a token is a decimal comma ("0,5 2" is 0.5 and 2; "1, 2" is 1 and 2).
// No space or ";": the commas are the separators, so there must be exactly n parts ("1,2" is 1 and 2).
function parseNums(line, n) {
  const s = String(line).trim();
  const tokens = /[\s;]/.test(s)
    ? s.split(/[\s;]+/).map(t => t.replace(/^,+|,+$/g, '').replace(/^([+-]?\d*),(\d+(?:[eE][+-]?\d+)?)$/, '$1.$2')).filter(Boolean)
    : s.split(',').map(t => t || 'x');
  const vals = tokens.map(Number);
  return vals.length === n && vals.every(isNum) ? vals : null;
}

// Danish decimal comma: "0,5*t^2" is 0.5*t^2. Inside pow(), min(), max(), atan2() a comma separates arguments.
// Any other comma is an error: JavaScript would silently drop everything before it.
function decimalCommas(expr) {
  const calls = [];
  let out = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') calls.push(/(?:pow|min|max|atan2)\s*$/.test(expr.slice(0, i)));
    else if (ch === ')') calls.pop();
    const decimal = ch === ',' && !calls[calls.length - 1] && /\d/.test(expr[i - 1] || '') && /\d/.test(expr[i + 1] || '');
    if (ch === ',' && !decimal && !calls[calls.length - 1]) throw new SyntaxError('Unexpected comma');
    out += decimal ? '.' : ch;
  }
  return out;
}

// Safe math evaluator with physics constants and optional extra scope
let lastAns = 0;
function evalMath(expr, extraScope = {}) {
  // JavaScript rejects "-t**2"; "-1*t**2" is the same number.
  const clean = decimalCommas(expr).replace(/\^/g, '**').replace(/π/g, 'pi').replace(/(^|[(,])(\s*)-(?=\s*[A-Za-z\d.(])/g, '$1$2-1*');
  const scope = {
    g: PHYS.g, g0: PHYS.g0, G: PHYS.G, c: PHYS.c, R: PHYS.R, kB: PHYS.kB, NA: PHYS.NA,
    e: PHYS.e, me: PHYS.me, mp: PHYS.mp, mn: PHYS.mn, u: PHYS.u,
    eps0: PHYS.eps0, mu0: PHYS.mu0, kC: PHYS.kC, sigma: PHYS.sigma, atm: PHYS.atm,
    ME: PHYS.ME, RE: PHYS.RE, MS: PHYS.MS, AU: PHYS.AU,
    pi: Math.PI, PI: Math.PI, E: Math.E, ans: lastAns,
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
    sind: x => Math.sin(x * Math.PI / 180),
    cosd: x => Math.cos(x * Math.PI / 180),
    tand: x => Math.tan(x * Math.PI / 180),
    asind: x => Math.asin(x) * 180 / Math.PI,
    acosd: x => Math.acos(x) * 180 / Math.PI,
    atand: x => Math.atan(x) * 180 / Math.PI,
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
    ln: Math.log, log: Math.log, log10: Math.log10, pow: Math.pow,
    min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    ...extraScope
  };
  const keys = Object.keys(scope);
  const vals = Object.values(scope);
  const fn = new Function(...keys, `"use strict"; return (${clean});`);
  return fn(...vals);
}

