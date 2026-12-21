'use strict';
// Numeric checks for the rotation module: rotational SUVAT, COM with holes, rod parallel axis, flywheel, spool, hinge.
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

// JS_DIR lets the same checks run against another copy of the sources
const JS = process.env.JS_DIR || path.join(ROOT, 'src', 'js');
const source = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(JS, d)).sort()
  .map(f => fs.readFileSync(path.join(JS, d, f), 'utf8'))).join('\n;\n');
const els = {};
const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', checked: false };
const tbody = { innerHTML: '' };
const sandbox = { console, document: { getElementById: el, querySelector: () => tbody } };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
sandbox.drawPlot = () => {};

function run(fn, outId, values = {}) {
  for (const id of Object.keys(els)) delete els[id];
  for (const [id, v] of Object.entries(values)) el(id).value = String(v);
  vm.runInContext(`${fn}()`, sandbox);
  const text = el(outId).innerHTML.replace(/<br>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return { text, err: /\berr\b/.test(el(outId).className) };
}
const ok = (r, ...parts) => { assert.ok(!r.err, r.text); parts.forEach(p => assert.ok(r.text.includes(p), `missing "${p}" in: ${r.text}`)); };
const bad = (r, ...parts) => { assert.ok(r.err, `expected an error: ${r.text}`); parts.forEach(p => assert.ok(r.text.includes(p), `missing "${p}" in: ${r.text}`)); };

const blank = { rsTh: '', rsW0: '', rsW: '', rsA: '', rsT: '', rsI: '', rsTau: '', rsR: '' };
const rs = v => run('calcRotSuvat', 'rsOut', { ...blank, ...v });
const REV = '6.2831853072';

test('rsOut: each root keeps its own time, negative time is never the answer', () => {
  ok(rs({ rsTh: 6, rsThu: REV, rsW: -1, rsA: -2 }), '12.32 → -1 rad/s', 't = 6.6603 s');
  ok(rs({ rsTh: 6, rsW: -1, rsA: -2 }), '5 → -1 rad/s', 't = 3 s');
  ok(rs({ rsTh: -6, rsW0: 5, rsA: -2, rsI: 2 }), '5 → -7 rad/s', 't = 6 s', 'P_f = 28 W');
  ok(rs({ rsW: 1, rsA: 2, rsTh: -6 }), '-5 → 1 rad/s', 't = 3 s');
  bad(rs({ rsW0: 10, rsW: 0, rsA: 2 }), 'negative time');
  bad(rs({ rsW0: 10, rsW: 0, rsT: -2 }), 'cannot be negative');
  ok(rs({ rsTh: 16, rsW0: 10, rsA: -2 }), '10 → 6 rad/s', 't = 2 s', 'ω = -6 rad/s, t = 8 s (also possible)');
});

test('rsOut: the triple (Δθ, ω, t) solves', () => {
  ok(rs({ rsTh: 50, rsThu: REV, rsW: 0, rsT: 5 }), '125.7 → 0 rad/s', 'α = -25.133');
  ok(rs({ rsTh: 40, rsW: 20, rsT: 4 }), '0 → 20 rad/s', 'α = 5 ');
  ok(rs({ rsTh: 40, rsThu: REV, rsW: 20, rsT: 4 }), '105.7 → 20 rad/s', 'α = -21.416');
});

test('rsOut: over-determined input is checked, not ignored', () => {
  const page4 = { rsW0: 0, rsW: 20, rsT: 4, rsI: 2 };
  bad(rs({ ...page4, rsTau: 30 }), 'α = τ/I = 15', 'α = 5', 'Clear τ');
  ok(rs({ ...page4, rsTau: 10 }), 'α = 5 ', '10 N·m');
  bad(rs({ ...page4, rsA: 7 }), 'α = 7', 'Clear');
  bad(rs({ ...page4, rsTh: 50 }), 'Δθ = 50 rad', 'Δθ = 40 rad', 'Clear');
  bad(rs({ rsW0: 0, rsW: 20, rsT: 4, rsA: 5, rsI: 2, rsTau: 30 }), 'τ/I = 15');
  bad(rs({ rsW0: 0, rsT: 4, rsA: 5, rsTau: 30 }), 'inertia I');
  ok(rs({ rsW0: 0, rsW: 10, rsT: 3, rsA: 3.33, rsTh: 15 }), 'α = 3.33 ', 't = 3 s');
});

test('rsOut: all 10 triples round-trip with random signs', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const sgn = () => (rnd() < 0.5 ? -1 : 1) * (0.5 + 10 * rnd());
  const keys = ['th', 'w0', 'w', 'a', 't'];
  const trios = keys.flatMap((x, i) => keys.slice(i + 1).flatMap((y, j) => keys.slice(i + j + 2).map(z => [x, y, z])));
  assert.equal(trios.length, 10);
  for (let n = 0; n < 250; n++) {
    const w0 = sgn(), a = sgn(), t = 0.2 + 8 * rnd();
    const truth = { w0, a, t, w: w0 + a * t, th: w0 * t + 0.5 * a * t * t };
    for (const trio of trios) {
      const given = Object.fromEntries(trio.map(k => [k, truth[k]]));
      const sols = vm.runInContext(`rotSolve3(${JSON.stringify(given)})`, sandbox);
      const msg = `${trio} ${JSON.stringify(truth)} -> ${JSON.stringify(sols)}`;
      assert.ok(sols.some(s => keys.every(k => Math.abs(s[k] - truth[k]) < 1e-6 * (1 + Math.abs(truth[k])))), msg);
      for (const s of sols) {
        assert.ok(Math.abs(s.w - s.w0 - s.a * s.t) < 1e-6 * (1 + Math.abs(s.w)), msg);
        assert.ok(Math.abs(s.th - s.w0 * s.t - 0.5 * s.a * s.t * s.t) < 1e-6 * (1 + Math.abs(s.th) + Math.abs(s.w0 * s.t)), msg);
      }
    }
    const five = { rsTh: truth.th, rsW0: truth.w0, rsW: truth.w, rsA: truth.a, rsT: truth.t };
    ok(rs(five));
    for (const drop of Object.keys(five)) ok(rs({ ...five, [drop]: '' }));
  }
});

