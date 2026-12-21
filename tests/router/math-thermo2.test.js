'use strict';
// Numeric checks for the Thermodynamics II math fixes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = process.env.ROUTER_HTML || path.join(ROOT, 'dist', 'DTU_10060_Physics_Exam_Toolkit.html');
const page = fs.readFileSync(HTML, 'utf8').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');

const defaults = {};
for (const [, attrs] of page.matchAll(/<input\b([^>]*)>/g)) {
  const id = attrs.match(/\sid="([^"]+)"/);
  if (id) defaults[id[1]] = attrs.match(/\svalue="([^"]*)"/)?.[1] ?? '';
}
for (const [, id, body] of page.matchAll(/<textarea\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g)) defaults[id] = body;
for (const [, id, body] of page.matchAll(/<select\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...body.matchAll(/<option\b[^>]*?value="([^"]*)"([^>]*)>/g)];
  defaults[id] = (opts.find(o => o[2].includes('selected')) || opts[0])?.[1] ?? '';
}

const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true });
function run(fn, outId, values = {}) {
  const els = {};
  const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', checked: false };
  const sandbox = { console, document: { getElementById: el } };
  vm.createContext(sandbox);
  const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(ROOT, 'src', 'js', d)).sort()
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'js', d, f), 'utf8'))).join('\n;\n');
  vm.runInContext(js, sandbox);
  Object.assign(sandbox, {
    drawPlot: () => {}, drawVecArrow: () => {}, drawFieldSymbol: () => {}, calcBBox: () => {}, getCanvasColors: () => ({}),
    prepCanvas: () => ({ ctx: ctx2d, w: 540, h: 370, col: {} })
  });
  for (const [id, v] of Object.entries(values)) { if (typeof v === 'boolean') el(id).checked = v; else el(id).value = v; }
  sandbox[fn]();
  return el(outId).innerHTML.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
const has = (out, ...parts) => parts.forEach(p => assert.ok(out.includes(p), `missing "${p}" in: ${out}`));

const tp = v => run('calcThermoProcess', 'tpOut', { tpType: 'isobaric', tpD: '5', tpTu: 'K', tpGamma: '', tpN: '1', tpP1: '1e5', tpV1: '', tpT1: '300', tpP2: '', tpV2: '', tpT2: '', ...v });

test('tpOut: typed values that contradict the solved state are errors', () => {
  has(tp({ tpT2: '600', tpV2: '0.85' }), 'Conflicting', 'T₂ = 600 K');
  has(tp({ tpType: 'adiabatic', tpV2: '0.05', tpT2: '600' }), 'Conflicting', 'T₂ = 600 K');
  has(tp({ tpType: 'isothermal', tpV2: '0.05', tpP2: '2e5' }), 'Conflicting', 'p₂ = 2.000e+5 Pa');
  has(tp({ tpV1: '0.01', tpT2: '600' }), 'Conflicting state 1', '120.3 K');
  has(tp({ tpP2: '2e5' }), 'Conflicting', 'p₂');
  // consistent, rounded over-specification still solves
  has(tp({ tpT2: '600', tpV2: '0.0499' }), 'Heat Added');
  has(run('presetQ15', 'tpOut'), '-3417');
});

const pvb = (segs, v = {}) => run('calcPvBuilder', 'pvbOut', { pvbD: '5', pvbN: '1', pvbName0: 'A', pvbV0: '.02', pvbP0: '2e5', pvbT0: '', pvbSegs: segs, ...v });

test('pvbOut: a cycle that does not close is an error', () => {
  has(pvb('A -> B, isobaric, V=.04\nB -> C, adiabatic, V=.06\nC -> A, isothermal'), 'does not close at A');
});

test('pvbOut: target units, unreadable text and conflicting targets', () => {
  has(pvb('A -> B, isochoric, p=2 atm', { pvbP0: '101325' }), 'p=2.027e+5');
  has(pvb('A -> B, isobaric, V=30 L'), 'B (V=0.03,');
  has(pvb('A -> B, isobaric, V=3 gal'), 'Cannot read "V=3 gal"');
  has(pvb('A -> B, isobaric, V=2,5'), 'Cannot read "5"');
  has(pvb('A -> B, isobaric, X=3'), 'Cannot read "X=3"');
  has(pvb('A -> B, isobaric, V=.03, p=9'), 'Conflicting targets', 'typed p = 9 Pa');
});

