'use strict';
// Questions and inputs that once gave a wrong number without a warning.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const lib = require('./lib.js');

const P = lib.loadPrefill();
const CARDS = new Map(lib.loadCards(process.env.ROUTER_CARDS || null).map(c => [c.key, c]));
const plan = (key, q) => P.planPrefill(q, CARDS.get(key));
const values = p => Object.fromEntries([...p.fills.map(f => [f.id, f.numValue]), ...(p.textFills || []).map(t => [t.id, t.value])]);
const near = (a, b, what) => assert.ok(typeof b === 'string' ? a === b : Math.abs(a - b) <= 1e-4 * Math.max(Math.abs(b), 1e-9), `${what}: ${a} != ${b}`);
const quantities = q => P.extractQuantities(q).filter(x => !x.implicit).map(x => [x.dim, x.siVal]);

// Solver functions with a fake page
const els = {};
const ctx = vm.createContext({ document: { getElementById: id => els[id] || null } });
vm.runInContext(['core/01-constants-helpers.js', 'modules/01-kinematics.js', 'modules/12-solve-any.js', 'modules/13-gap-solvers.js']
  .map(f => fs.readFileSync(path.join(__dirname, '../../src/js', f), 'utf8')).join('\n;\n') + '\n;Object.assign(globalThis, { SOLVE_ANY, dfFunc, dfStationary, saSolve, flSolve });', ctx);

test('typed formulas: decimal comma, leading minus, stray comma', () => {
  for (const [expr, want] of [['0,5*2^2', 2], ['1,5', 1.5], ['sqrt(2,25)', 1.5], ['pow(2,3)', 8], ['max(1,5)', 5], ['pow(1.5,2)+0,5', 2.75],
    ['-2^2', -4], ['exp(-2^2)', Math.exp(-4)], ['-4.9*2^2', -19.6], ['2^-1', 0.5], ['2*-3', -6], ['-(3+1)^2', -16], ['5-3', 2]]) near(ctx.evalMath(expr), want, expr);
  for (const bad of ['3, 4', '1,2,3']) assert.throws(() => ctx.evalMath(bad), undefined, bad);
  near(ctx.dfFunc('0,5*t^2')(2), 2, 'f(2)');
});

test('kinetic energy of a car or a ball goes to the energy card', () => {
  const QR = lib.loadRouter();
  const route = QR.makeFieldRouter(lib.makeDocs([...CARDS.values()], QR.PROFILES));
  for (const q of ['En bil på 1.200 kg kører med 25 m/s. Hvad er den kinetiske energi?', 'A 1200 kg car moves at 25 m/s. What is its kinetic energy?',
    'En bold på 0,40 kg har farten 12 m/s. Find den kinetiske energi.']) assert.equal(route(q)[0].key, 'enOut', q);
});

test('thousands separators', () => {
  for (const [q, want] of [
    ['En vogn m1 = 2,0 kg og en vogn m2 = 1.000 g der står stille.', [['mass', 2], ['mass', 1]]],
    ['E = 2.000 V/m og B = 0,50 T. Hvad er hastigheden?', [['efield', 2000], ['bfield', 0.5]]],
    ['En masse på 1.200,5 kg accelererer med 0,80 m/s²', [['mass', 1200.5], ['accel', 0.8]]],
    ['Der er 1.000.000 J og en masse på 3 kg', [['energy', 1e6], ['mass', 3]]],
    ['A 1,200 kg car moves at 25 m/s.', [['mass', 1200], ['vel', 25]]],
    ['A force of 12,000 N acts for 0.250 s', [['force', 12000], ['time', 0.25]]],
    ['Jordens radius 6.371 km, masse 5,972e24 kg. Earth radius 6371 km, mass 5.972e24 kg.', [['pos', 6371000], ['mass', 5.972e24], ['pos', 6371000], ['mass', 5.972e24]]],
    ['The mass is 1.200 kg, that is 1200 g.', [['mass', 1.2], ['mass', 1.2]]],
    // decimals with three digits stay decimals
    ['The mass is 1.000 kg and v = 2.000 m/s', [['mass', 1], ['vel', 2]]],
    ['Massen er 1.000 kg og farten 2.50 m/s', [['mass', 1], ['vel', 2.5]]],
    ['Tallene 1,234 kg og 5,678 kg er målt', [['mass', 1.234], ['mass', 5.678]]],
    ['masse 5,972·10²⁴ kg og 1.661 \\times 10^{-27} kg', [['mass', 5.972e24], ['mass', 1.661e-27]]],
  ]) assert.deepEqual(quantities(q), want, q);
  assert.deepEqual(plan('enOut', 'En bil på 1.200 kg kører med 25 m/s. Hvad er den kinetiske energi?').decimals, ['1.200']);
  assert.deepEqual(plan('enOut', 'A 1.200 kg cart moves at 25 m/s. What is its kinetic energy?').decimals, []);
});