test('comOut: holes are negative masses, unreadable lines are errors', () => {
  const com = comList => run('calcCom3D', 'comOut', { comList });
  ok(com('1, 0, 0\n-0.25, 0.5, 0'), '0.75 kg', '(-0.16667, 0, 0)', 'not given');
  ok(com('2, 0, 0, 0\n3, 4, 0, 0\n5, 2, 3, 0'), '10 kg', '(2.2, 1.5, 0)');
  bad(com('1, 0, 0\nabc, 1, 1'), 'Cannot read line 2');
  bad(com('1, 0, 0\n2, 1'), 'Cannot read line 2');
  bad(com('1, 0, 0\n-2, 1, 0'), 'Total mass');
});

test('moiOut: no Md² on top of the rod-end inertia', () => {
  run('clearMoi', 'moiOut');
  const add = (moiShape, moiD) => run('addMoiPart', 'moiOut', { moiShape, moiM: 3, moiR1: 2, moiR2: 0, moiD });
  bad(add('rod_e', 1), 'Thin Rod - Center');
  ok(add('rod_e', 0), '4 kg·m²', '3 kg');
  run('clearMoi', 'moiOut');
  ok(add('rod_c', 1), '4 kg·m²');
  ok(run('presetMoiHole', 'moiOut'), '17.2917 kg·m²');
});

test('fwOut: thin-hoop stress is labelled and the solid-disk centre stress is given', () => {
  const fw = v => run('calcFlywheel', 'fwOut', v);
  // rho R² w² = 7850 * 0.25 * (3000 pi/30)² = 193.69 MPa, times 3.3/8 = 79.90 MPa
  ok(fw({ fwShape: 'disk', fwRpmOp: 3000 }), '193.7 MPa', 'centre stress', '79.9 MPa', 'K ≈ 0.61', '31.847 kJ/kg');
  ok(fw({ fwShape: 'rim' }), '63.694 kJ/kg', '356.92 m/s');
});

test('spOut: toward or away follows the horizontal direction of the pull', () => {
  const sp = v => run('calcSpool', 'spOut', v);
  ok(sp({ spExit: 'top', spAng: 150 }), 'Rolls LEFT (toward pull, CCW)');
  ok(sp({ spExit: 'top', spAng: 100 }), 'Rolls RIGHT (away from pull, CW)');
  ok(sp({}), 'Rolls RIGHT (toward pull, CW)');
  ok(sp({ spAng: 75 }), 'Rolls LEFT (away from pull, CCW)');
  ok(sp({ spAng: 90 }), 'Rolls LEFT (CCW)');
});

test('eqOut hinge: a cable that cannot reach the wall is rejected', () => {
  const eq = v => run('calcStaticEq', 'eqOut', { eqMode: 'hinge', ...v });
  bad(eq({ eqHth: 120 }), 'never reaches');
  bad(eq({ eqHth: 60, eqHb: -45 }), 'never reaches');
  bad(eq({ eqHth: 90 }), 'never reaches');
  // T = (20*2 + 40*2.2)*9.82 / (4 sin 35°) = 547.90 N
  ok(eq({}), '547.86 N');
  ok(eq({ eqHth: 100, eqHb: 20 }), 'away from the wall');
});
