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

// Prefills that produced believable wrong answers: exam text plus a reworded question with other numbers.
const DEV = require('./data/dev.json');
const exam = id => Object.values(DEV).filter(Array.isArray).flat().find(x => x.id === id).text;
const texts = p => Object.fromEntries(p.textFills.map(t => [t.id, t.value]));
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test.describe('errOut: the stated formula is used, never blanked into a syntax error', () => {
  test('R = rho l/A written with \\frac, names taken from the formula (202512 Q4)', () => {
    const t = texts(plan('errOut', exam('202512:Q4')));
    assert.equal(t.errVars, 'rho = ?, 1%\nl = ?, 2%\nA = ?, 2%');
    assert.equal(t.errExpr.replace(/[\s()]/g, ''), 'rho*l/A');
  });
  test('reworded: area, resistivity, length in another order', () => {
    const t = texts(plan('errOut', 'Using $R = \\rho \\frac{l}{A}$: the relative uncertainties of area, resistivity and length are 4%, 3% and 1%. Find the relative uncertainty of R.'));
    assert.equal(t.errVars, 'A = ?, 4%\nrho = ?, 3%\nl = ?, 1%');
  });
  test('F = ma from mass, acceleration and the asked force (2025 training Q1)', () => {
    assert.equal(texts(plan('errOut', exam('2025_train_en:Q1'))).errExpr, 'm * a');
    assert.equal(texts(plan('errOut', 'A truck has m = 3000 ± 200 kg and a = 2.0 ± 0.1 m/s^2. Determine the driving force.')).errExpr, 'm * a');
  });
  test('a unitless uncertainty followed by a word keeps its uncertainty', () => {
    assert.equal(texts(plan('errOut', 'We have x = 1.5 ± 0.2 and y = 3.0 ± 0.4 in this run.')).errVars, 'x = 1.5, 0.2\ny = 3, 0.4');
  });
  test('no formula: a message instead of an empty formula being solved', () => {
    const p = plan('errOut', 'We measured m = 2.0 ± 0.1 kg and x = 3.0 ± 0.2 m. What is the uncertainty?');
    assert.ok(p.message);
  });
});

test.describe('"N things, each …" adds up', () => {
  test('2 engines of 200 kN (202512 Q7)', () => assert.equal(fills(plan('suvOut', exam('202512:Q7'))).suvF, 400));
  test('reworded EN and DA', () => {
    assert.equal(fills(plan('suvOut', 'A 90 t jet has four engines that each deliver 120 kN. What is its speed after 20 s from rest?')).suvF, 480);
    assert.equal(fills(plan('suvOut', 'Et fly på 80 tons har tre motorer, der hver yder en kraft på 150 kN. Hvad er farten efter 10 s fra hvile?')).suvF, 450);
  });
});

test.describe('enOut: the height belongs to the higher end', () => {
  test('rolling up a hill puts the height difference in y2 (202512 Q8)', () => {
    const f = fills(plan('enOut', exam('202512:Q8')));
    assert.equal(f.enY2, 5);
    assert.equal(f.enY1, 0);
  });
  test('reworded: up and down', () => {
    const up = fills(plan('enOut', 'A 60 kg skater rolls up a ramp. The speed drops from 9 m/s to 4 m/s and the height difference is 2.5 m. What work did friction do?'));
    assert.deepEqual([up.enY1, up.enY2], [0, 2.5]);
    const down = fills(plan('enOut', 'A 60 kg skater rolls down a ramp, starting at 1 m/s, with a height difference of 2.5 m, ending at 6 m/s. What work did friction do?'));
    assert.deepEqual([down.enY1, down.enY2], [2.5, 0]);
  });
  test('impact speed is v2 and the drop is y1 (2025 training Q6)', () => {
    const p = plan('enOut', exam('2025_train_en:Q6'));
    const f = fills(p);
    assert.deepEqual([f.enV1, f.enV2, f.enY1], [0, 28, 130]);
    assert.ok(p.clearIds.includes('enW'));
    const g = fills(plan('enOut', 'A 70 kg diver starts at rest and lands 12 metres below with a speed of 14 m/s at impact. How much energy was lost to air resistance?'));
    assert.deepEqual([g.enV2, g.enY1], [14, 12]);
  });
});

test.describe('farOut: B0 (c + ωt) is a linear field, not an AC generator', () => {
  test('202512 Q23', () => {
    const p = plan('farOut', exam('202512:Q23'));
    assert.equal(sels(p).farMode, 'lin');
    assert.deepEqual(fills(p), { farB: 0.21, farL: 0.1, farR: 0.035, farV: 6 });
  });
  test('reworded', () => {
    const p = plan('farOut', 'A square loop of side 25 cm and resistance 2.0 Ω lies in a field B(t) = (0.50 T)(1 + ω t) with ω = 4.0 s^-1. Find the current.');
    assert.equal(sels(p).farMode, 'lin');
    assert.deepEqual(fills(p), { farB: 0.5, farL: 0.25, farR: 2, farV: 4 });
  });
});