test('numbers the plan leaves out are named', () => {
  const unused = (key, q) => plan(key, q).unused;
  assert.deepEqual(unused('ohmOut', 'A 9 V battery feeds a 6 ohm lamp and later a 3 ohm lamp. What is the current?'), ['3 ohm']);
  assert.deepEqual(unused('impOut', 'A force of 50 N acts for 0.2 s. What is the impulse?'), ['50 N']);
  assert.deepEqual(unused('rsOut', "A flywheel's angular speed goes from 10 rad/s to twice that value in 5 s. Find the angular acceleration."), ['“twice”']);
  assert.deepEqual(unused('flxOut', 'En spole med 200 vindinger har fluxændring 0,020 Wb på 0,50 s. Hvad er den inducerede EMK?'), ['0.020']);
  // used in another unit, listed as a constant, or stated as g
  assert.deepEqual(unused('suvOut', 'A car at 72 km/h brakes to rest in 5.0 s. Take g = 9.81 m/s^2. How far does it go?'), []);
  assert.deepEqual(unused('conOut', 'A 0.50 kg mass on a string 80 cm long circles at 3.0 revolutions per second. Tension?'), []);
  assert.deepEqual(unused('vsOut', 'A proton (m = 1.67e-27 kg, e = 1.602e-19 C) is accelerated through 200 V. What is its speed?'), []);
});

