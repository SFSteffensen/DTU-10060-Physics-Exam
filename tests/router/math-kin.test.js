'use strict';
// Math fixes in kinematics, uncertainty, unit converter and the Δv sketchpad. Expected numbers computed by hand.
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
const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(ROOT, 'src', 'js', d)).sort()
  .map(f => fs.readFileSync(path.join(ROOT, 'src', 'js', d, f), 'utf8'))).join('\n;\n');
const els = {};
const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', textContent: '', checked: false };
const sandbox = { console, document: { getElementById: el } };
vm.createContext(sandbox);
vm.runInContext(js, sandbox);
Object.assign(sandbox, {
  drawPlot: () => {}, drawVecArrow: () => {}, drawFieldSymbol: () => {}, calcBBox: () => {}, getCanvasColors: () => ({}),
  drawGrid2D: () => ({ cx: 0, cy: 0, sx: x => x, sy: y => y }), prepCanvas: () => ({ ctx: ctx2d, w: 540, h: 370, col: {} })
});
const text = s => s.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function run(fn, outId, values = {}) {
  for (const k of Object.keys(els)) delete els[k];
  for (const [id, v] of Object.entries(values)) el(id).value = String(v);
  if (typeof fn === 'function') fn(); else sandbox[fn]();
  return { out: text(el(outId).innerHTML || el(outId).textContent), cls: el(outId).className || '' };
}
const has = (r, ...parts) => parts.forEach(p => assert.ok(r.out.includes(p), `missing "${p}" in: ${r.out}`));
const hasNot = (r, p) => assert.ok(!r.out.includes(p), `unwanted "${p}" in: ${r.out}`);
const isErr = (r, ...parts) => { assert.match(r.cls, /err/, r.out); has(r, ...parts); };