test.describe('engOut: work used, heat removed and K_P', () => {
  test('freezer: uses 60 W, cools at 192 W; "compared to Carnot" does not force reversibility (202412 Q13)', () => {
    const p = plan('engOut', exam('202412:Q13'));
    const f = fills(p);
    assert.deepEqual([f.engW, f.engQc], [60, 192]);
    assert.equal(p.checks.length, 0);
  });
  test('reworded fridge', () => {
    const f = fills(plan('engOut', 'A fridge at 4 °C in a 21 °C room consumes 80 W and cools with 200 W. How efficient is it relative to a Carnot fridge?'));
    assert.deepEqual([f.engW, f.engQc], [80, 200]);
  });
  test('a given K_P stays K_P even though K_R is asked (202412 Q17)', () => {
    assert.equal(sels(plan('engOut', exam('202412:Q17'))).engMetricType, 'kp');
    const p = plan('engOut', 'A heat pump with K_P = 5.1 is used as a freezer. What is its K_R?');
    assert.equal(sels(p).engMetricType, 'kp');
    assert.equal(fills(p).engKp, 5.1);
  });
});

test.describe('entOut: isothermal compression is negative Q', () => {
  test('no number: Q is left blank, not the example +1 (202412 Q18)', () => {
    assert.ok(plan('entOut', exam('202412:Q18')).clearIds.includes('entA'));
  });
  test('work done on the gas (2025 training Q14) and reworded', () => {
    assert.equal(fills(plan('entOut', exam('2025_train_en:Q14'))).entA, -560);
    assert.equal(fills(plan('entOut', 'A gas is compressed at a constant temperature of 50 °C and gives off 900 J of heat. What is the entropy change of the gas?')).entA, -900);
    assert.equal(fills(plan('entOut', 'A gas expands at a constant temperature of 50 °C while absorbing 900 J of heat. What is the entropy change of the gas?')).entA, 900);
  });
});

test.describe('meetOut: dropped body meets a thrown one', () => {
  const check = (q, v, h) => {
    const f = fills(plan('meetOut', q));
    assert.deepEqual([f.m1X0, f.m1V0, f.m2X0, f.m2V0], [0, v, h, 0]);
    assert.ok(f.m1A < 0 && f.m1A === f.m2A);
  };
  test('202506 Q4 and reworded', () => {
    check(exam('202506:Q4'), 50, 100);
    check('A stone is dropped from a 45 m tower while at the same instant a ball is thrown straight up from the ground at 18 m/s. When do they meet?', 18, 45);
  });
  test('two heights: nothing is guessed', () => {
    assert.equal(plan('meetOut', 'A stone is dropped from 45 m while a ball is thrown straight up from a 2 m ledge at 18 m/s. When do they meet?').filledCount, 0);
  });
});

test.describe('srOut: product masses come from the named particles', () => {
  test('D-T fusion (202506 Q12)', () => {
    const f = fills(plan('srOut', exam('202506:Q12')));
    assert.deepEqual([f.srMA, f.srMB], [4, 1]);
  });
  test('reworded alpha decay with a named parent and daughter', () => {
    const f = fills(plan('srOut', 'Polonium-210 decays into lead-206 and an alpha particle, releasing 5.4 MeV. How much kinetic energy does the alpha particle get?'));
    assert.deepEqual([f.srMA, f.srMB], [4, 206]);
  });
});

test.describe('calOut: bringing to the boil is not boiling away', () => {
  test('202506 Q14 and reworded', () => {
    assert.equal(sels(plan('calOut', exam('202506:Q14'))).calPhase, 'auto');
    const p = plan('calOut', 'A 2000 W kettle holds 1.2 kg of water at 10 °C. How long until it boils?');
    assert.equal(sels(p).calPhase, 'auto');
    assert.equal(fills(p).calT2, 100);
  });
  test('boil away / evaporate adds the vaporisation heat', () => {
    assert.equal(sels(plan('calOut', 'How long does a 2000 W plate take to boil away 0.3 kg of water at 100 °C?')).calPhase, 'boil');
    assert.equal(sels(plan('calOut', 'A 500 W heater must evaporate 0.2 kg of water starting at 20 °C. How long?')).calPhase, 'boil');
  });
});

