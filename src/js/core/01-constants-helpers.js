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
  ['Gravitational constant', 'G', '6.67430 × 10⁻¹¹', 'N·m²/kg²'],
  ['Speed of light', 'c', '2.99792458 × 10⁸', 'm/s'],
  ['Molar gas constant', 'R', '8.31446', 'J/(mol·K)'],
  ['Boltzmann constant', 'kB', '1.380649 × 10⁻²³', 'J/K'],
  ['Avogadro constant', 'NA', '6.02214 × 10²³', 'mol⁻¹'],
  ['Elementary charge', 'e', '1.6021766 × 10⁻¹⁹', 'C'],
  ['Electron mass', 'me', '9.10938 × 10⁻³¹', 'kg'],
  ['Proton mass', 'mp', '1.67262 × 10⁻²⁷', 'kg'],
  ['Vacuum permittivity', 'eps0', '8.85419 × 10⁻¹²', 'F/m (C²/(N·m²))'],
  ['Vacuum permeability', 'mu0', '4π × 10⁻⁷ (1.2566e-6)', 'T·m/A'],
  ['Coulomb constant 1/(4πε₀)', 'kC', '8.98755 × 10⁹', 'N·m²/C²'],
  ['Stefan-Boltzmann', 'sigma', '5.67037 × 10⁻⁸', 'W/(m²·K⁴)'],
  ['Standard atmosphere', 'atm', '101325', 'Pa'],
  ['Earth mass / radius', 'ME / RE', '5.972×10²⁴ kg / 6.371×10⁶ m', 'SI'],
  ['Sun mass / 1 AU', 'MS / AU', '1.989×10³⁰ kg / 1.496×10¹¹ m', 'SI']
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

// DTU 1-2-3 uncertainty rounding rule
function formatDTU(val, unc) {
  if (!Number.isFinite(val) || !Number.isFinite(unc) || unc <= 0) return `${fmt(val)} ± ${fmt(unc)}`;
  const exp = Math.floor(Math.log10(unc));
  const lead = unc / Math.pow(10, exp);
  const sig = (lead < 3.5) ? 2 : 1; // 1, 2, or 3 -> 2 sig figs
  const decimals = Math.max(0, -(exp - (sig - 1)));
  const factor = Math.pow(10, exp - (sig - 1));
  const rUnc = Math.round(unc / factor) * factor;
  const rVal = Math.round(val / factor) * factor;
  if (exp >= 4 || exp <= -4) {
    return `(${(rVal / Math.pow(10, exp)).toFixed(sig - 1)} ± ${(rUnc / Math.pow(10, exp)).toFixed(sig - 1)}) × 10^${exp}`;
  }
  return `${rVal.toFixed(decimals)} ± ${rUnc.toFixed(decimals)}`;
}

// Safe math evaluator with physics constants and optional extra scope
let lastAns = 0;
function evalMath(expr, extraScope = {}) {
  const clean = expr.replace(/\^/g, '**').replace(/π/g, 'pi');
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