const blank = { suvX0: 0, suvX: '', suvV0: '', suvV: '', suvA: '', suvT: '', suvF: '', suvM: '' };
const suv = v => run('calcSuvat', 'suvOut', { ...blank, ...v });
// The main answer of the card, read back from its rows
function read(r) {
  const n = re => Number(r.out.match(re)?.[1]);
  const N = '(-?[\\d.]+(?:e[+-]?\\d+)?)';
  return {
    dx: n(new RegExp(`Delta x\\$ ${N} m`)), v0: n(new RegExp(`\\$v_0\\$ ${N} m/s`)), v: n(new RegExp(`\\$v\\$ \\(final\\) ${N} m/s`)),
    a: n(new RegExp(`Acceleration \\$a\\$ ${N} m/s²`)), t: n(new RegExp(`Time \\$t\\$ ${N} s`))
  };
}
const near = (got, want, what, tol = 2e-3) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${what}: ${got} != ${want}`);
const solves = (values, want) => {
  const r = suv(values), got = read(r);
  for (const [k, w] of Object.entries(want)) near(got[k], w, `${k} in ${r.out}`);
  return r;
};

test('suvat: negative and branch cases', () => {
  solves({ suvX: 1, suvV: -4, suvA: -9.82 }, { v0: 5.97, t: 1.015 });
  solves({ suvX: 6, suvV: -5, suvA: -2 }, { v0: 7, t: 6 });
  solves({ suvX: 0, suvV0: 10, suvA: -9.82 }, { t: 2.0367, v: -10 });
  solves({ suvX0: 1.5, suvX: 1.5, suvV0: 12, suvA: -9.82 }, { t: 2.444, v: -12 });
  has(solves({ suvV0: 10, suvA: -2, suvX: -24 }, { v: -14, t: 12 }), 'before t=0');
  solves({ suvX0: 20, suvX: 0, suvV0: 0, suvA: -9.82 }, { v: -19.82, t: 2.018 });
  solves({ suvX: 100, suvV: 30, suvT: 5 }, { v0: 10, a: 4 });
  has(solves({ suvX: 9, suvV0: 10, suvA: -2 }, { t: 1, v: 8 }), '-8 m/s (t = 9 s)');
  solves({ suvV0: 0, suvA: 1e17, suvT: 1e-13 }, { v: 1e4 });   // particle time scales are not rounded to 0
  isErr(suv({ suvX: 10, suvV0: -5, suvV: -3 }), 'before the start', '-2.5 s');
  isErr(suv({ suvX: 0, suvV0: 10, suvA: 2 }), 'never returns');
  isErr(suv({ suvV0: 0, suvA: 2, suvT: -3 }), '≥ 0');
});

test('suvat: over-specified input', () => {
  isErr(suv({ suvV0: 10, suvV: 0, suvA: -2, suvT: 4 }), 'contradict', 'Clear');
  isErr(suv({ suvV0: 0, suvA: -2, suvT: 1, suvF: 10, suvM: 2 }), 'contradict');
  solves({ suvX0: 0, suvV0: 0, suvA: 9.82, suvT: 2.02, suvX: 20 }, { t: 2.02 });   // rounded data passes
  solves({ suvV0: 10, suvA: -9.82, suvT: 2.04, suvX: 0 }, { t: 2.04, dx: 0 });
  solves({ suvV0: 10, suvV: 0, suvA: -2 }, { dx: 25, t: 5 });                       // page default unchanged
});

test('suvat: round trip over every triple and sign combination', () => {
  let seed = 7, cases = 0;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  const keys = ['dx', 'v0', 'v', 'a', 't'], id = { dx: 'suvX', v0: 'suvV0', v: 'suvV', a: 'suvA', t: 'suvT' };
  for (let s = 0; s < 350; s++) {
    const v0 = [-1, 0, 1][s % 3] * (1 + rnd(12)), a = [-1, 0, 1][Math.floor(s / 3) % 3] * (1 + rnd(6));
    const t = a && v0 * a < 0 && s % 5 === 0 ? -2 * v0 / a : (1 + rnd(12)) / 2;   // some return to the start
    const truth = { v0, a, t, v: v0 + a * t, dx: v0 * t + a * t * t / 2 };
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (let k = j + 1; k < 5; k++) {
      const tri = [keys[i], keys[j], keys[k]];
      const r = suv(Object.fromEntries(tri.map(q => [id[q], truth[q]])));
      const tag = `${tri} of ${JSON.stringify(truth)}: ${r.out}`;
      cases++;
      if (/err/.test(r.cls)) {
        const degenerate = /do not fix/.test(r.out) || (/never returns/.test(r.out) && Math.abs(truth.dx) < 1e-9);
        assert.ok(degenerate, tag);
        continue;
      }
      const got = read(r);
      assert.ok(got.t >= 0, tag);
      near(got.v, got.v0 + got.a * got.t, `v ${tag}`);
      near(got.dx, got.v0 * got.t + got.a * got.t * got.t / 2, `dx ${tag}`);
      for (const q of tri) near(got[q], truth[q], `${q} ${tag}`);
      // the motion that generated the data is the main answer or the listed second root
      if (keys.some(q => Math.abs(got[q] - truth[q]) > 2e-3 * Math.max(1, Math.abs(truth[q])))) {
        const alt = r.out.match(/ or (-?[\d.]+) m\/s \(t = (-?[\d.]+) s/);
        const second = alt && Math.abs(Number(alt[2]) - truth.t) < 2e-3 * Math.max(1, truth.t);
        // or it is the trivial t = 0 root
        assert.ok(second, `lost solution ${tag}`);
      }
    }
  }
  assert.ok(cases >= 3000);
});

test('error propagation: small values, decimal commas, e', () => {
  const ep = (errExpr, errVars) => run('calcErrorProp', 'errOut', { errExpr, errVars });
  has(ep('1/(2*pi*sqrt(L*C))', 'L = 1e-3, 0\nC = 2e-9, 1e-10'), '2813.5 (2.5%)');
  has(ep('1/d^2', 'd = 1e-9, 1e-11'), '(2%)');
  isErr(ep('m*2', 'm = 1,5'), 'decimal comma');
  isErr(ep('m*2', 'm=5,1'), 'decimal comma');
  has(ep('m*2', 'm = 1,5; 0,1'), '0.2 (6.67%)');
  has(ep('m*2', 'm = 1,5 ± 0,1'), '0.2 (6.67%)');
  has(ep('m*2', 'm = 1,5, 0,1'), '0.2 (6.67%)');
  has(ep('m*2', 'm = 10.00,0.10'), '0.2 (1%)');
  has(ep('m*2', 'm = pow(2,3), 0.1'), '0.2 (1.25%)');
  has(ep('A*e^(-t)', 'A = 2, 0.1\nt = 1, 0.1'), 'elementary charge', 'exp(-t)');
  hasNot(ep('A*exp(-t)', 'A = 2, 0.1\nt = 1, 0.1'), 'elementary charge');
  has(run('presetErr2025Q4', 'errOut'), '3%');
});

test('point and vector lists: decimal commas, nothing dropped', () => {
  has(run('calcGraphIntegral', 'graphOut', { graphMode: 'vt', graphPts: '0 0,5\n2 0,5' }), '1 m');
  isErr(run('calcGraphIntegral', 'graphOut', { graphMode: 'vt', graphPts: '0, 1\n1,5,2\n3, 1' }), '1,5,2');
  has(run('calcGraphIntegral', 'graphOut', { graphMode: 'vt', graphPts: '0,2\n2,2' }), '4 m');
  has(run('calcRelative', 'relOut', { rel1: ' 10, 0', rel2: '0, 4' }), '(10, 4) m/s');
  has(run('calcRelative', 'relOut', { rel1: '1,5 2', rel2: '0; 0' }), '(1.5, 2) m/s');
  isErr(run('calcRelative', 'relOut', { rel1: '10, 0, 3', rel2: '0, 4' }), 'exactly');
  isErr(run('drawDgKin', 'dgKinOut', { dgKinMode: 'xva', dgXvaPts: '0, 0\n2 0 7\n4, -5' }), '2 0 7');
  has(run('drawDgKin', 'dgKinOut', { dgKinMode: 'xva', dgXvaPts: '0 0,5\n2 0,5' }), '1');
  isErr(run('drawDgKin', 'dgKinOut', { dgKinMode: 'col2d', dgColM: '1', dgColVai: '1, -1', dgColVbi: '1, 1', dgColVaf: '1, 1' }), 'masses');
});

test('meeting, projectile, circular, graph v(t)', () => {
  has(run('calcMeet1D', 'meetOut', { m1X0: 0, m1V0: 0.6, m1A: 0, m2X0: 0.9, m2V0: 0, m2A: 0.2 }), '3 s', '1.8 m');
  has(run('calcProjectile', 'projOut', { projTq: 10 }), 'after landing');
  has(run('calcProjectile', 'projOut', { projXq: 500 }), 'beyond the landing point');
  hasNot(run('calcProjectile', 'projOut', { projTq: 1 }), 'after landing');
  // v0 = 25, 40°: at x = 30 the height is 30 tan40 - 9.82*900/(2*625*cos²40) = 13.1285 m
  const fam = run('calcProjectileFamily', 'projFamOut', { projTargX: 30, projTargY: 30 * Math.tan(40 * Math.PI / 180) - 9.82 * 900 / (2 * 625 * Math.cos(40 * Math.PI / 180) ** 2) });
  has(fam, '40° 3.273 62.68 13.15 0 0');
  assert.match(fam.cls, /ok/, fam.out);
  isErr(run('calcCircular', 'circOut', { circT: 2 }), 'contradict', '2.094 s');
  isErr(run('calcCircular', 'circOut', { circRpm: 60 }), 'contradict');
  has(run('calcCircular', 'circOut', { circT: 2.09 }), '3 rad/s');
  const g = run('calcGraphIntegral', 'graphOut', { graphMode: 'vt', graphPts: '0, 4\n4, 4', graphFinal: 10 });
  has(g, 'ignored');
  hasNot(g, 'Initial $x_0$ (from');
  has(run('presetQ1', 'graphOut'), '9 → 0 m/s');
  has(run('preset2025Q7', 'suvOut'), '1.6529 m/s²');
});

test('dimensions: every term of a sum is checked', () => {
  const dim = dimExpr => run('calcDimCheck', 'dimCheckOut', { dimExpr });
  isErr(dim('v^2/g - t'), 'Inconsistent sum', 'T');
  isErr(dim('sqrt(l/g + l)'), 'Inconsistent sum');
  isErr(dim('v/g) + 1'), 'Unexpected');
  has(dim('v*t + a*t^2/2'), 'Length [m]');
  has(dim('1e-3*v'), 'Speed');
  has(dim('v^2/g'), 'Length [m]');
});

test('statistics, instruments, units, compass', () => {
  has(run('calcStats', 'statOut', { statMean: 5, statS: 0.07, statN: 10, statTargetSdom: 0.01 }), 'N ≥ 49');
  const mi = run('calcMultiInst', 'multiInstOut', { multiInstData: 'A: 1.1, 1.1, 1.1\nB: 1.4, 1.4, 1.4' });
  has(mi, 'mean offset +0.3: systematic offset (the readings show no scatter');
  hasNot(mi, 'no clear systematic');
  const uc = (f, t) => run('updateUnitConv', 'ucOut', { ucCat: 'angle', ucVal: 60, ucFrom: f, ucTo: t });
  has(uc('rpm', 'deg'), 'cannot be converted');
  has(uc('rpm', 'rad/s'), '60 rpm = 6.283185 rad/s');
  has(uc('deg', 'rad'), '60 deg = 1.047198 rad');
  const label = (x, y) => sandbox.compassLabel(x, y);
  assert.equal(label(3, 2), 'Up-Right (↗, 33.7°)');
  assert.equal(label(Math.cos(130 * Math.PI / 180), Math.sin(130 * Math.PI / 180)), 'Up-Left (↖, 130°)');
  assert.equal(label(-1, -1), 'Down-Left (↙, 225°)');
  assert.equal(label(1, 0), 'Right (→, 0°)');
});