test.describe('lists of numbers', () => {
  test('statOut: series and the new value (202506 Q2) and reworded', () => {
    assert.deepEqual(texts(plan('statOut', exam('202506:Q2'))), { statData: '20.1, 20.2, 20.5, 19.8', statNew: '20.6' });
    assert.equal(texts(plan('statOut', 'Earlier lengths were 5.1 cm, 5.3 cm, 5.2 cm and 5.4 cm.')).statData, '5.1, 5.3, 5.2, 5.4');
  });
  test('fitOut: np.array and bracket lists (202506 Q3)', () => {
    assert.deepEqual(texts(plan('fitOut', exam('202506:Q3'))), { fitX: '1.2, 1.5, 2.2, 2.4, 3.4', fitY: '2.56, 2.29, 1.89, 1.81, 1.52' });
    assert.deepEqual(texts(plan('fitOut', 'x = [1, 2, 3] and y = [2, 4.1, 5.9]. Fit a line.')), { fitX: '1, 2, 3', fitY: '2, 4.1, 5.9' });
  });
  for (const [name, q, v, a] of [
    ['2025 training Q4', exam('2025_train_en:Q4'), '10, 11, 12', '40, 50, 60'],
    ['202405 Q5', exam('202405:Q5'), '10, 11, 12', '40, 50, 60'],
    ['reworded', 'A ball is launched at 15 or 18 m/s at angles of 30°, 45° and 70°. Which lands farthest?', '15, 18', '30, 45, 70'],
  ]) {
    test(`projectile lists go to projFamOut, projOut takes none (${name})`, () => {
      assert.deepEqual(texts(plan('projFamOut', q)), { projMultiV0: v, projMultiAng: a });
      const p = plan('projOut', q);
      assert.equal(fills(p).projV0, undefined);
      assert.equal(fills(p).projAng, undefined);
      assert.ok(p.clearIds.includes('projV0') && p.clearIds.includes('projAng'));
      // the search box drops line breaks: figure notes must still be skipped
      assert.deepEqual(fills(plan('projOut', q.replace(/\n+/g, ' '))), {});
    });
  }
});

test.describe('wording -> field', () => {
  test('"8500 times the acceleration of gravity" is a_c in g (202506 Q7)', () => {
    for (const [q, n] of [[exam('202506:Q7'), 8500], ['A rotor spins at 3000 rpm and gives 450 times the acceleration of gravity. Radius?', 450], ['A rotor spins at 3000 rpm with a centripetal acceleration of 450 g. Radius?', 450]]) {
      const p = plan('circOut', q);
      assert.equal(fills(p).circAc, n);
      assert.equal(p.fills.find(f => f.id === 'circAc').unitSelectVal, 'g');
    }
  });
  test('velocity-time graph selects v(t) and drops the example vertices', () => {
    for (const q of [exam('2025_train_en:Q3'), exam('202405:Q3'), 'The graph shows velocity versus time for a cart starting at x = 3 m. Where is it after 6 s?']) {
      const p = plan('graphOut', q);
      assert.equal(sels(p).graphMode, 'vt');
      assert.ok(p.clearIds.includes('graphPts'));
    }
  });
  test('"kinematic friction coefficient … is" fills μk at constant speed (2025 training Q8)', () => {
    const f = fills(plan('incOut', exam('2025_train_en:Q8')));
    assert.deepEqual([f.incMuk, f.incTargetA, f.incAng], [0.1, 0, 21.3]);
    assert.equal(fills(plan('incOut', 'A sled slides at constant speed down a 15° slope. The kinetic coefficient of friction between sled and snow is 0.05.')).incMuk, 0.05);
  });
  test('rope angle on a level floor is φ, not the incline (201705 Q4)', () => {
    for (const [q, force, phi] of [[exam('201705_en:Q4'), 105, 30], ['A crate of 40 kg is pulled along a level floor by a rope with 150 N at 25° above the horizontal.', 150, 25]]) {
      const p = plan('incOut', q);
      const f = fills(p);
      assert.deepEqual([f.incAng, f.incPhi, f.incF], [0, phi, force]);
      assert.equal(sels(p).incFMode, 'custom');
    }
  });
  test('asked μ selects mode mu; frictionless pulleys do not zero the table (2025 training Q9)', () => {
    for (const q of [exam('2025_train_en:Q9'), 'Two 8 kg boxes on rough tables hang a 3 kg mass on frictionless pulleys, moving at constant speed. Determine the coefficient of friction.']) {
      const p = plan('mpOut', q);
      assert.equal(sels(p).mpMode, 'mu');
      assert.equal(fills(p).mpMu, undefined);
    }
  });
  test('rough table with a frictionless pulley never sets μ = 0 (202412 Q5)', () => {
    for (const q of [exam('202412:Q5'), 'A 3 kg block on a rough table is tied over a frictionless pulley to a 1 kg mass. Sketch a(t).']) {
      const f = fills(plan('dgPulOut', q));
      assert.equal(f.dgPulMuk, undefined);
      assert.equal(f.dgPulMus, undefined);
    }
  });
  test('"same mass" (2025 training Q11)', () => {
    assert.equal(fills(plan('hrOut', exam('2025_train_en:Q11'))).hrM, 1);
    assert.equal(fills(plan('hrOut', 'A 2.5 kg block drives a cylinder with the same mass as the block, radius 5 cm.')).hrM, 2.5);
  });
  test('the box-exit mass field is in u (2025 training Q20)', () => {
    assert.equal(fills(plan('dgBoxOut', exam('2025_train_en:Q20'))).dgBoxM, 35);
    assert.equal(fills(plan('dgBoxOut', 'A sodium ion of mass 23 u enters a 0.5 T field at 3.0e4 m/s.')).dgBoxM, 23);
  });
  test('a rod length is not a diameter when the area is given (201705 Q13)', () => {
    assert.equal(fills(plan('htOut', exam('201705_en:Q13'))).htDiam, undefined);
    assert.equal(fills(plan('htOut', 'A 1.5 m steel bar with cross section area 3 cm^2 connects 100 °C and 0 °C, k = 50 W/(m·K).')).htDiam, undefined);
  });
  test('grOut takes no drop height, fall time or hole radius', () => {
    const f = fills(plan('grOut', exam('201705_en:Q3')));
    assert.deepEqual(Object.keys(f), ['grM']);
    const hole = fills(plan('grOut', 'Water leaves a barrel through a hole with a radius of 0.70 cm. How high does the water stand?'));
    assert.equal(hole.grR, undefined);
    assert.equal(fills(plan('grOut', 'A satellite has an orbital period of 100 min around a planet of mass 6e24 kg.')).grT, 100);
  });
  test('rcOut: the speed after the collision is not ω0, the bullet is the particle (201705 Q10)', () => {
    for (const q of [exam('201705_en:Q10'), 'A disc of mass 20 kg and radius 0.30 m is hit by a bullet of mass 0.02 kg. After the collision the angular velocity is 0.8 rad/s. Find the bullet speed.']) {
      const f = fills(plan('rcOut', q));
      assert.equal(f.rcW0, undefined);
      assert.equal(f.rcMtot, undefined);
      assert.ok(f.rcM < 1);
    }
  });
  test('a symbolic speed never becomes 0 (201708 Q3)', () => {
    assert.equal(fills(plan('projOut', exam('201708_en:Q3'))).projV0, undefined);
    assert.equal(fills(plan('projOut', 'A crate is dropped from a helicopter flying horizontally with speed v at height H. Where does it land?')).projV0, undefined);
  });
  test('stacked boxes: three blocks, force on the middle one (202405 Q8)', () => {
    const s = sels(plan('stkOut', exam('202405:Q8')));
    assert.deepEqual([s.stkCount, s.stkWhich], ['3', 'middle']);
  });
});

