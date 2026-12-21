'use strict';
// Electricity cards, sketchpad, solve-any and derivative fixes; expected numbers computed independently (python).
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
function load(values = {}) {
  const els = {};
  const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', checked: false };
  const sandbox = { console, document: { getElementById: el } };
  vm.createContext(sandbox);
  const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(ROOT, 'src', 'js', d)).sort()
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'js', d, f), 'utf8'))).join('\n;\n');
  vm.runInContext(js + '\n;Object.assign(globalThis, { SOLVE_ANY, saSolve, dfDeriv, dfStationary, dfFunc });', sandbox);
  Object.assign(sandbox, {
    drawPlot: () => {}, drawVecArrow: () => {}, drawFieldSymbol: () => {}, calcBBox: () => {}, getCanvasColors: () => ({}),
    drawGrid2D: () => ({ sx: x => x, sy: y => y }), prepCanvas: () => ({ c: {}, ctx: ctx2d, w: 540, h: 370, col: {} })
  });
  for (const [id, v] of Object.entries(values)) el(id).value = v;
  return { sandbox, el };
}
function run(fn, outId, values) {
  const { sandbox, el } = load(values);
  sandbox[fn]();
  const out = el(outId);
  return { cls: out.className, text: out.innerHTML.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}
const has = (o, ...parts) => parts.forEach(p => assert.ok(o.text.includes(p), `missing "${p}" in: ${o.text}`));
const lacks = (o, ...parts) => parts.forEach(p => assert.ok(!o.text.includes(p), `unwanted "${p}" in: ${o.text}`));
const err = (o, ...parts) => { assert.equal(o.cls, 'out-box err', o.text); has(o, ...parts); };
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-300, Math.abs(b)), `${a} != ${b}`);

test('point charges: spaces, brackets, decimal commas, bad lines', () => {
  const at = chgP => run('calcCharges', 'chgOut', { chgP });
  for (const p of [' 1, 2, 0', '(1, 2, 0)', '1 2 0']) has(at(p), '-764.58 V');
  assert.equal(at('0 0,5 0').text, at('0, 0.5, 0').text);
  err(at('0, 0,5, 0'), 'field point', 'point');
  err(at('0, 0.5'), 'exactly 3');
  err(run('calcCharges', 'chgOut', { chgList: '1e-6, -0.5, 0, 0\n-1e-6, 0.5, 0' }), '-1e-6, 0.5, 0', 'exactly 4');
  err(run('calcCharges', 'chgOut', { chgList: '1e-6, -0,5, 0, 0' }), '1e-6, -0,5, 0, 0');
  assert.equal(run('calcCharges', 'chgOut', { chgList: '1e-6; -0,5; 0; 0\n-1e-6 0,5 0 0' }).text, run('calcCharges', 'chgOut').text);
  const on = at('0.5, 0, 0');
  assert.equal(on.cls, 'out-box warn');
  has(on, 'P lies on charge q2', 'OTHER charges', '8987.6 V');
});

test('charged pendulum: slack at release is refused, presets unchanged', () => {
  err(run('calcChargedPendulum', 'cpOut', { cpTh0: '150' }), 'SLACK at release');
  err(run('calcChargedPendulum', 'cpOut', { cpTh0: '150', cpTh: '150' }), 'SLACK at release');
  has(run('presetCp2024Q20', 'cpOut'), '0.003 N', '0.31623 m/s');
  assert.equal(run('calcChargedPendulum', 'cpOut', { cpMode: 'eg_horiz', cpTh0: '60', cpTh: '10' }).cls, 'out-box ok');
});

test('uniform-E motion: only what happens before the impact; resting on a plate', () => {
  const m = v => run('calcEFieldMotion', 'emOut', { emQ: '0', emY0: '1', emVx: '5', emVy: '20', ...v });
  const o = m();
  has(o, 'HITS CEILING', 't = 0.076434 s', 'Not reached');
  lacks(o, 'Range', 'h_{\\max}');
  has(m({ emVy: '3' }), 'h_{\\max}', 'Range');
  has(m({ emY0: '0', emVx: '0', emVy: '0' }), 'Rests on the floor');
  has(m({ emY0: '2.5', emVx: '0', emVy: '0', emGrav: '0', emQ: '1' }), 'Rests on the ceiling');
});

