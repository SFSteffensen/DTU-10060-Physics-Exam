'use strict';
// Numeric checks for the optional inputs on existing cards, run against the page's default values.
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
  for (const [id, v] of Object.entries(values)) el(id).value = v;
  sandbox[fn]();
  return el(outId).innerHTML.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
const has = (out, ...parts) => parts.forEach(p => assert.ok(out.includes(p), `missing "${p}" in: ${out}`));

test('kinematics: slopes, omega, launch height', () => {
  has(run('calcGraphIntegral', 'graphOut', { graphMode: 'vt', graphPts: '10, 1.75\n25, 0' }), 'a = -0.1167 m/s², |a|/g = 0.0119');
  has(run('calcCircular', 'circOut', { circR: '2', circV: '', circW: '3', circT: '', circRpm: '', circAc: '' }), '6 m/s');
  has(run('calcInvProj', 'ipOut', { ipX: '30000', ipY: '1000', ipY0: '500', globalG: '9.8' }), '1234.1 m/s', '4.601°', '24.387 s');
});

test('forces: conical angle, scale, tied block, incline power and load, vt scaling', () => {
  const con = { conL: '1.5', conM: '0.1', conAng: '' };
  has(run('calcConical', 'conOut', { ...con, conT: '2.4' }), '65.85°');
  has(run('calcConical', 'conOut', { ...con, conV: '5.5' }), '66.02°');
  has(run('calcPulley', 'pulOut', { pulType: 'elevator', pulM2: '10', pulScale: '127' }), '+2.88 m/s²', 'speeding up going up');
  has(run('calcStacked', 'stkOut', { stkWhich: 'tied', stkMt: '3', stkMb: '4', stkMus: '0.8', stkMuk: '0.8', stkMuf: '0.8', stkF: '100' }), '78.56 N');
  has(run('calcIncline', 'incOut', { incM: '20', incAng: '0', incMus: '0.1', incMuk: '0.1', incF: '105', incFMode: 'custom', incPhi: '30', incV: '2' }),
    '→ 4 boxes', '181.9 W');
  has(run('calcDrag', 'drgOut', { drgM: '70', drgM2: '90', drgVt1: '15' }), '17.008 m/s');
});

test('rotation: disk, bullet speed, rim swing, rolling at a speed', () => {
  const disk = { rcM: '0.01', rcR: '0.05', rcDiskM: '1000', rcDiskR: '0.05', rcV: '', rcWf: '0.12' };
  has(run('calcRotColl', 'rcOut', disk), '300.01 m/s', '146.4°');
  has(run('calcRolling', 'rollOut', { rollC: '0.4', rollM: '5', rollV: '4' }), '40 J / 16 J', '56 J');
});

test('thermo: melted mass, gas energy, cycle Carnot, heat pump note', () => {
  has(run('calcHeatTransfer', 'htOut', { htP: '', htA: '0.0005', htDiam: '', htTu: 'K', htTh: '298.15', htTc: '77', htDT: '', htK: '386', htD: '0.4',
    htK2: '220, 0.5', htTime: '60', htLatent: '200' }), '33.416 W', '10.02 g');
  has(run('calcIdealGas', 'igOut', { igP: '95000', igPu: '1', igV: '23', igVu: '1', igN: '', igT: '300' }), '3.2775e+6 J');
  has(run('presetPvbCarnot', 'pvbOut'), 'Carnot $e_C');
  has(run('calcEngines', 'engOut'), 'always');
});

test('uncertainty: summary input and instrument verdicts', () => {
  has(run('calcStats', 'statOut', { statMean: '2.006', statS: '0.088', statN: '62' }), '0.011176');
  const out = run('calcMultiInst', 'multiInstOut', { multiInstData: 'A: 1.1, 1.2, 1.1, 1.2, 1.0\nB: 1.8, 0.73, 0.42, 1.5, 1.7\nC: 1.05, 2.2, 0.40, 1.25, 0.60, 0.50, 1.7' });
  has(out, 'B: random error larger', 'but not statistically significant', 'C: random error larger', 'no clear systematic offset');
});

test('does the car turn: angle between v and a', () => {
  const va = a => run('drawDgKin', 'dgKinOut', { dgKinMode: 'dv', dgDvSub: 'va', dgDvA1: '90', dgDvA2: a, dgDvM2: '1' });
  has(va('90'), 'No: it drives straight on', 'speeding up');
  has(va('0'), 'turns RIGHT', 'constant at this instant');
  has(va('225'), 'turns LEFT', 'braking');
});
