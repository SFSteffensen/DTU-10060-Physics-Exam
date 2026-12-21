'use strict';
// Math review, energy / gravitation / orbit cards: expected numbers derived independently of the solvers.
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
for (const [, id, body] of page.matchAll(/<select\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...body.matchAll(/<option\b[^>]*?value="([^"]*)"([^>]*)>/g)];
  defaults[id] = (opts.find(o => o[2].includes('selected')) || opts[0])?.[1] ?? '';
}

const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true });
const SRC = process.env.MATH_SRC || path.join(ROOT, 'src', 'js');
const js = ['core', 'modules', 'diagrams'].flatMap(d => fs.readdirSync(path.join(SRC, d)).sort()
  .map(f => fs.readFileSync(path.join(SRC, d, f), 'utf8'))).join('\n;\n');
function run(fn, outId, values = {}) {
  const els = {};
  const el = id => els[id] ??= { value: defaults[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '', checked: false, options: [{ text: 'MeV' }], selectedIndex: 0 };
  const sandbox = { console, document: { getElementById: el } };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  Object.assign(sandbox, {
    drawPlot: () => {}, drawVecArrow: () => {}, getCanvasColors: () => ({}),
    prepCanvas: () => ({ ctx: ctx2d, w: 540, h: 370, col: {} })
  });
  for (const [id, v] of Object.entries(values)) el(id).value = v;
  sandbox[fn]();
  const out = el(outId).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return { out, cls: el(outId).className };
}
function has(r, cls, ...parts) {
  assert.equal(r.cls, `out-box ${cls}`, r.out);
  parts.forEach(p => assert.ok(r.out.includes(p), `missing "${p}" in: ${r.out}`));
}
const lacks = (r, part) => assert.ok(!r.out.includes(part), `unexpected "${part}" in: ${r.out}`);

const bp = v => run('calcBallisticPend', 'bpOut', { bpM: '0.01', bpMB: '2', bpVb: '', bpVa: '', bpH: '', bpTh: '', bpL: '1', ...v });

test('ballistic pendulum: contradictory inputs', () => {
  has(bp({ bpVb: '300', bpH: '0.08' }), 'err', '11.34 cm', '8 cm', 'contradict');   // v = 1.4925, h = v²/2g
  has(bp({ bpH: '0.08', bpTh: '40' }), 'err', 'θ_max = 40°', 'contradict');
  has(bp({ bpVa: '2', bpH: '0.08' }), 'err', '20.37 cm', 'contradict');
  has(bp({ bpMB: '', bpVb: '1', bpVa: '2' }), 'err', 'must be larger');
  has(bp({ bpVb: '300' }), 'ok', '1.4925 m/s', '0.11343 m', '27.55°');
  has(bp({ bpVb: '300', bpH: '0.113', bpTh: '27.5' }), 'ok', '1.4925 m/s');          // rounded exam numbers
  has(bp({ bpH: '0.08' }), 'ok', '251.95 m/s', '23.07°');                            // L10 preset
});

test('ballistic pendulum: slack string and full circle', () => {
  // cosθ = −(v² − 2gL)/(3gL) = −0.3322; apex = h_slack + v_s² sin²θ / 2g = L(1 + 1.5c − 0.5c³) = 1.4802 m
  const r = bp({ bpVa: '5.425' });
  has(r, 'warn', 'θ = 109.4°', 'height 1.332 m', '1.4802 m', 'projectile');
  lacks(r, '119.9'); lacks(r, 'Max Swing Angle');
  has(bp({ bpVa: '7.5' }), 'warn', 'Over the Top', '2 m');
  has(bp({ bpVa: '5.425', bpTh: '80' }), 'err', 'slack');
  has(bp({ bpH: '1.5' }), 'err', 'slack');
});

const pw = (pwExpr, v = {}) => run('calcGenPotWork', 'pwOut', { pwExpr, ...v });
test('potential: second derivative and stability', () => {
  has(pw('100+x^2'), 'ok', 'd^2U/dx^2$ 2 N/m', 'x=0 (stable)');
  has(pw('5000+2*x^2'), 'ok', 'd^2U/dx^2$ 4 N/m');
  has(pw('1e-7*(x-1)^2'), 'ok', '2.000e-7 N/m', 'x=1 (stable)');
  has(pw('cos(x)', { pwXq: '2' }), 'ok', '0.4161 N/m', 'x=0 (unstable)');
  has(pw('4*1.7e-21*((3.4e-10/x)^12-(3.4e-10/x)^6)', { pwX1: '3e-10', pwX2: '8e-10', pwXq: '3.816e-10' }), 'ok', 'x=3.816e-10 (stable)', '0.8421 N/m');
  has(pw('x^4 - 4*x^2'), 'ok', 'x=-1.414 (stable), x=0 (unstable), x=1.414 (stable)', '4 N/m');   // page default
  has(pw('(x-1)^3'), 'ok', 'x=1 (neither stable nor unstable');
  has(pw('abs(x-1)'), 'ok', 'x=1 (stable');   // corner: U' jumps, no zero
});
test('potential and work: poles', () => {
  const u = pw('1/x^2');
  has(u, 'warn', 'None in', 'unbounded near x = 0');
  const w = pw('1/(x-0.7001)', { pwMode: 'F', pwX1: '0', pwX2: '2' });
  has(w, 'err', 'x = 0.7001', 'diverge'); lacks(w, '-32.6');
  has(pw('10*x - 2*x^2', { pwMode: 'F', pwX1: '0', pwX2: '3' }), 'ok', '27 J');
});

test('energy: heat only for W < 0, drag inputs', () => {
  const dec = { enM: '70', enVu: '0.2777777778', enV1: '45', enY1: '0', enV2: '30', enY2: '5', enW: '' };
  const r = run('calcEnergy', 'enOut', dec);
  has(r, 'ok', 'Work Put INTO', '398.81 J'); lacks(r, 'Thermal');
  has(run('calcEnergy', 'enOut', { ...dec, enV2: '', enW: '-100' }), 'ok', 'Thermal Energy', '100 J');
  has(run('calcEnergy', 'enOut', { enFd: '5' }), 'err', 'BOTH');
  has(run('calcEnergy', 'enOut', { enDist: '5' }), 'err', 'BOTH');
  const all = { enM: '1', enV1: '0', enY1: '10', enV2: '10', enY2: '0', enFd: '5', enDist: '10' };
  has(run('calcEnergy', 'enOut', all), 'err', '-48.2 J', '-50 J');        // E2 − E1 = 50 − 98.2
  has(run('calcEnergy', 'enOut', { ...all, enFd: '4.82' }), 'ok', '48.2 J');
});

test('impulse vectors with decimal commas', () => {
  const imp = v => run('calcImpulse2D', 'impOut', { impM: '1', impDt: '1', impV1: v, impV2: '0 0' });
  has(imp('2,5 0'), 'ok', '(-2.5, 0)');
  has(imp('2,5; 1,5'), 'ok', '(-2.5, -1.5)');
  has(imp('-40, 3'), 'ok', '(40, -3)');
  for (const bad of ['2,5', '1,2,3', '1 2 3', '2,5, 0, 1']) has(imp(bad), 'err', 'two numbers');
});

test('decay: relativistic speeds are flagged', () => {
  const sr = v => run('calcSpringRelease', 'srOut', { srMu: 'u', srMode: 'E', srEu: 'MeV', ...v });
  // Electron + 1 u, Q = 10 MeV: K_e = Q(Q + 2 m_B c²) / (2(Q + m_A c² + m_B c²)) = 9.9415 MeV
  has(sr({ srMA: '0.00054857991', srMB: '1', srE: '10' }), 'err', 'v ≥ c', '9.9415 MeV');
  // D-T: non-relativistic 20/80 stays; neutron is 0.17 c
  has(sr({ srMA: '4', srMB: '1', srE: '17.6' }), 'warn', '0.2 (20.00%) / 0.8 (80.00%)', 'approximate', 'Relativistic split');
  const a = sr({ srMA: '4', srMB: '222', srE: '5' });
  has(a, 'ok'); lacks(a, 'Relativistic');
});

test('gravity: altitude, R_body without R, buried radius', () => {
  has(run('calcGrav', 'grOut', { grH: '-1000' }), 'err', 'Altitude');
  has(run('calcGrav', 'grOut'), 'ok', '7672');
  has(run('calcGravEnergy', 'geOut', { geR: '', geR1: '1', geR1u: 'R', geR2: '7000', geR2u: '1e3', geV2: '' }), 'err', 'body radius R');
  // From r1 = 2R at rest, v2 = 9 km/s: 1/r2 = 1/r1 + v²/2GM → r2 = 0.8716 R
  has(run('calcGravEnergy', 'geOut', { geR1: '2', geV1: '0', geR2: '', geV2: '9' }), 'warn', 'Below the surface', '0.8716 R_body');
  has(run('calcGravEnergy', 'geOut'), 'ok', 'Final Radius');
});

test('orbit diagram: true eccentricity and impossible choices', () => {
  const orb = v => run('drawDgOrbit', 'dgOrbOut', v);
  has(orb({ dgOrbE: '0.9' }), 'ok', ' 19 ', 'Drawn with e = 0.75');
  has(orb({ dgOrbE: '0' }), 'ok', ' 1 ', 'Centre C');
  has(orb({ dgOrbE: '1.2' }), 'err', 'e &lt; 1');
  has(orb({ dgOrbOrient: 'vert' }), 'err', 'Top or Bottom');
  has(orb({ dgOrbFast: 'top' }), 'err', 'Left or Right');
  has(orb({}), 'ok', 'Focus D', '3.444');
});

test('Lennard-Jones: negative well depth', () => {
  has(run('calcLJ', 'ljOut', { ljU0: '-1.7e-21' }), 'err', 'positive');
  has(run('calcLJ', 'ljOut'), 'ok');
});
