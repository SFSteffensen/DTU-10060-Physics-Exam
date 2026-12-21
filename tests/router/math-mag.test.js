'use strict';
// Numbers behind the magnetism / induction fixes, computed independently of the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = process.env.ROUTER_HTML || path.join(ROOT, 'dist', 'DTU_10060_Physics_Exam_Toolkit.html');
const SRC = process.env.MATH_SRC || path.join(ROOT, 'src');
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
  const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(SRC, 'js', d)).sort()
    .map(f => fs.readFileSync(path.join(SRC, 'js', d, f), 'utf8'))).join('\n;\n');
  vm.runInContext(js, sandbox);
  Object.assign(sandbox, {
    drawPlot: () => {}, drawVecArrow: () => {}, drawFieldSymbol: () => {}, drawGrid2D: () => ({ sx: x => x, sy: y => y }),
    calcBBox: () => {}, getCanvasColors: () => ({}), compassLabel: () => '',
    prepCanvas: () => ({ c: {}, ctx: ctx2d, w: 540, h: 370, col: {} })
  });
  for (const [id, v] of Object.entries(values)) el(id).value = v;
  sandbox[fn]();
  return el(outId).innerHTML.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
const has = (out, ...parts) => parts.forEach(p => assert.ok(out.includes(p), `missing "${p}" in: ${out}`));
const lacks = (out, ...parts) => parts.forEach(p => assert.ok(!out.includes(p), `unexpected "${p}" in: ${out}`));

test('bending field: relativistic for a 2 MeV electron, classical for a 2 MeV proton', () => {
  // pc = sqrt(2^2 + 2*2*0.510999) = 2.4584 MeV, B = pc/(c*0.5 m) = 0.01640 T
  has(run('calcEmW3', 'ew3Out', { ew3Part: 'electron' }), '0.0164 T', '0.979c', 'Classical (not valid', '0.009538 T');
  const p = run('calcEmW3', 'ew3Out');
  has(p, '1.957e+7 m/s', '0.4087 T'); lacks(p, 'relativistic');
  has(run('calcEmW3', 'ew3Out', { ew3K: '' }), 'Enter kinetic energy');
});

test('velocity selector: speed-of-light checks', () => {
  const e = { vsPart: 'electron', vsM: '9.1093837e-31' };
  has(run('calcVelSelector', 'vsOut', { ...e, vsDV: '5000' }), 'Warning', '0.1c');
  has(run('calcVelSelector', 'vsOut', { ...e, vsDV: '1e6' }), 'exceeds the speed of light');
  // Q23 preset values: v = sqrt(2*e*200/1.67e-27)
  const q23 = run('presetQ23', 'vsOut');
  has(q23, '1.9590e+5 m/s'); lacks(q23, 'Warning');
});

test('coaxial: L2 = 0 is a loop, L1 required, blanks explained', () => {
  const c = { bfType: 'coaxial2', bfCoaxKind: 'solenoids', bfI1: '2', bfI2: '-1.5', bfN: '500', bfY: '0.5', bfN2: '300', bfR2: '0.05', bfX: '0' };
  // loop: mu0*300*1.5/(2*0.05) = 0.0056549 T; solenoid 1: mu0*1000*2 = 0.0025133 T
  has(run('calcBField', 'bfOut', { ...c, bfL2: '0' }), '-0.0056549 T', '-0.0031416 T', 'Loop 2');
  has(run('calcBField', 'bfOut', { ...c, bfL2: '' }), '-0.001131 T', 'Solenoid 2');
  has(run('calcBField', 'bfOut', { ...c, bfL2: '0.5' }), '0.0013823 T');
  has(run('calcBField', 'bfOut', { ...c, bfY: '' }), 'length L₁');
  has(run('calcBField', 'bfOut', { ...c, bfY: '0' }), 'length L₁');
  has(run('calcBField', 'bfOut', { ...c, bfCoaxKind: 'loops', bfR: '0.05', bfY: '' }), 'axis position y');
  has(run('calcBField', 'bfOut', { bfType: 'concentric', bfR: '' }), 'radii a and b');
});