// [card, question, expected fields]; null = the field must stay empty
const CASES = [
  ['ohmOut', 'Resistors of 6.0 ohm and 3.0 ohm are in parallel across a 12 V battery. What is the total current?', { ohmV: 12, ohmR: 2 }],
  ['ohmOut', 'A 2.2 kohm resistor and a 4.7 kohm resistor are in series with a 9.0 V supply. What is the current?', { ohmV: 9, ohmR: 6900 }],
  ['ohmOut', 'A 9.0 V battery with internal resistance 0.5 ohm drives a 4.0 ohm load. What is the current?', { ohmR: 4.5 }],
  ['resNetOut', 'To modstande på 6,0 Ω og 3,0 Ω sættes parallelt. Hvad er ækvivalent modstand?', { resList: '6, 3' }],
  ['stkOut', 'Block A of mass 3.0 kg sits on top of block B of mass 6.0 kg on a frictionless floor. A 12 N horizontal force pulls B. Static friction between blocks is 0.40. Find the acceleration.',
    { stkMt: 3, stkMb: 6, stkMus: 0.4, stkMuk: 0.4, stkMuf: 0, stkF: 12 }],
  ['stkOut', 'Block B of mass 6.0 kg rests on a frictionless floor. Block A of mass 1.0 kg sits on B. A horizontal 4.0 N force acts on A. Friction coefficient between A and B is 0.10.',
    { stkMt: 1, stkMb: 6, stkMus: 0.1, stkMuf: 0 }],
  ['projOut', 'En bold kastes vandret fra 20 m højde med fart 8,0 m/s. Hvor langt fra kastepunktet lander den?', { projAng: 0, projY0: 20, projV0: 8 }],
  ['projOut', 'A ball is thrown horizontally from 20 m height at 8.0 m/s. How far does it land?', { projAng: 0, projY0: 20, projV0: 8 }],
  ['projOut', 'A stone is thrown vertically into the air at 12 m/s. How high does it get?', { projAng: 90, projV0: 12 }],
  ['suvOut', 'En bil kører med 72 km/t og bremser jævnt over en strækning på 40 m, til den står stille. Hvad er accelerationen?', { suvV0: 72, suvV: 0, suvX: 40, suvX0: 0 }],
  ['suvOut', 'A train starts from rest and covers 400 m with a constant acceleration of 0.80 m/s^2. What is its final speed?', { suvV0: 0, suvX: 400, suvX0: 0, suvA: 0.8 }],
  ['suvOut', 'Et legeme slippes fra hvile fra en højde på 20,0 m. Hvor lang tid går der, før det rammer jorden? Brug g = 9,82 m/s².', { suvV0: 0, suvX: 20, suvA: 9.82 }],
  ['suvOut', 'A ball is thrown straight up at 15 m/s. How high does it rise? Take g = 9.82 m/s^2.', { suvV0: 15, suvV: 0, suvA: -9.82 }],
  ['suvOut', 'A motorbike moves at 90 km/h. How long does it take to cover 2.5 km?', { suvV0: 90, suvX: 2.5, suvA: 0 }],
  ['suvOut', 'A car of mass 1200 kg takes a flat bend of radius 50 m at 54 km/h. What friction force is needed?', { suvX: null }],
  ['enOut', 'A block slides from rest down a frictionless 30 degree incline of length 4.0 m. Find its speed at the bottom.', { enY1: 2, enY2: 0, enV1: 0 }],
  ['enOut', 'A pendulum 0.60 m long is released from 5 degrees from vertical. What is its speed at the bottom?', { enY1: 0.6 * (1 - Math.cos(5 * Math.PI / 180)) }],
  ['enOut', 'A spring k = 150 N/m holds a 0.60 kg mass released from rest at amplitude 4 cm. What is the maximum speed?', { enX1: 0.04, enY1: 0, enK: 150 }],
  ['enOut', 'A cyclist rides 3.5 km in 12 minutes at constant speed. What is the speed?', { enY1: null }],
  ['enOut', 'En bil på 800 kg kører med 20,0 m/s. Hvad er den kinetiske energi?', { enV1: 20, enY1: 0, enY2: 0, enW: 0 }],
  ['wpOut', 'A 60 kg climber gains 300 m of vertical height in 40 minutes. What is the average power? Use g = 10 m/s^2.', { wpF: 600, wpAng: 0, wpS: 300, wpT: 2400 }],
  ['wpOut', 'En kraft på 40 N virker på en kasse over 6,0 m i kraftens retning. Hvor meget arbejde udføres?', { wpF: 40, wpS: 6, wpAng: 0 }],
  ['colOut', 'A 0.20 kg ball at rest is struck elastically by a 0.30 kg ball moving at 5.0 m/s. What is the velocity of the 0.30 kg ball after?', { colM1: 0.3, colM2: 0.2, colV1: 5, colV2: 0, colE: 1 }],
  ['colOut', 'A 2.0 kg puck at 3.0 m/s and an identical puck at rest. Mass 2.0 kg and 2.0 kg, 3.0 m/s and 0 m/s, perfectly inelastic. Final speed?', { colV1: 3, colV2: 0, colM1: 2, colM2: 2, colE: 0 }],
  ['eqOut', 'A 3.0 m uniform beam of mass 20 kg rests on two supports at its ends. A 50 N load sits 1.0 m from the left end. What is the force from the left support?', { eqL: 3, eqXa: 0, eqXb: 3, eqLoads: '50, 1' }],
  ['oiOut', 'Satellit i cirkulær bane 400 km over Jorden. Jordens radius er 6371 km og masse 5,972·10²⁴ kg. Hvad er omløbshastigheden?', { oiR: 6771 }],
  ['incOut', 'A 15 kg crate slides across a floor with a kinetic friction coefficient of 0.25. What force keeps it moving at constant speed?', { incAng: 0, incMuk: 0.25 }],
  ['conOut', 'A 0.50 kg mass on a string 80 cm long moves in a horizontal circle at 3.0 revolutions per second. What is the tension?', { conAng: null, conT: 0.5 * (6 * Math.PI) ** 2 * 0.8 }],
  ['mixOut', 'A 250 g aluminium block at 90 °C is dropped into 500 g of water at 20 °C. Find the final temperature (c_Al = 900 J/(kg K), c_w = 4186 J/(kg K)).', { mixC1: 900, mixC2: 4186 }],
  ['mixOut', 'A 250 g sample of water at 70 °C is mixed with 150 g of water at 10 °C. What is the final temperature?', { mixC1: 4186, mixC2: 4186 }],
  ['engOut', 'A heat engine has efficiency 25 percent and produces 150 J of work. How much heat does it absorb?', { engW: 150, engKp: 25 }],
  ['entOut', 'Heat of 500 J flows reversibly into a reservoir at 127 °C. What is the entropy change of the reservoir?', { entA: 500 }],
  ['ocOut', 'Et Otto-kredsløb har kompressionsforhold 10,0. Hvad er virkningsgraden? (γ = 1,4)', { ocR: 10, ocGamma: 1.4 }],
  ['farOut', 'A 20 cm conductor moves at 4.0 m/s perpendicular to a 0.25 T field. What is the induced emf?', { farB: 0.25, farL: 0.2, farV: 4 }],
  ['rollOut', 'En massiv kugle ruller ned ad et skråplan, der er 2,0 m højt. Kuglen har I = 2/5 m r².', { rollH: 2, rollR: null }],
];
for (const [key, q, want] of CASES) {
  test(`${key}: ${q.slice(0, 70)}`, () => {
    const got = values(plan(key, q));
    for (const [id, v] of Object.entries(want)) {
      if (v === null) assert.ok(!(id in got), `${id} must stay empty, is ${got[id]}`);
      else { assert.ok(id in got, `${id} not filled: ${JSON.stringify(got)}`); near(got[id], v, id); }
    }
  });
}