test.describe('bilingual paste states every number twice', () => {
  // A text input turns the line breaks of a paste into spaces
  const FLAT = '*Spørgsmål/Question 7. SINGLE ANSWER*  Et legeme starter fra hvile og har i 2.00 s en acceleration på 3.00 m/s^2.  A body starts from rest and has an acceleration of 3.00 m/s^2 for 2.00 s.  Hvor langt bevæger det sig?  How far does it move?  - A) 0.75 m - B) 1.00 m - C) 6.00 m';
  test('on one line the English sentences are kept, not only the last one', () => {
    assert.equal(QRP.prepStem(FLAT), 'A body starts from rest and has an acceleration of 3.00 m/s^2 for 2.00 s. How far does it move?');
    const f = fills(plan('suvOut', FLAT));
    assert.deepEqual([f.suvV0, f.suvA, f.suvT], [0, 3, 2]);
  });
  test('a short Danish sentence does not put the final temperature first (202512 Q11)', () => {
    const f = fills(plan('cgOut', 'I lufthavnen, hvor trykket er p = 1.0 atm, køber du en snack med temperaturen T = 10 °C i en lukket pose med volumen V = 250 mL. Senere har posen udvidet sit volumen til V = 350 mL. Du registrerer, at temperaturen i kabinen er T = 22 °C. Hvad er trykket i kabinen?  At the airport, where the pressure is p = 1.0 atm, you buy a snack with a temperature of T = 10 °C in a sealed bag with a volume of V = 250 mL. Later the bag has expanded to a volume of V = 350 mL. You note that the temperature in the cabin is T = 22 °C. What is the pressure in the cabin?'));
    assert.deepEqual([f.cgT1, f.cgT2], [10, 22]);
  });
  test('a Danish sentence with a number the English half lacks is kept', () => {
    assert.match(QRP.prepStem('Kassen har massen 7.0 kg og står på et bord. The box is on a table and is at rest.'), /7\.0 kg/);
  });

  test('freezing water ends at 0 °C, not at the repeated start temperature (202512 Q10)', () => {
    const p = plan('calOut', 'Et køleskab (fryser) kører med en effekt P = 150 W og har en K_R = COP = 2.50. A refrigerator (freezer) operates at a power P = 150 W and has a K_R = COP = 2.50. Hvor lang tid tager det at fryse 1.00 liter vand fra T = 20.0 °C? How long does it take to completely freeze 1.00 liter of water from T = 20.0 °C?');
    const f = fills(p);
    assert.equal(f.calT1, 20);
    assert.equal(f.calT2, 0);
    assert.equal(sels(p).calPhase, 'freeze');
  });

  test('rolling up a hill: the height is y₂ and nothing lands in x₁ (202512 Q8)', () => {
    const p = plan('enOut', 'En cyklist kører med 45.0 km/h. Cyklen ruller herefter op ad en bakke, hvor farten er 30.0 km/h. Højdeforskellen mellem de to positioner er 5.00 m. A cyclist is driving at 45.0 km/h. The bike then rolls up a hill, where the speed is 30.0 km/h. The difference in altitude between the two positions is 5.00 m. The mass is 70.0 kg. What is the work the wind has done?');
    const f = fills(p);
    assert.ok(p.clearIds.includes('enW'));
    assert.equal(f.enY1, 0);
    assert.equal(f.enY2, 5);
    assert.equal(f.enX1, undefined);
  });
});

