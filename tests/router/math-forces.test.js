'use strict';
// Numeric checks for the forces / ODE math fixes. Expected values were derived independently.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = process.env.ROUTER_HTML || path.join(ROOT, 'dist', 'DTU_10060_Physics_Exam_Toolkit.html');
const page = fs.readFileSync(HTML, 'utf8').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');

const defaults = { globalG: '9.82' };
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
  const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false, toggle: () => {} }, innerHTML: '', checked: false, defaultValue: defaults[id] ?? '' };
  const sandbox = { console, document: { getElementById: el, addEventListener: () => {}, querySelector: () => null, querySelectorAll: () => [] } };
  vm.createContext(sandbox);
  const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(ROOT, 'src', 'js', d)).sort()
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'js', d, f), 'utf8')))
    .concat(fs.readFileSync(path.join(ROOT, 'src', 'js', 'app', '02-init.js'), 'utf8')).join('\n;\n');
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
const ode = v => run('runOde1D', 'odeOut', { odeV0: '0', odeDt: '0.001', ...v });

test('ODE period: started at rest in a minimum, too short a run, and the presets', () => {
  has(ode({ odeExpr: '-(3*g/(2*1.00))*sin(y)', odeY0: '-0.7853981634', odeTend: '2' }), '1.7026 s');
  has(ode({ odeExpr: '-25*y+g', odeY0: '0', odeTend: '1.5' }), '1.2566 s');
  has(ode({ odeExpr: '-25*y+g', odeY0: '0', odeTend: '1' }), 'No full cycle');
  has(run('presetOdeQ4', 'odeOut'), '1.7026 s');
});

test('ODE: the run ends exactly at t_end and a capped step count is reported', () => {
  has(ode({ odeExpr: '0', odeY0: '0', odeV0: '1', odeTend: '2.1', odeDt: '0.7' }), '2.1');
  lacks(ode({ odeExpr: '0', odeY0: '0', odeV0: '1', odeTend: '2.1', odeDt: '0.7' }), '2.8');
  has(ode({ odeExpr: '1', odeY0: '0', odeTend: '100', odeDt: '0.0001' }), '5000', 'Step enlarged to dt = 5.0000e-4 s');
});

test('ODE: bare e and c are flagged, scientific notation is not', () => {
  has(ode({ odeExpr: '-y*e^(t)', odeY0: '1' }), 'elementary charge');
  has(ode({ odeExpr: '-c*v', odeY0: '1', odeTend: '1e-9', odeDt: '1e-10' }), 'speed of light');
  lacks(ode({ odeExpr: '-2.5e-3*y + exp(-t)*cos(t)', odeY0: '1' }), 'Note');
});

test('gravity change reruns the ODE', () => {
  has(run('updateGravity', 'odeOut', { globalG: '1.62', odeExpr: '-g', odeY0: '0', odeV0: '0', odeTend: '1' }), '-0.81');
});

test('incline: friction never reverses the motion', () => {
  const inc = v => run('calcIncline', 'incOut', { incAng: '30', incM: '5', incF: '0', ...v });
  has(inc({ incMus: '', incMuk: '0.7' }), 'STAYS AT REST', 'blank');
  has(inc({ incMus: '', incMuk: '0.3' }), 'a = -2.3587 m/s²');
  has(inc({ incMus: '0.45', incMuk: '0.7' }), 'cannot exceed');
  // one of the two still the example value (what the question search leaves): dropped with a note
  has(inc({ incAng: '35', incMuk: '0.5' }), 'a = -1.6105 m/s²', 'example value');
  has(inc({ incMus: '0.2' }), 'enter μ_k');
  has(inc({ incMus: '0.4', incMuk: '' }), 'enter μ_k');
  has(inc({ incMus: '0.4', incMuk: '0.3' }), 'a = -2.3587 m/s²');
});

test('table pulley holding at rest is not reported as running toward the pulley', () => {
  const out = run('calcPulley', 'pulOut', { pulM1: '4', pulM2: '2', pulMu: '0.2', pulMus: '0.8' });
  has(out, 'HOLDS AT REST', 'Only if set moving TOWARD', '-1.964 m/s²');
  lacks(out, 't_{\\text{stop}}');
  has(run('calcPulley', 'pulOut', { pulM1: '10', pulM2: '1', pulMu: '0.3' }), 'a = +1.7855 m/s²', '11.605 N');
});

const stk3 = v => run('calcStacked', 'stkOut', { stkCount: '3', stkMuf: '0', ...v });
test('3 blocks: the lower threshold slips first and the other one is recomputed', () => {
  const bottom = { stkWhich: 'bottom', stkMt: '1', stkMm: '2', stkMb: '3', stkMus: '0.6', stkMuk: '0.4', stkMus2: '0.35', stkMuk2: '0.25' };
  has(stk3({ ...bottom, stkF: '40' }), 'never / 20.622 N', '2.455 / 2.455 / 10.878');
  has(stk3({ ...bottom, stkF: '100' }), 'never / 20.622 N', '2.455 / 2.455 / 30.878');
  const top = { stkWhich: 'top', stkMt: '3.724', stkMm: '2.097', stkMb: '4.573', stkMus: '0.921', stkMuk: '0.664', stkMus2: '0.355', stkMuk2: '0.281' };
  has(stk3({ ...top, stkF: '61.095' }), '64.968 N / 46.123 N', '7.7362 / 7.7362 / 3.5125');
  has(stk3({ ...top, stkF: '61.095', stkMuk: '0.95' }), 'must not exceed');
});

test('3-block preset and the 2-block exam cases are unchanged', () => {
  has(run('presetStk3', 'stkOut'), 'All 3 move together', '3 / 3 / 3 m/s²');
  has(run('presetJune25Q8', 'stkOut'), '15.09', '4.91');
});

test('spring: k and hanging mass alone; contradictions and unused values are reported', () => {
  const spr = v => run('calcSpring', 'sprOut', { sprF: '', sprK: '200', sprDx: '', sprM: '', ...v });
  has(spr({ sprM: '0.5' }), '0.02455 m', '4.91 N');
  has(spr({ sprF: '5', sprK: '', sprM: '0.5' }), 'not solved');
  has(spr({ sprF: '5', sprDx: '0.1' }), 'contradicts');
  has(run('calcSpring', 'sprOut'), '10 N');
});

test('strong drag lands, the default projectile is unchanged, Stokes rejects 270 degrees', () => {
  has(run('runDragProj', 'dpOut', { dpM: '0.001', dpD: '0.02', dpV0: '40' }), '0.19452 m');
  has(run('runDragProj', 'dpOut'), '57.919 m', '3.7668 s');
  has(run('calcDrag', 'drgOut', { drgMode: 'stokes', drgAng: '270' }), '180°');
});

test('pulley diagram: a2 = 0 means it stays at rest', () => {
  const out = run('drawDgPulley', 'dgPulOut', { dgPulM1: '10', dgPulM2: '1' });
  has(out, 'stays at rest');
  lacks(out, 'Different signs');
});
