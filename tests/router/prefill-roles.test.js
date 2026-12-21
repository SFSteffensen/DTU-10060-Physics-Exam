'use strict';
// Prefill role / state regressions: node --test tests/router/prefill-roles.test.js
// Each case is a question whose prefill used to produce a wrong or unsolvable card.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./lib.js');

const QRP = L.loadPrefill();
const BY_KEY = new Map(L.loadCards(process.env.ROUTER_CARDS || null).map(c => [c.key, c]));

const plan = (key, q) => QRP.planPrefill(q, BY_KEY.get(key));
const fills = p => Object.fromEntries(p.fills.map(f => [f.id, f.numValue]));
const sels = p => Object.fromEntries(p.selects.map(s => [s.id, s.value]));

test.describe('prefill roles', () => {
  test('engOut: unlabelled reservoir temperatures go hot = larger, cold = smaller', () => {
    const f = fills(plan('engOut', 'A Carnot engine works between reservoirs at 600 K and 300 K. What is its efficiency?'));
    assert.equal(f.engTh, 600);
    assert.equal(f.engTc, 300);
  });

  test('engOut: "hot reservoir at 400 °C and rejects…" keeps the cue before the number', () => {
    const f = fills(plan('engOut', 'A heat engine takes in 500 J from a hot reservoir at 400 °C and rejects heat to a cold reservoir at 20 °C.'));
    assert.equal(f.engTh, 400);
    assert.equal(f.engTc, 20);
  });

  test('cgOut: "heat it to 40 °C" fills T2 in T1\'s unit and a rigid tank holds V1 = V2', () => {
    const p = plan('cgOut', 'A sealed, rigid steel tank holds gas at 20 °C at a pressure of 2.0 bar. You heat it to 40 °C. What is the pressure inside?');
    const f = fills(p);
    assert.equal(f.cgT1, 20);
    assert.equal(f.cgT2, 40);
    assert.equal(f.cgV1, f.cgV2);
    assert.deepEqual(p.clearIds, ['cgP2']);
  });

  test('projOut: "a 20 m high cliff" is the launch height and "thrown horizontally" is 0°', () => {
    const f = fills(plan('projOut', 'A ball is thrown horizontally at 15 m/s from the top of a 20 m high cliff. How far from the base of the cliff does it land?'));
    assert.equal(f.projY0, 20);
    assert.equal(f.projAng, 0);
    assert.equal(f.projX0, undefined);
  });

  test('projOut: "from the top of a 10 m cliff" is a height', () => {
    const f = fills(plan('projOut', 'A ball is launched at 20 m/s at 30° from the top of a 10 m cliff. How far horizontally does it land?'));
    assert.equal(f.projY0, 10);
  });

  test('ipOut: "30 m away horizontally and 5 m high" are x and y, not swapped', () => {
    const f = fills(plan('ipOut', 'A ball launched at 45° must pass through a point 30 m away horizontally and 5 m high. What launch speed is needed?'));
    assert.equal(f.ipX, 30);
    assert.equal(f.ipY, 5);
  });

  test('expOut: "heated from 20 °C to 120 °C" is ΔT = 100 and α inside brackets is read', () => {
    const f = fills(plan('expOut', 'An aluminium tank of volume 0.80 m³ (linear expansion coefficient 2.3e-5 /K) is heated from 20 °C to 120 °C. By how much does its volume increase?'));
    assert.equal(f.expDT, 100);
    assert.ok(Math.abs(f.expA - 2.3e-5) < 1e-12);
  });

  test('"from 3.0 to 1.2 kg·m²" carries the unit back to the first number', () => {
    const f = fills(plan('angConsOut', 'A skater spinning at 6.0 rad/s pulls her arms in, reducing her moment of inertia from 3.0 to 1.2 kg·m². What is her final angular speed?'));
    assert.equal(f.angI1, 3);
    assert.equal(f.angI2, 1.2);
  });

  test('ktOut: a named gas fills its molar mass', () => {
    const p = plan('ktOut', 'What is the rms speed of oxygen molecules (O2) at 300 K?');
    assert.equal(fills(p).ktM, 32);
    assert.equal(sels(p).ktD, '5');
  });

  test('rollOut: "hollow spherical shell" picks c = 2/3', () => {
    assert.equal(sels(plan('rollOut', 'A hollow spherical shell rolls without slipping down a hill, dropping 5.0 m in height. What is its speed at the bottom?')).rollC, '0.6666667');
  });

  test('mbOut: "two strands" fills n and the asked-for mass is cleared (blank = solve)', () => {
    const p = plan('mbOut', 'Two strands of wire, each 0.10 m long, sit perpendicular in a 0.25 T field carrying 6.0 A. What is the largest mass that this force can balance?');
    assert.equal(fills(p).mbN, 2);
    assert.ok(p.clearIds.includes('mbM'));
  });

  test('ask-target clearing never touches cards that always compute their outputs', () => {
    const p = plan('spOut', 'A yo-yo has outer radius 0.20 m and axle radius 0.05 m. What is the critical angle in degrees?');
    assert.ok(!p.clearIds.includes('spAng'));
  });

  test('a "how fast … after" question never clears the other body\'s initial speed', () => {
    const p = plan('colOut', 'A 1000 kg car moving at 10 m/s rear-ends a stopped 1000 kg car. The two lock together. How fast are they moving just after the crash?');
    assert.ok(!p.clearIds.includes('colV2'));
  });

  test('enOut: no spring -> k is not blanked; "how high" blanks y2 and measures from y1 = 0', () => {
    const p = plan('enOut', 'A 4.0 kg cart rolls up a frictionless hill at 36 km/h at the bottom. How high does it rise before it stops?');
    const f = fills(p);
    assert.ok(!p.clearIds.includes('enK'));
    assert.ok(p.clearIds.includes('enY2'));
    assert.equal(f.enY1, 0);
    assert.equal(f.enV2, 0);
  });
});