test('stkOut: a block tied to a wall and resting on another is the tied top block', () => {
  for (const q of ['A 2.0 kg block tied to a wall by a horizontal rope rests on a 5.0 kg block on a rough floor. The friction coefficient is 0.30 at both surfaces.',
    'En 2,0 kg klods, der er bundet til en væg, ligger på en 5,0 kg klods.']) {
    const p = plan('stkOut', q), f = fills(p);
    assert.equal(sels(p).stkWhich, 'tied');
    assert.deepEqual([f.stkMt, f.stkMb], [2, 5]);
  }
});

test('stkOut: one coefficient at both surfaces; a tied lower block is not solved', () => {
  const f = fills(plan('stkOut', 'A 2.0 kg block tied to a wall by a rope rests on a 5.0 kg block on a rough floor. The friction coefficient is 0.30 at both surfaces.'));
  assert.deepEqual([f.stkMus, f.stkMuk, f.stkMuf], [0.3, 0.3, 0.3]);
  assert.equal(plan('stkOut', 'A 3.0 kg block sits on a 6.0 kg block. The lower block is tied to a wall. The upper block is pulled with 20 N.').filledCount, 0);
});

test('suvOut: two accelerations in turn are not answered for the first phase only (202512 Q2)', () => {
  const p = plan('suvOut', 'A body starts from rest and has an acceleration of 1.00 m/s^2 for 1.00 s. Then the body has an acceleration of 0.500 m/s^2 for 1.00 s. How far does the object move during the 2.00 s?');
  assert.equal(p.filledCount, 0);
  assert.match(p.message, /two accelerations/);
});

test('flOut: "énatomig" is monatomic, and an unstated gas is asked for', () => {
  assert.equal(sels(plan('flOut', 'En gas udvider sig isobart, og der tilføres 700 J varme til 0,50 mol énatomig gas.')).flD, '3');
  assert.match(plan('flOut', 'A gas expands at constant pressure while 700 J of heat is added. How much work does it do?').message, /Gas box/);
});

test('swgOut: "om sin ene ende" is a rod about its end', () => {
  const p = plan('swgOut', 'En tynd stang med længden 1,2 m og massen 3,0 kg kan dreje om sin ene ende. Den slippes fra vandret.');
  assert.equal(sels(p).swgBody, 'rodEnd');
  assert.equal(fills(p).swgL, 1.2);
});

