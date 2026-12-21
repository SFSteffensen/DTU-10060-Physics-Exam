'use strict';
// Numbers of the solve-any table and the gap solvers (12-solve-any.js, 13-gap-solvers.js), run without a browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({ document: { getElementById: () => null } });
const src = ['core/01-constants-helpers.js', 'modules/12-solve-any.js', 'modules/13-gap-solvers.js']
  .map(f => fs.readFileSync(path.join(__dirname, '../../src/js', f), 'utf8')).join('\n');
vm.runInContext(src + '\n;Object.assign(globalThis, { PHYS, SA_UNITS, SOLVE_ANY, saUnit, saSolve, flSolve, flxSolve, dfDeriv, dfStationary, dfFunc, abSolve, swgSolve, swgBody, rodSolve, tcbSolve, rodHoldSolve });', ctx);
const C = ctx;
const near = (a, b, rel = 1e-4) => assert.ok(Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-12), `${a} != ${b}`);

// SI values of a formula's worked example, with `blank` removed and overrides applied
function example(f, over = {}) {
  return Object.fromEntries(f.vars.map(([key, , kind, ex, , exUnit]) => {
    const u = C.saUnit(kind, exUnit);
    return [key, key in over ? over[key] : (ex === null ? NaN : ex * u.k + u.off)];
  }));
}
const F = id => C.SOLVE_ANY.find(f => f.id === id);

test('every solve-any example has one blank and a solution, and every other variable solves back', () => {
  for (const f of C.SOLVE_ANY) {
    const si = example(f);
    const res = C.saSolve(f, si);
    assert.ok(!res.err, `${f.id}: ${res.err}`);
    const full = { ...si, [res.key]: res.sols[0] };
    for (const [key] of f.vars) {
      const back = C.saSolve(f, { ...full, [key]: NaN });
      assert.ok(!back.err, `${f.id}.${key}: ${back.err}`);
      assert.ok(back.sols.some(x => Math.abs(x - full[key]) <= 1e-6 * Math.abs(full[key])), `${f.id}.${key}: ${back.sols} misses ${full[key]}`);
    }
  }
});

test('solve-any spot values', () => {
  near(C.saSolve(F('velsel'), example(F('velsel'))).sols[0], 2e5);
  near(C.saSolve(F('expL'), example(F('expL'))).sols[0], 25);
  near(C.saSolve(F('radiation'), example(F('radiation'))).sols[0], 326.069);
  near(C.saSolve(F('wireRd'), example(F('wireRd'))).sols[0], 23.0999);
  const two = C.saSolve(F('lorentz'), example(F('lorentz'))).sols;
  near(two[0], 29.955); near(two[1], 150.045);
  near(C.saSolve(F('lorentz'), example(F('lorentz'), { F: C.PHYS.e * 5e5 })).sols[0], 90);
});

test('solve-any refuses: no root, wrong blank count, negative magnitude, undetermined', () => {
  assert.match(C.saSolve(F('lorentz'), example(F('lorentz'), { F: 1 })).err, /No physical solution/);
  assert.match(C.saSolve(F('velsel'), example(F('velsel'), { E: NaN })).err, /exactly one/);
  assert.match(C.saSolve(F('velsel'), example(F('velsel'), { B: -1 })).err, /negative/);
  assert.match(C.saSolve(F('impulse'), example(F('impulse'), { F: 0, dv: 0, m: NaN, dt: 1 })).err, /Every value/);
});

const nan = Object.fromEntries(['d', 'cv', 'n', 'T1', 'p1', 'V1', 'M', 'vrms', 'Q', 'W', 'dU', 'dT', 'T2', 'r', 'V2', 'p2'].map(k => [k, NaN]));
const fl = o => C.flSolve({ ...nan, ...o });