test('pvbOut: overridden n is shown; presets unchanged', () => {
  // n = 2e5 * 0.02 / (8.314 * 300) = 1.604 mol
  has(pvb('A -> B, isobaric, V=.04', { pvbT0: '300' }), 'n = 1.604 mol', 'is not used');
  for (const p of ['presetPvb2025Q13', 'presetPvbTrain', 'presetPvbCarnot']) assert.ok(run(p, 'pvbOut').includes('States:'), p);
});

const cyc = (cycPts, v = {}) => run('calcPvCycle', 'cycOut', { cycD: '5', cycN: '', cycClose: '1', cycRefV: '', cycRefT: '', cycRefTu: 'K', cycPts, ...v });

test('cyc and pvb: heat that changes sign inside a straight leg', () => {
  has(cyc('A, 1, 1\nB, 1, 5\nC, 5, 1'), '28.75 J', 'e = 27.83%', 'B→C', '+18.75 J', '-6.75 J');
  has(cyc('A, 1, 1\nB, 5, 1\nC, 1, 5'), '20.75 J', 'K_R = 2.59');
  has(cyc('A, 1, 1\nB, 1, 5\nC, 5, 1', { cycD: '3' }), '21.125 J', 'e = 37.87%');
  has(pvb('A -> B, isochoric, p=5\nB -> C, linear, V=5, p=1\nC -> A, isobaric', { pvbV0: '1', pvbP0: '1' }), 'Q_in = 28.75 J', '27.83%');
  has(run('presetQ14', 'cycOut'), 'e = 9.639%');
  has(run('preset2025Q15', 'cycOut'), 'K_R = 5.5');
});

test('cycOut: n against T_ref, and unreadable vertex lines', () => {
  has(cyc('A, 1, 1\nB, 3, 1\nC, 3, 3', { cycN: '1', cycRefT: '300' }), 'Conflicting', 'n = 1 mol', 'T_ref = 300 K');
  for (const bad of ['C, 3, 3kPa', 'C 2 300,000', 'C, 2,5, 100']) has(cyc(`A, 1, 1\nB, 3, 1\n${bad}\nD, 1, 3`), `Cannot read vertex line "${bad}"`);
});

test('entOut: free expansion has no work and no heat', () => {
  const ent = entRev => run('calcEntropy', 'entOut', { entMode: 'gas', entTu: 'K', entA: '1', entB: '5', entT1: '300', entT2: '300', entV1: '1', entV2: '2', entRev });
  has(ent('irrev'), 'W_by = 0 J | Q_in = 0 J', '5.7631 J/K');
  has(ent('rev'), 'W_by = 1729 J');
});

test('ocOut: impossible Otto temperatures and r_c > r', () => {
  const oc = v => run('calcEngineCycle', 'ocOut', { ocR: '8', ocRc: '2', ocGamma: '1.4', ocTu: 'K', ocTmin: '300', ocTmax: '1200', ocN: '1', ...v });
  const out = oc({ ocTmax: '600' }); // T2 = 300 * 8^0.4 = 689.2 K
  has(out, 'Otto cycle IMPOSSIBLE', '689.2', 'Stirling $Q_H$');
  assert.ok(!out.includes('Otto $Q_H$'), out);
  has(oc({ ocRc: '9' }), 'cannot exceed');
  has(oc({}), 'Otto $Q_H$');
});

test('engOut: rounded Carnot efficiency is the limit; temperatures keep 4 digits', () => {
  const eng = v => run('calcEngines', 'engOut', { engTc: '273', engTcu: 'K', engTh: '373', engThu: 'K', engQh: '', engQc: '', engW: '', engMetricType: 'e', ...v });
  const out = eng({ engKp: '0.2685', engCarnot: true }); // e_C = 100/373 = 0.26810
  has(out, 'At Carnot (reversible) limit');
  assert.ok(!out.includes('Violation'), out);
  has(eng({ engKp: '0.5' }), '2nd Law Violation', 'T_C = 273 K, T_H = 373 K');
});