test('Ohm and wire: conflicting typed values are reported', () => {
  err(run('calcOhm', 'ohmOut', { ohmI: '0.5' }), 'I = 3 A', 'I = 0.5 A', 'Clear one of V, I, R');
  err(run('calcOhm', 'ohmOut', { ohmP: '100' }), 'P = 36 W', 'P = 100 W');
  has(run('calcOhm', 'ohmOut', { ohmI: '3', ohmP: '35.8' }), '36 W');
  err(run('calcWire', 'wrOut', { wrRtarget: '0.6' }), 'Target R = 0.6', '0.5348', 'Clear');
  has(run('calcWire', 'wrOut', { wrRtarget: '0.6', wrDT: '' }), '31.281 K');
  has(run('calcWire', 'wrOut', { wrRtarget: '0.535' }), '0.53476 Ω', 'gives the Target');
});

test('relativistic warning and negative time', () => {
  const fast = run('calcFieldDist', 'edOut', { edPart: 'electron', edDV: '500000' });
  assert.equal(fast.cls, 'out-box warn');
  has(fast, 'relativistic', '2.5868e+8 m/s', '86.3% c');
  assert.equal(run('calcFieldDist', 'edOut').cls, 'out-box ok');
  err(run('calcPotCurEnergy', 'pceOut', { pceDt: '', pceDQ: '-10' }), 'opposite signs');
});

test('charge sketchpad: charges typed in coulombs are not zero, cancellation still is', () => {
  const o = run('drawDgElec', 'dgElecOut', { dgElecList: '2e-6, 0, 0', dgElecProbes: 'P, 1, 0' });
  has(o, '2.000e-6', 'Positive (V > 0)', 'Right');
  lacks(o, 'Zero (|');
  has(run('drawDgElec', 'dgElecOut', { dgElecList: '2e-6, -1, 0\n2e-6, 1, 0', dgElecProbes: 'M, 0, 0' }), 'Zero (|', 'Positive (V > 0)');
  has(run('presetDgElecW1Ex1', 'dgElecOut'), 'Zero (V = 0)');
});

test('solve-any: exact cos 90 and sin 180', () => {
  const { sandbox: s } = load();
  const solve = (id, si) => s.saSolve(s.SOLVE_ANY.find(f => f.id === id), si);
  assert.match(solve('work', { W: 100, F: NaN, d: 8, th: 90 }).err, /No physical solution/);
  assert.match(solve('flux', { Phi: 0.001, B: NaN, A: 0.005, th: 90 }).err, /No physical solution/);
  assert.match(solve('lorentz', { F: 4e-14, q: 1.6e-19, v: 5e5, B: NaN, th: 180 }).err, /No physical solution/);
  assert.equal(solve('lorentz', { F: NaN, q: 1.6e-19, v: 5e5, B: 1, th: 180 }).sols[0], 0);
});

test('derivatives of fast oscillations, and no stationary points at a pole', () => {
  const { sandbox: s } = load();
  const d = (e, t, n) => s.dfDeriv(s.dfFunc(e), t, n);
  close(d('sin(6283.18*t)', 0, 1), 6283.18, 1e-6);
  close(d('sin(1000*t)', 0.013, 2), -420167.0368, 1e-5);
  close(d('sin(314.159265*t)', 60, 1), 314.159265, 1e-5);
  close(d('sin(1000000*t)', 1, 1), 936752.127, 1e-4);
  close(d('4*t^3 - 6*t^2 + 2', 1, 2), 12, 1e-5);
  close(d('1000000000 + sin(t)', 0, 1), 1, 1e-4);
  for (const [e, a, b] of [['1/t', -1, 1], ['1/(t-0.3)', -1, 1], ['1/t^2', -1, 1]]) assert.equal(s.dfStationary(s.dfFunc(e), a, b).length, 0, e);
  assert.equal(s.dfStationary(s.dfFunc('t + 1/t'), -3, 3).length, 2);
});