test('first law: isobaric heat input, constant-volume v_rms, adiabatic, general', () => {
  const a = fl({ proc: 'isobaric', d: 5, n: 1, T1: 300, Q: 500 });
  near(a.W, 500 * 2 / 7); near(a.dU, 500 * 5 / 7); near(a.dT, 17.1818);
  const b = fl({ proc: 'isochoric', d: 3, n: 3, M: 0.004, vrms: 900, Q: 2400 });
  near(b.T1, 129.894); near(b.T2, 194.039); near(b.vrms2, 1100);
  const c = fl({ proc: 'adiabatic', d: 3, n: 1, T1: 300, r: 2 });
  near(c.W, 1384.506); assert.equal(c.Q, 0);
  near(fl({ proc: 'adiabatic', d: 3, n: 1, T1: 300, W: c.W }).r, 2);
  near(fl({ proc: 'isothermal', d: 5, n: 1, T1: 300, W: 1000 }).r, Math.exp(1000 / (C.PHYS.R * 300)));
  near(fl({ proc: 'general', Q: 600, W: 90 }).dU, 510);
  near(fl({ proc: 'cycle', W: 90 }).Q, 90);
  // isobaric Q -> W and ΔU need neither n nor T
  near(fl({ proc: 'isobaric', d: 3, Q: 500 }).W, 200);
  assert.match(fl({ proc: 'isochoric', d: 3, W: 5 }).err, /W=0/);
  assert.match(fl({ proc: 'isobaric', d: 5, Q: 500, dU: 100 }).err, /contradict/);
  assert.match(fl({ proc: 'general', Q: 1 }).err, /two/);
});

test('flux change: flip, pull out, rotate', () => {
  const base = { N: 100, R: 10, dt: 0.2, B1: 0.5, B2: 0.5, A1: 0.01, A2: 0.01, th1: 0, th2: 180 };
  const flip = C.flxSolve(base);
  near(flip.emf, 5); near(flip.I, 0.5); near(flip.Q, 0.1);
  near(C.flxSolve({ ...base, B2: 0, th2: 0 }).Q, 0.05);
  const rot = C.flxSolve({ ...base, th2: 90 });
  assert.equal(rot.Phi2, 0); near(rot.emf, 2.5);
});

test('derivatives: polynomial, fast oscillation, stationary points', () => {
  const p = C.dfFunc('4*t^3 - 6*t^2 + 2');
  near(C.dfDeriv(p, 2, 1), 24, 1e-7); near(C.dfDeriv(p, 2, 2), 36, 1e-6);
  const s = C.dfFunc('0.02*sin(377*t)');
  near(C.dfDeriv(s, 0, 1), 7.54, 1e-6);
  near(C.dfDeriv(s, 0.01, 2), -0.02 * 377 * 377 * Math.sin(3.77), 1e-5);
  assert.equal(C.dfDeriv(C.dfFunc('3*t+1'), 5, 2), 0);
  near(C.dfDeriv(C.dfFunc('e^(2*t)'), 1, 1), 2 * Math.exp(2), 1e-7);
  assert.deepEqual([...C.dfStationary(p, -0.5, 3)], [0, 1]);
});

test('accelerate then brake (201708 Q1: a, 2a, T gives a T²/3)', () => {
  near(C.abSolve(1, 2, 'T', 3).D, 3);
  near(C.abSolve(1, 2, 'D', 3).T, 3);
  near(C.abSolve(1, 2, 'v', 2).D, 3);
});

test('swinging body: 201708 Q9 and Q11', () => {
  const g = 9.82, q9 = C.swgSolve({ I: 19 / 27, M: 1, d: 5 / 6, ref: 'down', mode: 'h', val: 0.2 });
  near(q9.Fb, g * (1 + 45 * 0.2 / 19));
  const rod = C.swgBody('rodEnd', 1, 1);
  const q11 = C.swgSolve({ ...rod, M: 1, ref: 'up', mode: 'th', val: 0, th: 90 });
  near(q11.alpha, 1.5 * g); near(q11.w, Math.sqrt(3 * g)); near(q11.Fx, -1.5 * g); near(q11.Fy, g / 4);
  assert.ok(C.swgSolve({ ...rod, M: 1, ref: 'down', mode: 'th', val: 30, th: 60 }).unreached);
});

test('rod on off-centre pivot (e26_13 slides 25-26) and cables (L5, 201708 Q10)', () => {
  const r = C.rodSolve({ L: 2, m: 8, a: 0.5, b: 0, F: 100, gam: -90, beta: -Math.asin(1 / 3) * 180 / Math.PI });
  near(r.alpha, 2.16577); near(r.Py, 100 + 8 * 9.82 + 8 * r.alpha * 0.5 * Math.sqrt(8) / 3);
  near(C.tcbSolve(20, 22, 22).T1, 262.142);
  const t = C.tcbSolve(10, 30, 60);
  near(t.T1, 49.1); near(t.T2, 85.0426);
  assert.ok(C.tcbSolve(10, 0, 0).err);
  near(C.rodHoldSolve(1, 30, 1, 1).F, 2.83479);
});