test.describe('banner labels', () => {
  test('a short symbol from the label, else the label text', () => {
    assert.equal(QRP.shortFieldLabel('Static $\\mu_s$'), 'μ_s');
    assert.equal(QRP.shortFieldLabel('Obj 1: $x_{10}$ '), 'x₁₀');
    assert.equal(QRP.shortFieldLabel('Each box $M$ '), 'M');
    assert.equal(QRP.shortFieldLabel('$|\\,Q_H\\,|$ (hot side)'), 'Q_H');
    assert.equal(QRP.shortFieldLabel('Vertices: one t, y per line (x)'), 'Vertices');
  });
  test('long lists are cut at six', () => {
    assert.equal(QRP.labelList(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g', 'h']), 'a, b, c, d, e, f, +2 more');
  });
});

test.describe('gap solvers and new fields', () => {
  const texts = p => Object.fromEntries((p.textFills || []).map(t => [t.id, t.value]));
  // fills and selects must hold the expected values, the blank ids must be cleared and not filled
  const check = (key, q, want, blank = [], sel = {}) => {
    const p = plan(key, q), f = { ...fills(p), ...texts(p) };
    for (const [id, v] of Object.entries(want)) assert.equal(f[id], v, `${id} in: ${q}`);
    for (const [id, v] of Object.entries(sel)) assert.equal(sels(p)[id], v, `${id} in: ${q}`);
    for (const id of blank) {
      assert.equal(f[id], undefined, `${id} must stay blank in: ${q}`);
      assert.ok(p.clearIds.includes(id), `${id} must be cleared in: ${q}`);
    }
  };

  test('flOut: the process is selected', () => {
    check('flOut', '2.0 mol of a diatomic ideal gas is heated at constant volume from 300 K to 400 K.', { flN: 2, flT1: 300, flT2: 400 }, ['flQ'], { flProc: 'isochoric' });
    check('flOut', 'En gas opvarmes ved konstant tryk, og der tilføres 700 J varme.', { flQ: 700 }, [], { flProc: 'isobaric' });
    check('flOut', '3 mol gas i en stiv beholder får tilført 900 J varme.', { flN: 3, flQ: 900 }, [], { flProc: 'isochoric' });
    check('flOut', 'En gas komprimeres adiabatisk fra 300 K til 450 K.', { flT1: 300, flT2: 450 }, ['flQ'], { flProc: 'adiabatic' });
    check('flOut', 'A monatomic gas expands isothermally at 300 K to twice its volume.', { flR: 2 }, ['flW'], { flProc: 'isothermal' });
    const p = plan('flOut', '500 J of heat is added to 1.0 mol of a gas. What is the temperature change?');
    assert.equal(sels(p).flProc, undefined);
    assert.match(p.message, /Process not recognised/);
  });

  test('flOut: Q is positive into the gas, W positive done by the gas', () => {
    check('flOut', '500 J of heat is removed from a gas while 200 J of work is done on it.', { flQ: -500, flW: -200 }, [], { flProc: 'general' });
    check('flOut', 'En gas afgiver 500 J varme, mens der udføres et arbejde på 200 J på gassen.', { flQ: -500, flW: -200 });
    check('flOut', 'En gas modtager 800 J varme og udfører et arbejde på 300 J.', { flQ: 800, flW: 300 });
    check('flOut', 'The internal energy of a gas decreases by 400 J while the gas does 250 J of work on the surroundings.', { flDU: -400, flW: 250 }, ['flQ']);
  });

  test('flxOut: a rotation changes the angle after, not before', () => {
    check('flxOut', 'A square coil with 100 turns and side 10 cm lies perpendicular to a 0.50 T field. It is flipped 180° in 0.20 s.',
      { flxN: 100, flxS1: 10, flxS2: 10, flxB1: 0.5, flxB2: 0.5, flxDt: 0.2, flxTh1: 0, flxTh2: 180 }, ['flxR'], { flxShape: 'square' });
    check('flxOut', 'En spole med 200 vindinger og areal 0.010 m^2 drejes 90 grader på 0.050 s i et magnetfelt på 0.40 T.', { flxTh1: 0, flxTh2: 90, flxS1: 0.01 });
    check('flxOut', 'A coil of 250 turns and area 30 cm^2 is initially parallel to a 0.60 T field. It is rotated so that its plane is perpendicular to the field in 0.020 s.', { flxTh1: 90, flxTh2: 0 });
  });

  test('flxOut: removed from the field / field drops to zero ends with no flux', () => {
    check('flxOut', 'A 100 turn square coil of side 10 cm is removed from a 0.50 T field in 0.20 s.', { flxB1: 0.5, flxB2: 0, flxTh1: 0, flxTh2: 0 });
    check('flxOut', 'The field through a 20 turn loop of area 0.050 m^2 drops from 0.30 T to zero in 0.10 s.', { flxB1: 0.3, flxB2: 0 });
    check('flxOut', 'En kvadratisk spole med sidelængde 4,0 cm og 100 vindinger trækkes helt ud af et felt på 0,30 T på 0,10 s.', { flxB2: 0, flxS1: 4 });
  });

  test('swgOut: a height above the lowest point is h, not the pivot distance', () => {
    check('swgOut', 'A rod of mass 2.0 kg and length 1.0 m pivots about one end. Its centre of mass is released from a height 0.40 m above its lowest position.',
      { swgM: 2, swgL: 1, swgVal: 0.4 }, ['swgD'], { swgBody: 'rodEnd', swgMode: 'h' });
    check('swgOut', 'En stang med massen 3,0 kg og længden 1,5 m er ophængt i den ene ende. Massemidtpunktet slippes 0,25 m over det laveste punkt.', { swgVal: 0.25, swgL: 1.5 }, ['swgD']);
    check('swgOut', 'The centre of mass is raised 0.10 m above the lowest point. The moment of inertia about the pivot is 0.20 kg·m^2.', { swgVal: 0.1, swgI: 0.2 }, ['swgD']);
  });

  test('rodOut: a distance from the end is the pivot, not the length', () => {
    check('rodOut', 'A rod is pivoted 0.2 m from its end and pushed with 50 N.', { rodA: 0.2, rodF: 50 }, ['rodL', 'rodM']);
    check('rodOut', 'A uniform rod of length 2.0 m and mass 8.0 kg is pivoted 0.2 m from its end. A force of 100 N acts downward at the end A.', { rodL: 2, rodA: 0.2, rodB: 0, rodGam: -90 }, ['rodBeta']);
    check('rodOut', 'En stang på 6,0 kg og længden 3,0 m er understøttet 0,75 m fra den ene ende. En kraft på 80 N virker lodret nedad i den anden ende. Stangen er vandret.',
      { rodL: 3, rodA: 0.75, rodBeta: 0, rodGam: -90 });
  });

  test('tcbOut: both angles, measured from the horizontal', () => {
    check('tcbOut', 'A 20 kg lamp hangs from two cables; each half makes 15 degrees with the horizontal.', { tcbM: 20, tcbTh1: 15, tcbTh2: 15 });
    check('tcbOut', 'A 20 kg sign is held by two cables, each making an angle of 15° with the vertical.', { tcbTh1: 75, tcbTh2: 75 });
    check('tcbOut', 'En lampe på 5,0 kg hænger i to snore, der hver danner 30 grader med vandret.', { tcbTh1: 30, tcbTh2: 30 });
    check('tcbOut', 'A 10 kg mass is suspended by two ropes and the angle between the ropes is 60°.', { tcbTh1: 60, tcbTh2: 60 });
    check('tcbOut', 'A 20 kg lamp hangs from two cables; one makes 15 degrees with the horizontal.', { tcbTh1: 15 }, ['tcbTh2']);
  });

  test('abOut: braking is a magnitude and the known total is selected', () => {
    check('abOut', 'A car accelerates from rest at 2.0 m/s^2 and then brakes to rest with a deceleration of 4.0 m/s^2. The total distance is 600 m.', { abA1: 2, abA2: 4, abVal: 600 }, [], { abKnown: 'D' });
    check('abOut', 'A train accelerates at 0.50 m/s^2 and then decelerates at 1.0 m/s^2 until it stops. The whole trip takes 90 s.', { abA2: 1, abVal: 90 }, [], { abKnown: 'T' });
    check('abOut', 'Et tog accelererer med 0,40 m/s^2 og bremser med 0,80 m/s^2. Afstanden mellem stationerne er 1500 m.', { abA1: 0.4, abA2: 0.8, abVal: 1500 }, [], { abKnown: 'D' });
    check('abOut', 'A car accelerates at 3.0 m/s^2 for 6.0 s from rest and then brakes with 6.0 m/s^2.', { abA1: 3, abA2: 6 }, ['abVal']);
  });

  test('dfOut: the function and the time are copied, or left blank', () => {
    check('dfOut', 'The position of a particle is x(t) = 2t^3 - 3.0 t^2 + 4. What is the acceleration at t = 2.0 s?', { dfF: '2*t^3 - 3.0*t^2 + 4', dfT: 2 }, ['dfY'], { dfKind: 'x' });
    check('dfOut', 'A wheel rotates with \\theta(t)=2t^{3} rad. What is the angular velocity at t = 1.5 s?', { dfF: '2*t^3', dfT: 1.5 }, [], { dfKind: 'theta' });
    check('dfOut', 'En partikel bevæger sig med x(t) = 4,0 t² − 2,0 t³. Hvad er hastigheden til tiden t = 3,0 s?', { dfF: '4.0*t^2 - 2.0*t^3', dfT: 3 });
    check('dfOut', 'x(t) = 5.0 m + (2.0 m/s^2) t^2. What is the velocity at t = 2 s?', { dfT: 2 }, ['dfF']);
    check('dfOut', 'The position is x(t) = A t^3 - B t where A = 2. Find v at t = 2 s.', { dfT: 2 }, ['dfF']);
  });

  test('conOut: with T or v given the angle box is cleared', () => {
    check('conOut', 'A conical pendulum with string length 1.5 m and mass 100 g moves with speed 5.5 m/s. The string tension is 2.4 N. What is the angle?', { conT: 2.4, conV: 5.5 }, ['conAng']);
    check('conOut', 'En konisk pendul har snorlængde 1,2 m og masse 0,50 kg, og farten er 2,0 m/s. Hvad er vinklen?', { conV: 2 }, ['conAng', 'conT']);
    check('conOut', 'A conical pendulum of length 1.0 m makes an angle of 25° with the vertical. Find the speed.', { conAng: 25 });
  });

  const Q10 = 'A homogeneous cylinder with mass m1 = 1000 kg and radius R = 0.05 m hangs in a frictionless bearing through the central axis. A bullet with mass m2 = 0.01 kg and horizontal velocity v is being shot into the cylinder and quickly drills into the edge of the cylinder. Right after the collision the angular velocity of the system is ω0 = 0.12 s^-1. What is the speed of the bullet?';
  test('rcOut: the bullet is m and the disk is M_disk', () => {
    check('rcOut', Q10, { rcM: 0.01, rcDiskM: 1000, rcDiskR: 0.05, rcR: 0.05, rcWf: 0.12 }, ['rcV', 'rcMtot']);
    check('rcOut', 'A bullet of 10 g hits a 1000 g disk of radius 0.20 m at the rim with speed 300 m/s.', { rcM: 0.01, rcDiskM: 1, rcDiskR: 0.2, rcV: 300 }, ['rcMtot']);
    check('rcOut', 'En riffelkugle med massen 8 g og farten 350 m/s borer sig ind i kanten af en cylinder med massen 4,0 kg og radius 0,10 m.', { rcM: 0.008, rcDiskM: 4, rcDiskR: 0.1 });
    check('rcOut', 'A 50 kg child runs at 3.0 m/s and jumps onto the rim of a 120 kg merry-go-round disk of radius 2.0 m.', { rcM: 50, rcDiskM: 120, rcDiskR: 2 });
  });

  test('htOut: both layers of a two-material rod, hot side first; May 2017 Q13', () => {
    const q = 'A metal rod with a cross section area 5 cm^2 is composed of a piece of copper with length L1 = 0.40 m and a piece of aluminum with length L2 = 0.50 m. The copper end is in liquid nitrogen at 77 K. The aluminum end is in air with temperature 25 °C. Coefficient of heat conduction for copper and aluminum are respectively 386 W/(K·m) and 220 W/(K·m). Heat of vaporization is 200 kJ/kg. How much evaporates during 60 s?';
    check('htOut', q, { htK: 220, htD: 0.5, htK2: '386, 0.4', htTime: 60, htLatent: 200 }, ['htDiam']);
    check('htOut', 'A rod consists of 0.50 m of copper (k = 400 W/(m·K)) joined to 0.25 m of steel (k = 50 W/(m·K)). The ends are held at 100 °C and 0 °C.', { htK: 400, htD: 0.5, htK2: '50, 0.25' });
    check('htOut', 'A rod is made of two materials with conductivities 400 W/(m·K) and 50 W/(m·K). Its total length is 1.0 m, ends at 100 °C and 0 °C.', {}, ['htK', 'htD', 'htK2', 'htDiam']);
  });

  test('ellOut: a satellite mass is never the central mass', () => {
    check('ellOut', 'A satellite of mass 500 kg has perigee 7.0e6 m and apogee 1.4e7 m around a planet with mass 6.0e24 kg.', { ellM: 6e24 }, [], { ellBody: 'custom' });
    check('ellOut', 'A satellite with mass 850 kg moves around Mars with rp = 4.0e6 m and ra = 9.0e6 m.', {}, ['ellM']);
    check('ellOut', 'En satellit med massen 1200 kg kredser om Solen med perihel 1,0e11 m og aphel 2,0e11 m.', {}, [], { ellBody: 'sun' });
  });

  test('stkOut: top tied to the wall, masses by position', () => {
    check('stkOut', 'Two blocks are stacked, 2.0 kg on top of 5.0 kg. The top block is tied to the wall with a rope. A force of 30 N pulls the bottom block.', { stkMt: 2, stkMb: 5 }, [], { stkWhich: 'tied' });
    check('stkOut', 'En klods på 1,5 kg ligger oven på en klods på 4,0 kg. Den øverste klods er bundet til væggen. μ_s = 0,5 og μ_k = 0,4.', { stkMt: 1.5, stkMb: 4, stkMuk: 0.4 }, [], { stkWhich: 'tied' });
  });

  test('pulOut: the scale reading has its own box and the person is m2', () => {
    check('pulOut', 'A person of mass 70 kg stands on a scale in an elevator. The scale reads 800 N. The elevator mass is 500 kg.', { pulM2: 70, pulM1: 500, pulScale: 800 });
    check('pulOut', 'En person på 80 kg står på en badevægt i en elevator. Vægten viser 900 N.', { pulM2: 80, pulScale: 900 });
    check('pulOut', 'You stand on a bathroom scale in a lift. Your mass is 60 kg and the scale shows 500 N.', { pulM2: 60, pulScale: 500 });
  });
});

test('flOut: mixed kJ and J are both filled in J', () => {
  const p = plan('flOut', 'A gas absorbs 2.0 kJ of heat and does 500 J of work.');
  assert.deepEqual([fills(p).flQ, fills(p).flW, sels(p).flEu], [2000, 500, '1']);
});

test('a decimal comma before the closing full stop', () => {
  assert.match(QRP.prepStem('Den kinetiske friktionskoefficient er μ_k = 0,4.'), /μ_k = 0\.4\./);
});
