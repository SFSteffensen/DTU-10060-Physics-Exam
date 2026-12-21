'use strict';
// Numbers for the Thermodynamics I cards: two-layer conduction, phase changes in mixing, contradictory input.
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
  const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', checked: false, selectedOptions: [{ textContent: 'min' }] };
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

const lacks = (out, ...parts) => parts.forEach(p => assert.ok(!out.includes(p), `unexpected "${p}" in: ${out}`));
const ht = v => run('calcHeatTransfer', 'htOut', v);
const mix = (m1, T1, m2, T2, v = {}) => run('calcThermalMix', 'mixOut', { mixMode: 'melt', mixM1: m1, mixC1: '2100', mixT1: T1,
  mixM2: m2, mixC2: '4186', mixT2: T2, mixL: '334', mixTm: '0', mixCLiq: '4186', ...v });
const steam = (m2, v = {}) => mix('0.5', '150', m2, '90', { mixMode: 'condense', mixC1: '2010', mixL: '2256', mixTm: '100', ...v });

test('two layers: the ΔT field drives both rows', () => {
  const out = ht({ htDT: '100', htK2: '0.04, 0.1', htTime: '3600' });
  has(out, '79.602 W', '2.8657e+5 J', '16000 W', 'The ΔT field (100 K) is used');
});

test('two layers: every unknown uses the total resistance', () => {
  const b = { htTc: '273', htK2: '0.04, 0.05' };
  has(ht({ ...b, htP: '20', htK: '' }), 'k₁=0.006897 ');
  has(ht({ htP: '100', htTc: '', htK2: '0.04, 0.1' }), '174.4 K', 'ΔT=125.6 K');
  has(ht({ ...b, htP: '100', htA: '' }), '4.6759 m²');
  has(ht({ ...b, htP: '20', htD: '' }), 'd₁=1.16 m');
  has(ht({ ...b, htP: '100', htK: '' }), 'No positive solution');
});

test('conduction: contradictory P is an error, rounded P passes', () => {
  has(ht({ htP: '1000' }), 'Contradiction', '4296 W');
  has(ht({ htP: '4300' }), '4300 W');
  lacks(ht({ htP: '4300' }), 'Contradiction');
});

test('two layers: decimal commas, and a note when the text is unusable', () => {
  has(ht({ htK2: '0,04, 0,1' }), '21.373 W');
  has(ht({ htK2: '0.04,0.1' }), '21.373 W');
  has(ht({ htK2: '0,04' }), 'Not used');
  has(ht({ htK2: '0,04,0,1' }), 'Not used');
});

test('ice mixing: water freezes', () => {
  has(mix('1', '-50', '0.1', '10'), '-29.184 °C', 'ALL THE WATER FREEZES', '187.3 / -161.1 / 26.236 J/K');
  has(mix('0.5', '-20', '0.2', '5'), '0 °C', '0.050341 kg', 'PART OF THE WATER FREEZES', '79.84 / -76.74 / 3.0986 J/K');
  has(run('presetMixIce', 'mixOut'), 'PARTIAL MELT');
});

test('steam mixing: liquid boils', () => {
  has(steam('0.1'), '100 °C', '0.020418 kg', 'PART OF THE LIQUID BOILS', '-126.4 / 134.8 / 8.4424 J/K');
  has(steam('0.01'), '126.6 °C', 'ALL THE LIQUID BOILS', '-57.16 / 62.98 / 5.817 J/K');
  has(run('presetMixSteam', 'mixOut'), 'COMPLETE CONDENSATION');
});

test('heating curve: adjacent flat pieces are one plateau', () => {
  const out = run('calcHeatCurve', 'hcOut', { hcPts: 'A 0 0; B 2 2; C 3 2; D 5 2; E 7 4; F 10 4', hcStart: 'solid', hcTu: '60', hcP: '100', hcM: '1' });
  has(out, 'B–D: melting', 'L_f = PΔt/m = 18000 J/kg', 'EF: boiling');
});

test('ideal gas: n against m and M', () => {
  const v = { igP: '', igT: '300', igMass: '5', igMolar: '32', igMassU: '1e-3' };
  has(run('calcIdealGas', 'igOut', v), 'Clear n');
  has(run('calcIdealGas', 'igOut', { ...v, igN: '' }), '1.2179e+5 Pa');
  has(run('calcIdealGas', 'igOut', { ...v, igN: '0.156' }), 'Pa');
});

test('mean free path: contradictory v_rms or λ', () => {
  has(run('calcMfp', 'mfpOut', { mfpVrms: '1000' }), 'Contradiction', 'Clear T or M');
  lacks(run('calcMfp', 'mfpOut', { mfpVrms: '508' }), 'Contradiction');
  has(run('calcMfp', 'mfpOut', { mfpLam: '500' }), 'Contradiction', 'Clear one of T, p, r, λ');
});

test('water heating: phase selector must fit, 0 and 100 °C are flagged', () => {
  const up = run('calcWaterHeating', 'calOut', { calT1: '0', calT2: '20', calPhase: 'freeze' });
  has(up, '417.72 kJ', 'If it starts as liquid water: Q = 83.72 kJ');
  has(run('calcWaterHeating', 'calOut', { calT1: '0', calT2: '20', calPhase: 'auto' }), '83.72 kJ', 'assumed liquid water');
  has(run('calcWaterHeating', 'calOut', { calT1: '20', calT2: '80', calPhase: 'freeze' }), '251.16 kJ', 'ignored');
  has(run('calcWaterHeating', 'calOut', { calT1: '150', calT2: '100', calPhase: 'boil' }), '-2356.5 kJ');
  has(run('calcWaterHeating', 'calOut', { calT1: '0', calT2: '-10', calPhase: 'auto' }), '-21 kJ', 'assumed ice');
  has(run('calcWaterHeating', 'calOut', { calT1: '0', calT2: '0' }), '334 kJ', 'Heat is removed when freezing');
  const q10 = run('preset2025Q10', 'calOut');
  has(q10, '18.57 min');
  lacks(q10, 'ignored', 'Ambiguous');
  has(run('calcWaterHeating', 'calOut', { calM: '2.3', calT1: '15', calT2: '100', calPhase: 'auto', calP: '1500', calCop: '1', calCw: '4190' }),
    '9.102 min', 'assumed liquid water');
});