test.describe('prefill elevator & gravity', () => {
  const Q = 'An elevator cab of mass 400 kg holds one person of mass 100 kg. It is moving upward but slowing down at 2 m/s^2. Take g = 10 m/s^2. What is the tension in the cable?';

  test('"moving upward but slowing down" is up + slowing (the "down" in "slowing down" is not a direction)', () => {
    const s = sels(plan('pulOut', Q));
    assert.equal(s.pulType, 'elevator');
    assert.equal(s.pulElevDir, 'up');
    assert.equal(s.pulElevSense, 'slow');
  });

  test('"moving downward … slows down" stays downward', () => {
    assert.equal(sels(plan('pulOut', 'An elevator of mass 1000 kg moving downward slows down at 2 m/s². Find the cable tension.')).pulElevDir, 'down');
  });

  test('a stated g is carried on the plan; no g -> null', () => {
    assert.equal(plan('pulOut', Q).gravity, 10);
    assert.equal(plan('pulOut', 'An elevator of mass 1000 kg accelerates upward at 2 m/s². Find the tension.').gravity, null);
    assert.equal(plan('suvOut', 'A car accelerates at 2 m/s² for 5 s from rest.').gravity, null);
  });
});

test.describe('prefill follow-up detection', () => {
  const fu = q => plan('colOut', q).followUp;
  test('follow-up questions keep the card state; ordinary "same" does not', () => {
    assert.equal(fu('The same gas at the same temperature is squeezed so the pressure doubles.'), true);
    assert.equal(fu('Same throw: a ball is launched at 20 m/s at 30°.'), true);
    assert.equal(fu('Two balls of the same mass collide head-on at 3 m/s.'), false);
    assert.equal(fu('A 2 kg ball moving at 3 m/s hits a wall.'), false);
  });
});

test.describe('prefill label parsing', () => {
  test('KaTeX zero-width spaces in labels do not hide a field\'s dimension or roles', () => {
    const f = QRP.classifyField({ id: 'x', type: 'number', label: 'T2​ (same unit as T1​)', units: ['(same unit as T1​)'], unitOptions: [], defaultVal: '22' });
    assert.equal(f.dim, 'temp');
    assert.ok(f.roles.has('index2'));
    const h = QRP.classifyField({ id: 'y', type: 'number', label: 'Thot​ °C or K', units: ['°C or K'], unitOptions: [], defaultVal: '500' });
    assert.ok(h.roles.has('hot'));
  });
});