test('modes: Atwood machine, rod about its end, water is not ice, one moving object', () => {
  const sel = p => Object.fromEntries(p.selects.map(s => [s.id, s.value]));
  assert.equal(sel(plan('pulOut', 'To masser m1 = 3,0 kg og m2 = 5,0 kg hænger over en let, friktionsfri trisse. Hvad er accelerationen?')).pulType, 'atwood');
  assert.notEqual(sel(plan('pulOut', 'A 3.0 kg block on a frictionless table is tied by a string over a pulley to a hanging 5.0 kg mass. Find the tension.')).pulType, 'atwood');
  const rod = plan('moiOut', 'A uniform rod of mass 3.0 kg and length 2.0 m pivots about one end. What is its moment of inertia?');
  assert.equal(sel(rod).moiShape, 'rod_e');
  assert.equal(rod.resetParts, true); // the card's example parts would be added to the answer
  assert.equal(sel(plan('mixOut', 'What is the final temperature when 250 g of water at 70 °C is mixed with 150 g of water at 10 °C?')).mixMode, undefined);
  assert.equal(sel(plan('mixOut', '50 g is ved 0 °C lægges i 200 g vand ved 25 °C. Hvad er sluttemperaturen?')).mixMode, 'melt');
  const meet = plan('meetOut', 'A ball is thrown straight up with an initial speed of 15 m/s. How high does it rise?');
  assert.equal(meet.fills.length, 0);
  assert.ok(meet.message);
  assert.equal(plan('bfOut', 'En lang lige leder fører 5,0 A. Hvad er B-feltet i 2,0 cm afstand?').fills.length, 0);
});