test('Faraday: AC generator ignores theta, Hall needs A, sin mode unchanged', () => {
  const ac = { farMode: 'ac', farB: '0.5', farL: '0.02', farV: '100', farR: '5', farExtra: '20', farTh: '60' };
  has(run('calcFaraday', 'farOut', ac), '20 V', '4 A', 'not used');
  has(run('calcFaraday', 'farOut', { ...ac, farMode: 'sin', farTh: '0', farT: '0' }), '20 V', 'I_max = 4 A');
  has(run('calcFaraday', 'farOut', { farMode: 'hall', farB: '0.5', farL: '0.01', farV: '10', farR: '8.5e28', farExtra: '' }), 'cross-section area');
});

test('loop in B(y): the row says which current a_y uses', () => {
  const v = { ilW: '.2', ilM: '.05', ilBt: '.8', ilBb: '.2', ilI: '3', ilGrav: '1', ilVy: '-5', ilR: '.05' };
  // F = 0.36 N (typed I) + 1.44 N (induced) - 0.491 N, over 0.05 kg
  has(run('calcInhomLoop', 'ilOut', v), 'typed $I$ only', '-2.62 m/s²', '26.18 m/s²');
  has(run('calcInhomLoop', 'ilOut', { ...v, ilVy: '-1', ilR: '0.5' }), '-2.62 m/s²', '-2.044 m/s²');
  lacks(run('calcInhomLoop', 'ilOut', { ...v, ilVy: '0' }), 'typed');
});

test('multi-wire lines: decimal commas and short lines are errors that quote the line', () => {
  has(run('calcMultiWireB', 'mwOut', { mwList: '10, -0,05, 0\n-10, 0.05, 0' }), 'Cannot read the line 10, -0,05, 0');
  has(run('calcMultiWireB', 'mwOut', { mwList: '10, -0.05, 0\n-10, 0.05' }), 'Cannot read the line -10, 0.05');
  has(run('calcMultiWireB', 'mwOut', { mwP: '0, 0,05' }), 'Enter at least 1 wire');
  // two 10 A wires at x = ∓0.05, probe (0, 0.05): By = 2 * mu0*10/(2π*0.005) * 0.05 = 4e-5 T
  has(run('calcMultiWireB', 'mwOut'), '40 µT');
  has(run('drawDgWires', 'dgWireOut', { dgWireMode: 'perp', dgWirePerpList: '-1, 0, 1\n-1, -0,87, -0.5' }), 'Cannot read the line -1, -0,87, -0.5');
  has(run('drawDgWires', 'dgWireOut', { dgWireMode: 'perp', dgWireProbe: '0,5, 0' }), 'probe');
});

test('induction graph: labels follow the +B direction', () => {
  has(run('drawDgInduct', 'dgIndOut', { dgIndSign: 'out' }), 'B (dB/dt &lt; 0) ⇒ CCW ↺', 'C (dB/dt &gt; 0) ⇒ CW ↻');
  has(run('drawDgInduct', 'dgIndOut', { dgIndSign: 'in' }), 'B (dB/dt &lt; 0) ⇒ CW ↻', 'C (dB/dt &gt; 0) ⇒ CCW ↺');
  has(run('onDgIndPresetChange', 'dgIndOut', { dgIndPreset: 'ramp2025' }), 'CCW ↺ (B into the page)');
});

test('other blanks give a message, not a dash', () => {
  has(run('calcRHR', 'rhrOut', { rhrS: '' }), 'signed charge q');
  has(run('calcHvdc', 'hvOut', { hvV: '' }), 'Enter power');
  has(run('calcMetalN', 'mnOut', { mnM: '' }), 'molar mass');
  has(run('calcEmW6', 'ew6Out', { ew6R: '' }), 'Enter radii');
  has(run('calcEmW5', 'ew5Out', { ew5Mu: '' }), 'enter n, I and dipole');
});