test.describe('prefill natural scales (dimScaleOut)', () => {
  const Q = 'To determine the structure of a model that includes speed, v, and gravitational acceleration, g, among the independent variables, one aims to identify the natural time and length scales. Which of the following expressions are natural scales for time or length?';
  test('named variables become solver aliases in question order; the asked scale picks the target', () => {
    const p = plan('dimScaleOut', Q);
    assert.equal(p.textFills.find(t => t.id === 'dimBases').value, 'v, g');
    assert.equal(sels(p).dimTarget, '0,0,1,0');
  });
  test('m, g and a linear drag coefficient -> m, g, k_lin', () => {
    const p = plan('dimScaleOut', 'A falling ball has mass m, gravitational acceleration g and a linear drag coefficient k_lin. Find the natural time scale.');
    assert.equal(p.textFills[0].value, 'm, g, k_lin');
  });
  test('bare "g = 9.82" counts; units like "2 m" do not become variables', () => {
    assert.equal(plan('dimScaleOut', 'Using only a speed of 20 m/s and g = 9.82 m/s², find the natural length scale.').textFills[0].value, 'v, g');
    assert.equal(sels(plan('dimScaleOut', 'Using only a speed of 20 m/s and g = 9.82 m/s², find the natural length scale.')).dimTarget, '0,1,0,0');
    assert.equal(plan('dimScaleOut', 'A 2 m, 3 kg pendulum swings. What is the period?').filledCount, 0);
  });
});

test.describe('prefill physical pendulum (ppOut)', () => {
  // Dec 2024 Q4 as copied from the exam UI: KaTeX fraction residue and bare-letter options
  const RULER = "A ruler with a length of 1.00 m oscillates with an amplitude of 45.0°. The ruler is fixed to a horizontal axis of rotation at one end. Use the gravitational acceleration g=9.82 m/s \n2\n . The oscillations of the ruler can be described by\n\ndt\ndθ\n​\n =ω, \ndt\ndω\n​\n =− \n2l\n3g\n​\n sinθ\n\nWhat is the oscillation period of the ruler?\n\nA\nT=1.22 s\n\nB\nT=4.37 s\n\nC\nT=2.00 s\n\nD\nT=1.64 s\n\nE\nT=2.80 s\n\nF\nT=3.40 s\n\nG\nT=1.40 s\n\nH\nT=3.35 s\n\nI\nT=1.70 s\n";
  test('ruler pivoted at one end: I = mL²/3, d = L/2, θ0 = 45°, T0 left blank; no "3g" grams, no option values', () => {
    const p = plan('ppOut', RULER);
    const f = fills(p);
    assert.ok(Math.abs(f.ppI - 1 / 3) < 1e-9);
    assert.equal(f.ppM, 1);
    assert.equal(f.ppD, 0.5);
    assert.equal(f.ppAng, 45);
    assert.equal(f.ppT, undefined);
    assert.ok(p.clearIds.includes('ppT'));
    assert.equal(p.gravity, 9.82);
  });
  test('KaTeX "2l\\n3g\\n\\u200b" fraction is not 3 grams; unit fractions survive', () => {
    assert.ok(!QRP.extractQuantities(RULER).some(q => q.dim === 'mass'));
    assert.ok(!QRP.extractQuantities(RULER).some(q => q.dim === 'time'));
    assert.ok(QRP.extractQuantities('A cart moves at 3.0\ns\nm\n\u200b on a track.').length >= 1);
  });
  test('simple pendulum with a bob: I = mL², d = L; no angle clears θ0', () => {
    const p = plan('ppOut', 'A simple pendulum has a 250 g bob on a 0.80 m string. What is its period of small oscillations?');
    const f = fills(p);
    assert.ok(Math.abs(f.ppI - 0.25 * 0.64) < 1e-9);
    assert.equal(f.ppD, 0.8);
    assert.ok(p.clearIds.includes('ppAng'));
  });
  test('period given (solve for something else) falls back to the generic planner', () => {
    const p = plan('ppOut', 'A rod pivoted at one end swings with a small-angle period of 1.50 s. How long is it?');
    assert.ok(!p.summary.startsWith('rod pivoted'));
  });
});

test.describe('prefill heating curve (hcOut)', () => {
  test('figure description "A (0 min, 0 K)" fills the corner points, start phase and time unit', () => {
    const dev = require('./data/dev.json');
    const p = plan('hcOut', dev.exams.find(x => x.id === '202412:Q11').text);
    assert.equal(p.textFills[0].value, 'A 0 0; B 2 2; C 5 2; D 7 4; E 10 4; F 12 6');
    assert.deepEqual(sels(p), { hcStart: 'solid', hcTu: '60' });
  });
  test('figure-only question keeps the card points and still reads "gas form at t = 0 s"', () => {
    const p = plan('hcOut', 'Heat is removed at a constant rate from a substance in gas form at t = 0 s. The temperature is shown in the figure. When is it pure solid? A) AB B) BC C) CD D) DE E) EF');
    assert.equal(p.textFills.length, 0);
    assert.deepEqual(sels(p), { hcStart: 'gas', hcTu: '1' });
  });
});