test('heating card: ice at 0 °C melts, water at 0 °C does not', () => {
  const phase = q => { const p = plan('calOut', q); return [Object.fromEntries(p.selects.map(s => [s.id, s.value])).calPhase, values(p).calT2]; };
  assert.deepEqual(phase('How much heat is needed to turn 1.0 kg of ice at 0 °C into water at 20 °C?'), ['freeze', 20]);
  assert.deepEqual(phase('How much heat is needed to melt 2.0 kg of ice at 0 °C?'), ['freeze', 0]);
  assert.deepEqual(phase('How much heat is needed to heat 1.0 kg of water from 0 °C to 100 °C?'), ['auto', 100]);
  assert.deepEqual(phase('Hvor meget varme skal der til at opvarme 2 kg vand fra 0 °C til 50 °C?'), ['auto', 50]);
});

test('derivative card: touching zeros are found, poles and kinks are not', () => {
  const zeros = (expr, a, b) => Array.from(ctx.dfStationary(ctx.dfFunc(expr), a, b), x => Math.round(x * 1e4) / 1e4);
  assert.deepEqual(zeros('t^3', -1, 1), [0]);
  assert.deepEqual(zeros('(t-0.3)^3', -1, 1), [0.3]);
  assert.deepEqual(zeros('1/t^2', -1, 1.0003), []);
  assert.deepEqual(zeros('abs(t)', -1, 1.0003), []);
  assert.deepEqual(zeros('t^3 - 3*t', -2, 2), [-1, 1]);
});

test('solve-any: zero torque has two angles, an arc is at most 360°', () => {
  const by = f => ctx.SOLVE_ANY.find(f);
  const angled = by(f => f.vars.some(v => v[4] === 'a'));
  const [angle] = angled.vars.find(v => v[4] === 'a');
  const si = Object.fromEntries(angled.vars.map(v => [v[0], v[0] === angle ? NaN : v === angled.vars[0] ? 0 : 1]));
  assert.deepEqual(Array.from(ctx.saSolve(angled, si).sols), [0, 180]);
  const arc = by(f => f.id === 'bArc');
  assert.match(ctx.saSolve(arc, { B: NaN, I: 5, th: 400, R: 0.1 }).err, /360/);
  const wire = by(f => f.id === 'bWire');
  assert.doesNotMatch(ctx.saSolve(wire, { B: 0, I: 5, r: NaN }).err || '', /sin/);
});

test('first law: a v_rms that does not fit T1 is refused', () => {
  const base = { proc: 'isochoric', d: 3, cv: NaN, n: 1, T1: 300, p1: NaN, V1: NaN, M: 4.003e-3, vrms: 1367, Q: 100, W: NaN, dU: NaN, dT: NaN, T2: NaN, r: NaN, V2: NaN, p2: NaN };
  assert.ok(!ctx.flSolve(base).err, ctx.flSolve(base).err);
  assert.match(ctx.flSolve({ ...base, vrms: 1000 }).err, /Inconsistent/);
});

test('constant acceleration card: F = ma without a motion', () => {
  const run = v => {
    for (const id of ['suvX0', 'suvX', 'suvV0', 'suvV', 'suvA', 'suvT', 'suvF', 'suvM', 'suvOut']) els[id] = { value: v[id] ?? '', style: {}, classList: { contains: () => false }, innerHTML: '' };
    ctx.calcSuvat();
    return els.suvOut.innerHTML;
  };
  assert.match(run({ suvF: '15', suvM: '3' }), /5 m\/s²/);
  assert.match(run({ suvA: '0.8', suvM: '1200.5' }), /960\.4 N/);
  assert.match(run({ suvF: '15', suvA: '-3' }), /same sign/);
  assert.match(run({ suvM: '3' }), /at least 3/);
});
