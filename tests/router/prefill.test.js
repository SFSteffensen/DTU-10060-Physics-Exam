'use strict';
// Question-router prefill smoke tests & past-exam verification: node --test tests/router/prefill.test.js
// Runs automatically as part of `python3 build.py --test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const L = require('./lib.js');

const QR = L.loadRouter();
const QRP = L.loadPrefill();
const CARDS = L.loadCards(process.env.ROUTER_CARDS || null);
const BY_KEY = new Map(CARDS.map(c => [c.key, c]));
const DEV = JSON.parse(fs.readFileSync(L.DEV_JSON, 'utf8'));

function fillMap(plan) {
  return new Map(plan.fills.map(f => [f.id, f]));
}
function selMap(plan) {
  return new Map(plan.selects.map(s => [s.id, s.value]));
}

// ------------------------------------------------------------------------------------------------
// 1. Unit & Smoke Tests: Quantity extraction, conversions, option isolation, invariants, speed
// ------------------------------------------------------------------------------------------------
test.describe('prefill smoke: quantity extraction & unit conversion', () => {
  test('extracts SI prefixes, compound units, scientific notation & Danish commas', () => {
    const qs = QRP.extractQuantities(
      'A particle of mass 1,5 kg and charge -5 μC moves at 72 km/h in a 20 mT magnetic field and 1.6 × 10^-19 J energy at -20 °C.'
    );
    const byDim = new Map(qs.map(q => [q.dim, q]));
    assert.equal(byDim.get('mass').siVal, 1.5);
    assert.ok(Math.abs(byDim.get('charge').siVal - (-5e-6)) < 1e-12);
    assert.ok(Math.abs(byDim.get('vel').siVal - 20) < 1e-9);
    assert.ok(Math.abs(byDim.get('bfield').siVal - 0.02) < 1e-9);
    assert.ok(Math.abs(byDim.get('energy').siVal - 1.6e-19) < 1e-25);
    assert.ok(Math.abs(byDim.get('temp').siVal - 253.15) < 1e-9);
  });

  test('preserves SI unit case so lowercase algebraic symbols do not false-match', () => {
    const qs = QRP.extractQuantities('The speed at B is 2 v and the time is 3 t with mass 4 M.');
    assert.equal(qs.filter(q => q.dim === 'voltage').length, 0);
    assert.equal(qs.filter(q => q.dim === 'bfield').length, 0);
  });

  test('extracts implicit physics zeros (from rest, stops, frictionless, constant velocity)', () => {
    const qs = QRP.extractQuantities('A block starts from rest on a frictionless ramp and later comes to a stop.');
    assert.ok(qs.some(q => q.dim === 'vel' && q.siVal === 0 && q.roles.has('initial') && q.implicit));
    assert.ok(qs.some(q => q.dim === 'vel' && q.siVal === 0 && q.roles.has('final') && q.implicit));
    assert.ok(qs.some(q => q.dim === 'mu' && q.siVal === 0 && q.roles.has('kinetic') && q.implicit));
  });

  test('never leaks MCQ answer options into extracted quantities or prefill plans', () => {
    const q = 'A 2.0 kg block slides down a 30° frictionless incline. What is its acceleration?\n' +
      'A) 1.5 m/s^2\nB) 4.91 m/s^2\nC) 8.5 m/s^2\nD) 9.82 m/s^2';
    const qs = QRP.extractQuantities(q);
    assert.equal(qs.filter(x => x.dim === 'accel').length, 0);
    const plan = QRP.planPrefill(q, BY_KEY.get('incOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('incM').numValue, 2);
    assert.equal(fm.get('incAng').numValue, 30);
    assert.equal(fm.get('incMus').numValue, 0);
    assert.equal(fm.get('incMuk').numValue, 0);
    assert.equal(fm.has('incTargetA'), false);
  });

  test('preserves microscopic physics values (1.6e-19 C, 6.64e-27 kg) without zeroing', () => {
    const q = 'An ion of mass 6.64e-27 kg and charge 3.20e-19 C is accelerated through 500 V into a 450 mT magnetic field with E = 12 kV/m.';
    const plan = QRP.planPrefill(q, BY_KEY.get('vsOut'));
    const fm = fillMap(plan);
    assert.ok(Math.abs(fm.get('vsM').numValue - 6.64e-27) < 1e-30);
    assert.ok(Math.abs(fm.get('vsQ').numValue - 3.20e-19) < 1e-22);
    assert.equal(fm.get('vsDV').numValue, 500);
    assert.equal(fm.get('vsE').numValue, 12000);
    assert.equal(fm.get('vsB').numValue, 0.45);
  });

  test('converts diameter to radius (d/2) when a solver asks for radius', () => {
    const q = 'A circular loop of diameter 20 cm carries a current of 5 A.';
    const plan = QRP.planPrefill(q, BY_KEY.get('bfOut'));
    const fm = fillMap(plan);
    const radFill = [...fm.values()].find(f => f.dim === 'pos');
    assert.ok(radFill, 'expected a radius/length field to be filled');
    assert.ok(Math.abs(radFill.numValue - 0.1) < 1e-6, `expected 0.1 m (d/2), got ${radFill.numValue}`);
  });

  test('never leaks g = 9.82 m/s² into acceleration fields & parses 5 g accel as g-force', () => {
    const q1 = 'A 5 kg block slides down a 30° incline with mu_k = 0.2. Use g = 9.82 m/s^2. Find its acceleration.';
    const p1 = QRP.planPrefill(q1, BY_KEY.get('incOut'));
    assert.equal(fillMap(p1).has('incTargetA'), false);

    const q2 = 'A rocket accelerates at 5 g for 10 s.';
    const p2 = QRP.planPrefill(q2, BY_KEY.get('suvOut'));
    const fm2 = fillMap(p2);
    assert.equal(fm2.get('suvA').numValue, 5);
    assert.equal(fm2.get('suvA').unitSelectId, 'suvAu');
    assert.equal(fm2.has('suvM'), false);
  });

  test('parses Ω/mΩ/kΩ, parenthesized units, trailing dots, rad/s², and Danish sekunder', () => {
    const pOhm = QRP.planPrefill('A 40 mΩ resistor carries (10 A) with R = 20. Ω? No, 40 mΩ and (10 A).', BY_KEY.get('ohmOut'));
    const fmOhm = fillMap(pOhm);
    assert.ok(Math.abs(fmOhm.get('ohmR').numValue - 0.04) < 1e-9);
    assert.equal(fmOhm.get('ohmI').numValue, 10);

    const pRs = QRP.planPrefill('A wheel starts from rest with angular acceleration 4 rad/s^2 for 5.0 sekunder.', BY_KEY.get('rsOut'));
    const fmRs = fillMap(pRs);
    assert.equal(fmRs.get('rsW0').numValue, 0);
    assert.equal(fmRs.get('rsA').numValue, 4);
    assert.equal(fmRs.get('rsT').numValue, 5);
  });

  test('handles ΔT in °C without +273.15, K⁻¹ expansion coeff, and cgOut shared °C unit', () => {
    const pExp = QRP.planPrefill('A 10 m steel rod with α = 1.2e-5 K^-1 is heated by ΔT = 25 °C.', BY_KEY.get('expOut'));
    const fmExp = fillMap(pExp);
    assert.equal(fmExp.get('expL0').numValue, 10);
    assert.ok(Math.abs(fmExp.get('expA').numValue - 1.2e-5) < 1e-10);
    assert.equal(fmExp.get('expDT').numValue, 25);

    const pCg = QRP.planPrefill('A sealed bag at 10 °C and 100 kPa is warmed to 22 °C.', BY_KEY.get('cgOut'));
    const fmCg = fillMap(pCg);
    assert.equal(fmCg.get('cgT1').numValue, 10);
    assert.equal(fmCg.get('cgT2').numValue, 22);
  });

  test('distinguishes M vs m, I vs i, unsigned |q|, deceleration, below horizontal, colOut & pulOut', () => {
    const pGr = QRP.planPrefill('A 500 kg satellite orbits Earth (M = 5.97e24 kg, R = 6371 km) at altitude h = 400 km.', BY_KEY.get('grOut'));
    const fmGr = fillMap(pGr);
    assert.ok(Math.abs(fmGr.get('grM').numValue - 5.97e24) < 1e22);
    assert.equal(fmGr.get('grSatM').numValue, 500);

    const pLw = QRP.planPrefill('A square loop carrying i = 2.0 A sits near a long wire carrying I = 10.0 A.', BY_KEY.get('lwOut'));
    const fmLw = fillMap(pLw);
    assert.equal(fmLw.get('lwI').numValue, 10);
    assert.equal(fmLw.get('lwLoopI').numValue, 2);

    const pVs = QRP.planPrefill('An electron with q = -1.602e-19 C and m = 9.11e-31 kg enters B = 0.2 T.', BY_KEY.get('vsOut'));
    assert.ok(fillMap(pVs).get('vsQ').numValue > 0, '|q| field should receive positive magnitude');

    const pDec = QRP.planPrefill('A car moving at 25 m/s decelerates at 3 m/s^2 until it stops.', BY_KEY.get('suvOut'));
    assert.equal(fillMap(pDec).get('suvA').numValue, -3);

    const pProj = QRP.planPrefill('A stone is thrown from a 40 m cliff at 20 m/s at 30° below the horizontal.', BY_KEY.get('projOut'));
    assert.equal(fillMap(pProj).get('projAng').numValue, -30);

    const pCol = QRP.planPrefill('Two carts collide: m_1 = 2 kg, v_1 = 5 m/s, m_2 = 3 kg, v_2 = -2 m/s. Elastic collision.', BY_KEY.get('colOut'));
    const fmCol = fillMap(pCol);
    const smCol = selMap(pCol);
    assert.equal(fmCol.get('colM1').numValue, 2);
    assert.equal(fmCol.get('colV1').numValue, 5);
    assert.equal(smCol.get('colV1d'), '1');
    assert.equal(fmCol.get('colM2').numValue, 3);
    assert.equal(fmCol.get('colV2').numValue, 2);
    assert.equal(smCol.get('colV2d'), '-1');
    assert.equal(fmCol.get('colE').numValue, 1);

    const pPul = QRP.planPrefill('A 4 kg block on a horizontal table with kinetic friction mu_k = 0.25 is pulled by a 2 kg hanging mass.', BY_KEY.get('pulOut'));
    assert.equal(fillMap(pPul).get('pulMu').numValue, 0.25);

    const pEn = QRP.planPrefill('A 2 kg block starts at v_1 = 4 m/s and y_1 = 5 m with specific heat c = 4186 J/(kg·K).', BY_KEY.get('enOut'));
    const fmEn = fillMap(pEn);
    assert.equal(fmEn.get('enV1').numValue, 4);
    assert.equal(fmEn.get('enC').numValue, 4186);

    const pGe = QRP.planPrefill('A rocket is launched at 8.0 km/s from Earth (M = 5.97e24 kg).', BY_KEY.get('geOut'));
    const fmGe = fillMap(pGe);
    assert.equal(fmGe.get('geV1').numValue, 8);
    assert.equal(fmGe.get('geV1').unitSelectId, 'geV1u');

    const pCal = QRP.planPrefill('A freezer runs at P = 150 W with COP = 2.50. Freeze 2.50 L of water from 20.0 °C with c = 4.186 kJ/(kg·K).', BY_KEY.get('calOut'));
    const fmCal = fillMap(pCal);
    assert.equal(fmCal.get('calM').numValue, 2.5);
    assert.equal(fmCal.get('calP').numValue, 150);
    assert.equal(fmCal.get('calCop').numValue, 2.5);
    assert.equal(fmCal.get('calT1').numValue, 20);
    assert.equal(fmCal.get('calCw').numValue, 4186);
  });

  test('red-team: Unicode superscripts, PDF breaks, unary minus space, Danish commas & Celsius', () => {
    const qs = QRP.extractQuantities('p = 10⁴ Pa, q = 3 × 10⁻⁶ C, e = 1.6 × 10⁻¹⁹ C, v = - 4.0 m/s, μ_s = 0,4, γ = 1,4');
    const byDim = new Map(qs.map(q => [q.dim, q]));
    assert.equal(byDim.get('press').siVal, 1e4);
    assert.equal(byDim.get('vel').siVal, -4);
    assert.equal(byDim.get('mu').siVal, 0.4);
    assert.equal(byDim.get('gamma').siVal, 1.4);
    const charges = qs.filter(q => q.dim === 'charge').map(q => q.siVal);
    assert.ok(charges.some(v => Math.abs(v - 3e-6) < 1e-12));
    assert.ok(charges.some(v => Math.abs(v - 1.6e-19) < 1e-25));

    const pdfQ = QRP.extractQuantities('A charge of 1.5\n×\n10\n−19\nC moves in a field.');
    assert.ok(Math.abs(pdfQ[0].siVal - 1.5e-19) < 1e-25);

    const daT = QRP.planPrefill('1 kg vand afkøles til 20 grader Celsius fra 80 grader Celsius.', BY_KEY.get('calOut'));
    assert.equal(fillMap(daT).get('calT1').numValue, 80);
    assert.equal(fillMap(daT).get('calT2').numValue, 20);

    const elided = QRP.planPrefill('Water is heated from 20 to 80 °C.', BY_KEY.get('calOut'));
    assert.equal(fillMap(elided).get('calT1').numValue, 20);
    assert.equal(fillMap(elided).get('calT2').numValue, 80);
  });

  test('red-team: unit-select reset, cgOut mixed K/°C, calOut boil/heater, engOut eff/K_R, EM modes', () => {
    // igOut mmHg & mL must set unitSelectVal cleanly (never leave default atm/L with SI values)
    const pIg = QRP.planPrefill('A gas at 760 mmHg and 300 K occupies 500 mL.', BY_KEY.get('igOut'));
    const fmIg = fillMap(pIg);
    assert.equal(fmIg.get('igP').numValue, 760);
    assert.equal(fmIg.get('igP').unitSelectId, 'igPu');
    assert.ok(fmIg.get('igV').unitSelectId === 'igVu' && fmIg.get('igV').unitSelectVal !== null);

    // cgOut mixed K and °C -> both in K
    const pCgMix = QRP.planPrefill('A gas at p_1 = 100 kPa, V_1 = 2.0 L, T_1 = 300 K is heated to T_2 = 50 °C.', BY_KEY.get('cgOut'));
    const fmCgMix = fillMap(pCgMix);
    assert.equal(fmCgMix.get('cgT1').numValue, 300);
    assert.ok(Math.abs(fmCgMix.get('cgT2').numValue - 323.15) < 1e-3);

    // calOut boiling kettle -> calPhase=boil, calCop=1, calT2=100
    const pBoil = QRP.planPrefill('Boil 0.5 L of water from 20 °C with a 1500 W kettle.', BY_KEY.get('calOut'));
    assert.equal(selMap(pBoil).get('calPhase'), 'auto'); // to the boil, not boiled away
    assert.equal(fillMap(pBoil).get('calCop').numValue, 1);
    assert.equal(fillMap(pBoil).get('calT2').numValue, 100);

    // engOut efficiency % and K_R
    const pEff = QRP.planPrefill('A heat engine has efficiency 35% and takes in 2000 J of heat.', BY_KEY.get('engOut'));
    assert.equal(selMap(pEff).get('engMetricType'), 'epct');
    assert.equal(fillMap(pEff).get('engKp').numValue, 35);

    // emOut direct E, hsOut mass spectrometer & m⁻³, mfOut wire, farOut rail
    const pEm = QRP.planPrefill('A 2.0 g particle with charge 3.0 μC sits in a uniform electric field E = 5000 V/m. Neglect gravity.', BY_KEY.get('emOut'));
    assert.equal(selMap(pEm).get('emSrc'), 'direct');
    assert.equal(selMap(pEm).get('emGrav'), '0');
    assert.equal(fillMap(pEm).get('emField').numValue, 5000);

    const pHs = QRP.planPrefill('In a mass spectrometer, E = 4e4 V/m, B = 0.25 T.', BY_KEY.get('hsOut'));
    assert.equal(selMap(pHs).get('hsMode'), 'mass');

    const pHall = QRP.planPrefill('A copper strip of thickness t = 0.5 mm carries I = 15 A in B = 0.8 T with carrier density n = 8.5e28 m^-3.', BY_KEY.get('hsOut'));
    assert.ok(Math.abs(fillMap(pHall).get('hs3').numValue - 8.5e28) < 1e25);

    const pWire = QRP.planPrefill('A straight wire of length L = 0.4 m carries I = 5.0 A perpendicular to B = 0.3 T.', BY_KEY.get('mfOut'));
    assert.equal(selMap(pWire).get('mfMode'), 'wire');
    assert.equal(fillMap(pWire).get('mfA').numValue, 5);
    assert.equal(fillMap(pWire).get('mfB').numValue, 0.4);

    // grOut satellite mass must NOT overwrite grM; htOut d=6mm must go to htD (not htDiam)
    const pSat = QRP.planPrefill('A 500 kg satellite orbits Earth at an altitude of h = 800 km.', BY_KEY.get('grOut'));
    assert.equal(fillMap(pSat).get('grSatM').numValue, 500);
    assert.equal(fillMap(pSat).has('grM'), false);

    const pHt = QRP.planPrefill('A window has area A = 2.0 m^2, thickness d = 6 mm, k = 0.8 W/(m·K), T_hot = 20 °C, T_cold = 0 °C.', BY_KEY.get('htOut'));
    assert.ok(Math.abs(fillMap(pHt).get('htD').numValue - 0.006) < 1e-9);
    assert.equal(fillMap(pHt).has('htDiam'), false);

    // colOut prose "moving left" sets colV2d = -1; pulOut elevator downward sets pulElevDir = down
    const pColL = QRP.planPrefill('A 2.0 kg ball moving right at 4.0 m/s collides head-on with a 3.0 kg ball moving left at 2.0 m/s. They stick together.', BY_KEY.get('colOut'));
    assert.equal(selMap(pColL).get('colV2d'), '-1');
    const pElev = QRP.planPrefill('An elevator cab of M = 400 kg with person m = 100 kg accelerates downward at 3.0 m/s^2.', BY_KEY.get('pulOut'));
    assert.equal(selMap(pElev).get('pulType'), 'elevator');
    assert.equal(selMap(pElev).get('pulElevDir'), 'down');

    // Worksheet follow-ups: "m/s2" without caret & "deliver 10 kW of heat" -> engQh (not engW)
    const pMs2 = QRP.planPrefill('The largest braking acceleration for a car is 8 m/s2 from 88 km/h.', BY_KEY.get('suvOut'));
    assert.equal(fillMap(pMs2).get('suvA').numValue, -8);
    const pHp = QRP.planPrefill('A heat pump pumps heat from Tc = 253 K to Th = 313 K to deliver 10 kW of heat.', BY_KEY.get('engOut'));
    assert.equal(fillMap(pHp).get('engQh').numValue, 10);
    assert.equal(fillMap(pHp).has('engW'), false);
  });

  test('handles empty, malformed, and Object.prototype-key inputs without throwing', () => {
    const sampleCard = BY_KEY.get('incOut');
    for (const bad of ['', null, undefined, '__proto__ constructor toString 5 kg', 'NaN m/s ± ???']) {
      assert.doesNotThrow(() => QRP.planPrefill(bad, sampleCard));
    }
    assert.doesNotThrow(() => QRP.planPrefill('2 kg 30 deg', null));
  });

  test('completes in < 150 ms on 5,000-char repetitive input (no ReDoS)', () => {
    const big = 'A 2.5 kg block moves at 10 m/s over 50 cm in 0.4 s. '.repeat(100).slice(0, 5000);
    const card = BY_KEY.get('suvOut');
    const t0 = performance.now();
    QRP.planPrefill(big, card);
    const dt = performance.now() - t0;
    assert.ok(dt < 150, `planPrefill took ${dt.toFixed(1)} ms`);
  });
});

// ------------------------------------------------------------------------------------------------
// 2. Universal Card Invariants across all 127 dev.exams questions
// ------------------------------------------------------------------------------------------------
test.describe('prefill invariants across all cards & dev.exams', () => {
  test('0 <= filledCount <= totalVars and all filled IDs/values are valid on every exam question', () => {
    let filledAny = 0, filled2Plus = 0;
    for (const item of DEV.exams) {
      const card = BY_KEY.get(item.targets[0]);
      assert.ok(card, `missing card ${item.targets[0]}`);
      const fieldIds = new Set((card.fields || []).map(f => f.id).filter(Boolean));
      const plan = QRP.planPrefill(item.text, card);

      assert.ok(plan.filledCount >= 0, `${item.id}: negative filledCount`);
      assert.ok(plan.filledCount <= plan.totalVars, `${item.id} (${card.key}): filledCount ${plan.filledCount} > totalVars ${plan.totalVars}`);
      for (const fl of plan.fills) {
        assert.ok(fieldIds.has(fl.id), `${item.id}: filled unknown field ${fl.id} on ${card.key}`);
        assert.ok(Number.isFinite(fl.numValue), `${item.id}: non-finite value "${fl.value}" for ${fl.id}`);
      }
      if (plan.filledCount >= 1) filledAny++;
      if (plan.filledCount >= 2) filled2Plus++;
    }
    assert.ok(filledAny >= 60, `expected >= 60 exam Qs with >=1 prefilled var, got ${filledAny}`);
    assert.ok(filled2Plus >= 45, `expected >= 45 exam Qs with >=2 prefilled vars, got ${filled2Plus}`);
  });
});

// ------------------------------------------------------------------------------------------------
// 3. Past DTU Exam Verification (exact field IDs, converted values, unit/mode selects, X of Y)
// ------------------------------------------------------------------------------------------------
test.describe('past exam prefill verification (dev.json)', () => {
  const getExam = id => {
    const q = DEV.exams.find(x => x.id === id);
    assert.ok(q, `exam question ${id} not found in dev.json`);
    return q;
  };

  test('Summer 2024 Q1 (errOut — Error Propagation: h, v0, g ± unc + vertical throw formula)', () => {
    const q = getExam('202405:Q1');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('errOut'));
    assert.equal(plan.filledCount, 4);
    assert.equal(plan.totalVars, 4);
    const tf = new Map(plan.textFills.map(x => [x.id, x.value]));
    assert.ok(tf.get('errVars').includes('h = 1.6, 0.05'));
    assert.ok(tf.get('errVars').includes('v0 = 4.2, 0.05'));
    assert.ok(tf.get('errVars').includes('g = 9.82, 0.01'));
    assert.equal(tf.get('errExpr'), '(v0 + sqrt(v0^2 + 2*g*h)) / g');
  });

  test('Error propagation trap & cmpOut two-measurement comparison', () => {
    const qTrap = 'A student measures m = 2.50 ± 0.05 kg, initial speed v_0 = 12.0 ± 0.2 m/s, and deceleration a = 3.00 ± 0.06 m/s² until it comes to a stop. What is the stopping distance x and its uncertainty?';
    const pErr = QRP.planPrefill(qTrap, BY_KEY.get('errOut'));
    const tf = new Map(pErr.textFills.map(x => [x.id, x.value]));
    assert.ok(tf.get('errVars').includes('m = 2.5, 0.05'));
    assert.ok(tf.get('errVars').includes('v0 = 12, 0.2'));
    assert.ok(tf.get('errVars').includes('a = 3, 0.06'));
    assert.equal(tf.get('errExpr'), 'v0^2 / (2*a)');

    const pCmp = QRP.planPrefill('Student A measures 9.75 ± 0.08 m/s² and Student B measures 9.82 ± 0.01 m/s². Are they consistent?', BY_KEY.get('cmpOut'));
    const ctf = new Map(pCmp.textFills.map(x => [x.id, x.value]));
    assert.equal(ctf.get('cmpX'), '9.75, 0.08');
    assert.equal(ctf.get('cmpY'), '9.82, 0.01');
    assert.equal(selMap(pCmp).get('cmpMode'), 'two');

    // PDF math italic letters (𝐿, 𝑡) + exact zero-uncertainty givens + shared-L average velocity
    const qPdf = 'Two objects travel the same distance, 𝐿 = 10.00 ± 0.10 m. The first travels in 𝑡 = 2 s, the second in 𝑡 = 5 s. What is the uncertainty on the average velocity?';
    const pPdf = QRP.planPrefill(qPdf, BY_KEY.get('errOut'));
    const ptf = new Map(pPdf.textFills.map(x => [x.id, x.value]));
    assert.ok(ptf.get('errVars').includes('L = 10, 0.1'));
    assert.ok(ptf.get('errVars').includes('t = 2, 0'));
    assert.ok(ptf.get('errVars').includes('t2 = 5, 0'));
    assert.equal(ptf.get('errExpr'), '0.5 * (L/t + L/t2)');
  });

  test('Dec 2024 Q12 (igOut — Ideal Gas Law: 1.35 atm, 3.2 L, 0.02 mol)', () => {
    const q = getExam('202412:Q12');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('igOut'));
    assert.equal(plan.filledCount, 3);
    assert.equal(plan.totalVars, 4);
    const fm = fillMap(plan);
    assert.equal(fm.get('igP').numValue, 1.35);
    assert.equal(fm.get('igP').unitSelectId, 'igPu');
    assert.equal(fm.get('igV').numValue, 3.2);
    assert.equal(fm.get('igV').unitSelectId, 'igVu');
    assert.equal(fm.get('igN').numValue, 0.02);
  });

  test('Dec 2024 Q15 (tpOut — Isobaric Cooling: 0.78 mol, 1500 Pa, 74 °C, V2=0.85 m³)', () => {
    const q = getExam('202412:Q15');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('tpOut'));
    assert.equal(plan.filledCount, 4);
    assert.equal(plan.totalVars, 4);
    const fm = fillMap(plan);
    const sm = selMap(plan);
    assert.equal(sm.get('tpType'), 'isobaric');
    assert.equal(sm.get('tpD'), '5');
    assert.equal(sm.get('tpTu'), 'C');
    assert.equal(fm.get('tpN').numValue, 0.78);
    assert.equal(fm.get('tpP1').numValue, 1500);
    assert.equal(fm.get('tpT1').numValue, 74);
    assert.equal(fm.get('tpV2').numValue, 0.85);
  });

  test('Dec 2024 Q16 (casOut — Cascaded Heat Engine: 1000 J, 500 J, 300 J)', () => {
    const q = getExam('202412:Q16');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('casOut'));
    assert.equal(plan.filledCount, 3);
    assert.equal(plan.totalVars, 3);
    const fm = fillMap(plan);
    assert.equal(fm.get('casQh').numValue, 1000);
    assert.equal(fm.get('casQc').numValue, 500);
    assert.equal(fm.get('casQc2').numValue, 300);
  });

  test('June 2025 Q18 (tpOut — Adiabatic Ratio-Only: 20 °C, γ=1.4, -10% volume)', () => {
    const q = getExam('202506:Q18');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('tpOut'));
    assert.equal(plan.filledCount, 3);
    assert.equal(plan.totalVars, 3);
    const fm = fillMap(plan);
    const sm = selMap(plan);
    assert.equal(sm.get('tpType'), 'adiab_ratio');
    assert.equal(sm.get('tpD'), '5');
    assert.equal(sm.get('tpTu'), 'C');
    assert.equal(fm.get('tpGamma').numValue, 1.4);
    assert.equal(fm.get('tpT1').numValue, 20);
    assert.equal(fm.get('tpVpct').numValue, -10);
  });

  test('June 2025 Q19 (engOut — Heat Engine: T_hot=500 K, T_cold=300 K, Q_H=100 kJ, W=20 kJ, no distractor leak)', () => {
    const q = getExam('202506:Q19');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('engOut'));
    const fm = fillMap(plan);
    const sm = selMap(plan);
    assert.equal(sm.get('engUnit'), 'kJ');
    assert.equal(fm.get('engTh').numValue, 500);
    assert.equal(fm.get('engTc').numValue, 300);
    assert.equal(fm.get('engQh').numValue, 100);
    assert.equal(fm.get('engW').numValue, 20);
    assert.equal(fm.has('engQc'), false, 'must not leak Danish option G) |Q_c| = 20 kJ');
  });

  test('Dec 2025 Q7 (suvOut — Airbus A330: v0=0, v=280 km/h, m=242 t, F=2×200 kN)', () => {
    const q = getExam('202512:Q7');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('suvOut'));
    assert.equal(plan.filledCount, 4);
    const fm = fillMap(plan);
    assert.equal(fm.get('suvV0').numValue, 0);
    assert.equal(fm.get('suvV').numValue, 280);
    assert.equal(fm.get('suvV').unitSelectId, 'suvVu');
    assert.equal(fm.get('suvM').numValue, 242);
    assert.equal(fm.get('suvF').numValue, 400); // 2 engines, each 200 kN
  });

  test('Training 2025 Q2 (suvOut — Braking: v0=220 km/h, v=0, t=4.6 s)', () => {
    const q = getExam('2025_train_en:Q2');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('suvOut'));
    assert.equal(plan.filledCount, 3);
    assert.equal(plan.totalVars, 6);
    const fm = fillMap(plan);
    assert.equal(fm.get('suvV0').numValue, 220);
    assert.equal(fm.get('suvV').numValue, 0);
    assert.equal(fm.get('suvT').numValue, 4.6);
  });

  test('Training 2025 Q9 (mpOut — Movable Pulley: M=10 kg, m=2 kg, solve for μ, a=0)', () => {
    const q = getExam('2025_train_en:Q9');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('mpOut'));
    assert.equal(plan.filledCount, 3);
    assert.equal(selMap(plan).get('mpMode'), 'mu');
    const fm = fillMap(plan);
    assert.equal(fm.get('mpM').numValue, 10);
    assert.equal(fm.get('mpm').numValue, 2);
    assert.equal(fm.has('mpMu'), false); // μ is the unknown; "frictionless pulleys" is not the table
    assert.equal(fm.get('mpA').numValue, 0);
  });

  test('Training 2025 Q10 (oiOut — Circular Orbit Inverter: star M=2.43e29 kg, T=1039 days)', () => {
    const q = getExam('2025_train_en:Q10');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('oiOut'));
    assert.equal(plan.filledCount, 2);
    assert.equal(plan.totalVars, 5);
    const fm = fillMap(plan);
    assert.ok(Math.abs(fm.get('oiM').numValue - 2.43e29) < 1e27, `expected star mass 2.43e29, got ${fm.get('oiM').numValue}`);
    assert.equal(fm.get('oiT').numValue, 1039);
    assert.equal(fm.get('oiT').unitSelectId, 'oiTu');
  });

  test('Summer 2024 Q14 (wsOut — R=1.0 m not halved by nearby word "diameter")', () => {
    const q = getExam('202405:Q14');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('wsOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('wsR').numValue, 1);
  });

  test('Training 2025 Q19 (lwOut — wire I=7 A vs loop i=3 A not swapped)', () => {
    const q = getExam('2025_train_en:Q19');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('lwOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('lwI').numValue, 7);
    assert.equal(fm.get('lwLoopI').numValue, 3);
  });

  test('Training 2025 Q20 (vsOut — 35 AMU converts to 5.81e-26 kg, not 1 AMU)', () => {
    const q = getExam('2025_train_en:Q20');
    const plan = QRP.planPrefill(q.text, BY_KEY.get('vsOut'));
    const fm = fillMap(plan);
    assert.ok(Math.abs(fm.get('vsM').numValue - 35 * 1.6605390666e-27) < 1e-27, `got ${fm.get('vsM').numValue}`);
  });

  test('Blind Q3 (mfOut — stays charge mode despite solenoid current I=1.35 A)', () => {
    const q = 'A long solenoid with N = 720 turns and length l = 0.45 m carries a steady current I = 1.35 A. An electron (m_e = 9.109e-31 kg, e = 1.60218e-19 C) enters the uniform magnetic field inside the solenoid perpendicular to the magnetic field with speed v = 5.4e6 m/s. What is the radius r of the electron\'s circular trajectory?';
    const plan = QRP.planPrefill(q, BY_KEY.get('mfOut'));
    const sm = selMap(plan);
    const fm = fillMap(plan);
    assert.notEqual(sm.get('mfMode'), 'wire', 'must stay charge mode when electron charge+speed are present');
    assert.ok(Math.abs(fm.get('mfA').numValue - 1.60218e-19) < 1e-24, `expected q=1.60218e-19, got ${fm.get('mfA')?.numValue}`);
    assert.equal(fm.get('mfB').numValue, 5.4e6);
    assert.ok(Math.abs(fm.get('mfExtra').numValue - 9.109e-31) < 1e-35, `expected m=9.109e-31, got ${fm.get('mfExtra')?.numValue}`);
  });

  test('Blind Q5 (errOut — parenthesized uncertainties m=(248.0 ± 1.5) g, d=(32.4 ± 0.2) mm, h=(38.5 ± 0.3) mm)', () => {
    const q = 'A solid metal cylinder has mass m = (248.0 ± 1.5) g, diameter d = (32.4 ± 0.2) mm, and height h = (38.5 ± 0.3) mm. What is the density and its uncertainty?';
    const plan = QRP.planPrefill(q, BY_KEY.get('errOut'));
    const tf = new Map(plan.textFills.map(t => [t.id, t.value]));
    assert.equal(plan.filledCount, 4);
    assert.equal(tf.get('errVars'), 'm = 0.248, 0.0015\nd = 0.0324, 0.0002\nh = 0.0385, 0.0003');
    assert.equal(tf.get('errExpr'), '4 * m / (pi * d^2 * h)');
    // Also verify parenthesized scientific notation
    const qs = QRP.extractQuantities('A wire has resistance R = (2.5 ± 0.1) × 10^-3 Ω.');
    assert.equal(qs.length, 1);
    assert.ok(Math.abs(qs[0].siVal - 2.5e-3) < 1e-9);
    assert.ok(Math.abs(qs[0].siUnc - 1e-4) < 1e-10);
  });

  test('Blind Batch 2 Q1 (rollOut — solid cylinder select + h = d*sin(theta))', () => {
    const q = 'A solid cylinder (moment of inertia I = ½MR²) of mass M = 1.50 kg and radius R = 8.0 cm is released from rest at the top of a rough inclined plane that makes an angle θ = 25° with the horizontal. The cylinder rolls without slipping a distance d = 2.40 m down the incline.';
    const plan = QRP.planPrefill(q, BY_KEY.get('rollOut'));
    const sm = selMap(plan);
    const fm = fillMap(plan);
    assert.equal(sm.get('rollC'), '0.5');
    assert.equal(fm.get('rollAng').numValue, 25);
    assert.ok(Math.abs(fm.get('rollH').numValue - 2.40 * Math.sin(25 * Math.PI / 180)) < 1e-3, `expected h=d*sin(25)=1.0143, got ${fm.get('rollH')?.numValue}`);
  });

  test('Blind Batch 2 Q2 (engOut — T_H=420 °C not poisoned by "and a cold reservoir" + Carnot checkbox)', () => {
    const q = 'A Carnot heat engine operates between a hot reservoir at T_H = 420 °C and a cold reservoir at T_C = 25 °C. In each cycle, the engine absorbs Q_H = 8.50 kJ of heat from the hot reservoir. How much net mechanical work W does the engine perform per cycle?';
    const plan = QRP.planPrefill(q, BY_KEY.get('engOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('engTh').numValue, 420);
    assert.equal(fm.get('engTc').numValue, 25);
    assert.equal(fm.get('engQh').numValue, 8.5);
    assert.equal(plan.checks.find(c => c.id === 'engCarnot')?.checked, true);
  });

  test('Blind Batch 2 Q3 (emOut — parenthetical q=-1.60e-19 C not dropped + E=-V/d + y0=H/2)', () => {
    const q = 'A parallel-plate capacitor consists of two horizontal metal plates separated by a distance d = 10.0 mm, with a potential difference of V = 150 V maintained between them (the upper plate is at the higher potential). An electron (mass m = 9.11×10⁻³¹ kg, charge q = −1.60×10⁻¹⁹ C) enters the region midway between the plates horizontally with an initial speed v₀ = 2.00×10⁷ m/s. Ignore gravity.';
    const plan = QRP.planPrefill(q, BY_KEY.get('emOut'));
    const sm = selMap(plan);
    const fm = fillMap(plan);
    assert.equal(sm.get('emSrc'), 'direct');
    assert.equal(sm.get('emGrav'), '0');
    assert.equal(fm.get('emField').numValue, -15000);
    assert.ok(Math.abs(fm.get('emQ').numValue - (-1.60e-19)) < 1e-24, `expected q=-1.6e-19, got ${fm.get('emQ')?.numValue}`);
    assert.equal(fm.get('emH').numValue, 0.01);
    assert.equal(fm.get('emY0').numValue, 0.005);
  });

  test('Blind Batch 2 Q4 (farOut — Direct dB/dt from B1, B2, dt + circular area A=pi*r^2)', () => {
    const q = 'A circular coil consisting of N = 150 tightly wound turns has a radius r = 6.0 cm and a total electrical resistance R = 12.0 Ω. The magnitude of the magnetic field increases linearly from B₁ = 120 mT to B₂ = 520 mT over a time interval Δt = 0.25 s. What is the magnitude of the induced current?';
    const plan = QRP.planPrefill(q, BY_KEY.get('farOut'));
    const sm = selMap(plan);
    const fm = fillMap(plan);
    assert.equal(sm.get('farMode'), 'dbdt');
    assert.equal(fm.get('farExtra').numValue, 150);
    assert.equal(fm.get('farR').numValue, 12);
    assert.ok(Math.abs(fm.get('farB').numValue - 1.6) < 1e-6, `expected dB/dt=1.6, got ${fm.get('farB')?.numValue}`);
    assert.ok(Math.abs(fm.get('farL').numValue - Math.PI * 0.06 * 0.06) < 1e-5, `expected A=pi*0.06^2, got ${fm.get('farL')?.numValue}`);
  });
});

// ------------------------------------------------------------------------------------------------
// 4. Regression tests for fixed prefill bugs
// ------------------------------------------------------------------------------------------------
test.describe('prefill regressions', () => {
  test('nanometre and N·m map to separate unit codes (ljOut nm, rsOut torque)', () => {
    const pLj = QRP.planPrefill('Two atoms interact via a Lennard-Jones potential with U0 = 1.7e-21 J and x0 = 0.34 nm. Find the force at distance x = 0.40 nm.', BY_KEY.get('ljOut'));
    const fmLj = fillMap(pLj);
    assert.equal(fmLj.get('ljX0').numValue, 0.34);
    assert.equal(fmLj.get('ljX0').unit, 'nm');
    assert.equal(fmLj.get('ljX').numValue, 0.4);

    const pRs = QRP.planPrefill('A wheel with I = 2.0 kg m^2 starts from rest and a torque of 12 N·m acts for 3 s.', BY_KEY.get('rsOut'));
    const fmRs = fillMap(pRs);
    assert.equal(fmRs.get('rsTau').numValue, 12);
    assert.equal(fmRs.get('rsTau').unit, 'N·m');
  });

  test('emOut fills y0 = H/2 only when the text says midway, and clears the stale y0 otherwise', () => {
    const pNo = QRP.planPrefill('A 2.0 g particle with charge 3.0 uC enters between plates separated by 0.50 m with 200 V across them.', BY_KEY.get('emOut'));
    const fmNo = fillMap(pNo);
    assert.equal(fmNo.get('emH').numValue, 0.5);
    assert.equal(fmNo.get('emField').numValue, 400);
    assert.equal(fmNo.has('emY0'), false);
    assert.ok(pNo.clearIds.includes('emY0'));

    const pDa = QRP.planPrefill('Et elektron sendes ind midt imellem to plader med afstanden 2,0 cm og spændingsforskellen 100 V.', BY_KEY.get('emOut'));
    const fmDa = fillMap(pDa);
    assert.equal(fmDa.get('emH').numValue, 0.02);
    assert.equal(fmDa.get('emField').numValue, 5000);
    assert.equal(fmDa.get('emY0').numValue, 0.01);
    assert.equal(fmDa.get('emY0').unit, fmDa.get('emH').unit);
    assert.equal(pDa.clearIds.includes('emY0'), false);
  });

  test('engOut ticks Carnot only for Carnot/reversible questions and never plans an untick', () => {
    const pC = QRP.planPrefill('A reversible heat engine works between 600 K and 300 K and absorbs 5.0 kJ per cycle.', BY_KEY.get('engOut'));
    assert.deepEqual(pC.checks.map(c => [c.id, c.checked]), [['engCarnot', true]]);
    const pN = QRP.planPrefill('A heat engine takes in Q_H = 2000 J and rejects Q_C = 1500 J per cycle.', BY_KEY.get('engOut'));
    assert.equal(pN.checks.some(c => c.id === 'engCarnot'), false);
  });

  test('Undo: snapshot of every control a plan writes restores values, checkboxes and selects', () => {
    const plan = QRP.planPrefill('A Carnot engine works between T_H = 600 K and T_C = 300 K and absorbs Q_H = 5.0 kJ per cycle.', BY_KEY.get('engOut'));
    const ids = QRP.planTouchedIds(plan);
    for (const fl of plan.fills) assert.ok(ids.includes(fl.id), `missing fill ${fl.id}`);
    for (const id of plan.clearIds) assert.ok(ids.includes(id), `missing cleared ${id}`);
    assert.ok(ids.includes('engCarnot'));

    // Minimal fake controls: record events, emulate a change handler that loads its own default
    const events = [];
    const mk = (id, props) => ({
      id, ...props,
      classList: { removed: [], remove(c) { this.removed.push(c); } },
      dispatchEvent(ev) { events.push(`${id}:${ev.type}`); if (this.onchange && ev.type === 'change') this.onchange(); },
    });
    const els = {
      engQh: mk('engQh', { type: 'number', tagName: 'INPUT', value: '7' }),
      engTh: mk('engTh', { type: 'number', tagName: 'INPUT', value: '' }),
      engCarnot: mk('engCarnot', { type: 'checkbox', tagName: 'INPUT', checked: false }),
      engUnit: mk('engUnit', { type: 'select-one', tagName: 'SELECT', value: 'J' }),
    };
    els.engUnit.onchange = () => { els.engQh.value = '999'; };
    const get = id => els[id] || null;
    const snap = QRP.snapshotFields(['engQh', 'engTh', 'engCarnot', 'engUnit', 'noSuchId'], get);
    assert.equal(snap.length, 4);

    // Simulate the prefill writes, then undo
    els.engQh.value = '5'; els.engTh.value = '600'; els.engCarnot.checked = true; els.engUnit.value = 'kJ';
    assert.equal(QRP.restoreSnapshot(snap, get), 4);
    assert.equal(els.engQh.value, '7');
    assert.equal(els.engTh.value, '');
    assert.equal(els.engCarnot.checked, false);
    assert.equal(els.engUnit.value, 'J');
    assert.deepEqual(els.engQh.classList.removed, ['qr-prefilled']);
    // Toggles fire change before inputs fire input
    assert.deepEqual(events, ['engCarnot:change', 'engUnit:change', 'engQh:input', 'engTh:input']);
  });

  test('LaTeX scientific notation: \\times10^{24}, \\cdot10^{6}, bare 10^{24}, braces and spaces', () => {
    const qs = QRP.extractQuantities(String.raw`Use $G = 6.674\times10^{-11}\ \mathrm{N\,m^2/kg^2}$, Earth's mass $M_E = 5.97\times10^{24}\ \mathrm{kg}$ and Earth's radius $R_E = 6.37\times10^{6}\ \mathrm{m}$.`);
    const mass = qs.find(q => q.dim === 'mass'), pos = qs.find(q => q.dim === 'pos');
    assert.equal(mass.siVal, 5.97e24);
    assert.equal(pos.siVal, 6.37e6);
    const more = QRP.extractQuantities(String.raw`$q = 1.6 \times 10^{-19}\,\mathrm{C}$, $r = 2\cdot10^{6}\ \mathrm{m}$, $M = 10^{24}\ \mathrm{kg}$, $x = 3.0 \cdot 10^{ -3 } \mathrm{m}$`);
    assert.deepEqual(more.map(q => [q.dim, q.siVal]), [['charge', 1.6e-19], ['pos', 2e6], ['mass', 1e24], ['pos', 0.003]]);
  });

  test('LaTeX Danish decimal comma 0{,}50 / 1{,}66 / 8{,}314', () => {
    const qs = QRP.extractQuantities(String.raw`En cylinder indeholder $n = 0{,}50\ \mathrm{mol}$ gas; arbejdet er $1{,}66\ \mathrm{kJ}$.`);
    assert.deepEqual(qs.map(q => [q.dim, q.siVal]), [['mol', 0.5], ['energy', 1660]]);
    assert.match(QRP.prepStem(String.raw`$R = 8{,}314\ \mathrm{J/(mol\,K)}$`), /R = 8\.314 /);
  });

  test('tpOut: adiabatic compression to "en tredjedel af startvolumenet" -> ratio mode, V2/V1 = 1/3, diatomic, n kept', () => {
    // python3: T2 = 290*3**0.4 = 450.04 K, W_on = 0.5*(5/2)*8.31446*(T2-290) = 1663.3 J
    const q = String.raw`En cylinder indeholder $n = 0{,}50\ \mathrm{mol}$ af en ideal to-atomig gas ved temperaturen $T_1 = 290\ \mathrm{K}$. Gassen komprimeres adiabatisk og reversibelt, indtil volumenet er en tredjedel af startvolumenet. Antag at gassens molære varmekapacitet ved konstant volumen er $C_V = \tfrac{5}{2}R$, med $R = 8{,}314\ \mathrm{J/(mol\,K)}$.`;
    const plan = QRP.planPrefill(q, BY_KEY.get('tpOut'));
    const fm = fillMap(plan), sm = selMap(plan);
    assert.equal(sm.get('tpType'), 'adiab_ratio');
    assert.equal(sm.get('tpD'), '5');
    assert.equal(fm.get('tpT1').numValue, 290);
    assert.equal(fm.get('tpN').numValue, 0.5);
    assert.ok(Math.abs(fm.get('tpVratio').numValue - 1 / 3) < 1e-6);
    assert.ok(plan.clearIds.includes('tpP1'), 'stale demo p1 must be cleared in ratio mode');

    const cases = [
      ['An ideal gas is compressed adiabatically to a third of its initial volume from 300 K.', 1 / 3],
      ['Volumet halveres adiabatisk; T1 = 20 °C og gassen er luft.', 0.5],
      ['2.0 mol of helium expands adiabatically, doubling its volume, from 400 K.', 2],
      ['The gas expands adiabatically until its volume is tripled, starting at 300 K.', 3],
      ['Gassen udvider sig adiabatisk, så rumfanget fordobles. T_1 = 300 K.', 2],
      ['A gas is compressed adiabatically to one half of its original volume at 300 K.', 0.5],
    ];
    for (const [text, ratio] of cases) {
      const p = QRP.planPrefill(text, BY_KEY.get('tpOut'));
      assert.equal(selMap(p).get('tpType'), 'adiab_ratio', text);
      assert.ok(Math.abs(fillMap(p).get('tpVratio').numValue - ratio) < 1e-6, text);
    }
    assert.equal(selMap(QRP.planPrefill('An ideal gas with C_V = 3/2 R is compressed adiabatically to half its volume.', BY_KEY.get('tpOut'))).get('tpD'), '3');
    assert.equal(selMap(QRP.planPrefill('A gas with C_p = 7/2 R is compressed adiabatically to half its volume.', BY_KEY.get('tpOut'))).get('tpD'), '5');
  });

  test('grOut: orbital period "2.00 h" fills the period with its hour unit (h / hours / timer / døgn)', () => {
    // python3: r = (G*M*T^2/(4*pi^2))^(1/3) = 8.0580e6 m, h = r - R_E = 1688 km (G = 6.6743e-11, T = 7200 s)
    const q = String.raw`A satellite moves in a circular orbit around the Earth with an orbital period of exactly $2.00\ \mathrm{h}$. Use $G = 6.674\times10^{-11}\ \mathrm{N\,m^2/kg^2}$, Earth's mass $M_E = 5.97\times10^{24}\ \mathrm{kg}$ and Earth's radius $R_E = 6.37\times10^{6}\ \mathrm{m}$.`;
    const fm = fillMap(QRP.planPrefill(q, BY_KEY.get('grOut')));
    assert.equal(fm.get('grM').numValue, 5.97e24);
    assert.equal(fm.get('grR').numValue, 6.37e6);
    assert.equal(fm.get('grT').numValue, 2);
    assert.equal(fm.get('grT').unitSelectId, 'grTu');
    assert.equal(fm.get('grT').unitSelectVal, '3600');
    const units = [['2.00 h', 7200], ['3 hours', 10800], ['2,0 timer', 7200], ['1 døgn', 86400]];
    for (const [txt, si] of units) {
      const t = QRP.extractQuantities(`The orbital period is ${txt}.`).find(x => x.dim === 'time');
      assert.ok(t && Math.abs(t.siVal - si) < 1e-9, txt);
    }
    // km/h and kWh stay speed and energy
    assert.deepEqual(QRP.extractQuantities('It drives at 90 km/h and uses 2 kWh.').map(x => x.dim), ['vel', 'energy']);
  });

  test('errOut: stated formula g = 4 pi^2 L / T^2 with a 20-oscillation timing becomes T = t20/20', () => {
    // python3: g = 4*pi^2*0.850/(37.1/20)^2 = 9.752 m/s^2, delta g = g*sqrt((0.004/0.85)^2 + (2*0.2/37.1)^2) = 0.1147 m/s^2
    const q = String.raw`A student determines the gravitational acceleration with a simple pendulum using $g = 4\pi^2 L / T^2$. The pendulum length is measured as $L = (0.850 \pm 0.004)\ \mathrm{m}$. The time for 20 complete oscillations is measured as $t_{20} = (37.1 \pm 0.2)\ \mathrm{s}$. The uncertainties are independent and random.`;
    const plan = QRP.planPrefill(q, BY_KEY.get('errOut'));
    const tf = new Map(plan.textFills.map(t => [t.id, t.value]));
    assert.equal(tf.get('errVars'), 'L = 0.85, 0.004\nt20 = 37.1, 0.2');
    assert.equal(tf.get('errExpr'), '4 * pi^2 * L / (t20/20)^2');
    // "pi^2 L" must not leak "2 L" (2 litres) as an extra variable
    assert.equal(QRP.extractQuantities(q).some(x => x.dim === 'vol'), false);
    // Evaluate the planned expression the way errOut does and propagate in quadrature
    const f = new Function('L', 't20', 'pi', `return ${tf.get('errExpr').replace(/\^/g, '**')};`);
    const g0 = f(0.85, 37.1, Math.PI);
    const dL = f(0.854, 37.1, Math.PI) - g0, dT = f(0.85, 37.3, Math.PI) - g0;
    assert.ok(Math.abs(g0 - 9.752) < 1e-3, `g = ${g0}`);
    assert.ok(Math.abs(Math.hypot(dL, dT) - 0.1147) < 2e-3, `dg = ${Math.hypot(dL, dT)}`);

    const da = QRP.planPrefill('Et pendul har længden L = (1.20 ± 0.01) m. Tiden for 10 svingninger er t = (22.0 ± 0.3) s.', BY_KEY.get('errOut'));
    assert.equal(da.textFills.find(t => t.id === 'errExpr').value, '4 * pi^2 * L / (t/10)^2');
    const pw = QRP.planPrefill('Using P = U^2/R where U = (230 ± 2) V and R = (50 ± 1) ohm.', BY_KEY.get('errOut'));
    assert.equal(pw.textFills.find(t => t.id === 'errExpr').value, 'U^2 / R');
  });

  test('every global function name is declared once (a later duplicate silently replaces a card button handler)', () => {
    const path = require('node:path');
    const dirs = ['core', 'modules', 'exams', 'diagrams', 'app'].map(d => path.join(L.ROOT, 'src', 'js', d));
    const seen = new Map(), dups = [];
    for (const dir of dirs) {
      for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) {
        const src = fs.readFileSync(path.join(dir, file), 'utf8');
        for (const m of src.matchAll(/^function\s+([A-Za-z0-9_$]+)\s*\(/gm)) {
          if (seen.has(m[1])) dups.push(`${m[1]} (${seen.get(m[1])} and ${file})`);
          else seen.set(m[1], file);
        }
      }
    }
    assert.deepEqual(dups, []);
  });

  test('Danish decimal comma before a power of ten: 2,0·10^7 m/s and 1,6 × 10⁻¹⁹ C', () => {
    const qs = QRP.extractQuantities('Elektronens fart er v = 2,0·10⁷ m/s og ladningen er q = 1,6 × 10⁻¹⁹ C; trykket er 2,5e5 Pa.');
    assert.deepEqual(qs.map(q => [q.dim, q.siVal]), [['vel', 2e7], ['charge', 1.6e-19], ['press', 2.5e5]]);
  });

  test('emOut: a named electron/proton without mass or charge uses m_e/m_p and e, and Danish "se bort fra tyngdekraften"', () => {
    const pDa = QRP.planPrefill('Et elektron sendes ind midt imellem to plader med afstanden 2,0 cm og spændingsforskellen 100 V. Elektronens fart er 2,0·10^7 m/s. Se bort fra tyngdekraften.', BY_KEY.get('emOut'));
    const fm = fillMap(pDa), sm = selMap(pDa);
    assert.equal(fm.get('emM').numValue, 1);
    assert.equal(fm.get('emM').unitSelectVal, '9.1093837e-31');
    assert.equal(fm.get('emQ').numValue, -1);
    assert.equal(fm.get('emQ').unitSelectVal, '1.602176634e-19');
    assert.equal(fm.get('emVx').numValue, 2e7);
    assert.equal(sm.get('emGrav'), '0');
    const pP = QRP.planPrefill('A proton enters a uniform field E = 3.0 kV/m with speed 1.0e5 m/s. Gravity can be neglected.', BY_KEY.get('emOut'));
    assert.equal(fillMap(pP).get('emM').unitSelectVal, '1.6726219e-27');
    assert.equal(fillMap(pP).get('emQ').numValue, 1);
    assert.equal(selMap(pP).get('emGrav'), '0');
    // An explicit mass and charge win over the particle name (Blind Batch 2 Q3 keeps q = -1.60e-19 C)
    const pX = QRP.planPrefill('An electron (mass m = 9.11e-31 kg, charge q = -1.60e-19 C) enters E = 1000 V/m.', BY_KEY.get('emOut'));
    assert.ok(Math.abs(fillMap(pX).get('emQ').numValue + 1.6e-19) < 1e-24);
    assert.equal(fillMap(pX).get('emM').unitSelectVal, '1');
  });
  test('eqOut ladder: "frictionless wall" / "glat væg" zeroes only the wall friction, "floor is frictionless" only the floor', () => {
    const pEn = QRP.planPrefill('A uniform ladder of length 5 m and mass 20 kg leans against a frictionless wall at 60° with the floor.', BY_KEY.get('eqOut'));
    assert.equal(fillMap(pEn).get('eqMuw').numValue, 0);
    assert.equal(fillMap(pEn).has('eqMuf'), false);
    const pDa = QRP.planPrefill('En stige på 5 m og 20 kg står op ad en glat væg. Vinklen med gulvet er 60°.', BY_KEY.get('eqOut'));
    assert.equal(fillMap(pDa).get('eqMuw').numValue, 0);
    assert.equal(fillMap(pDa).has('eqMuf'), false);
    const pFl = QRP.planPrefill('A ladder of length 5 m and mass 20 kg leans against a wall at 60°; the floor is frictionless and a rope holds the base.', BY_KEY.get('eqOut'));
    assert.equal(fillMap(pFl).get('eqMuf').numValue, 0);
    assert.equal(fillMap(pFl).has('eqMuw'), false);
    // Surface-free wording still zeroes both coefficients on other cards
    const pInc = fillMap(QRP.planPrefill('A 2.0 kg block slides down a 30° frictionless incline.', BY_KEY.get('incOut')));
    assert.equal(pInc.get('incMus').numValue, 0);
    assert.equal(pInc.get('incMuk').numValue, 0);
  });
});

// ------------------------------------------------------------------------------------------------
// 5. New solver modes: prefill plan -> card solver (run in a vm with stub inputs) -> python3-verified numbers
// ------------------------------------------------------------------------------------------------
test.describe('new solver modes (prefill + solver)', () => {
  const vm = require('node:vm');
  const path = require('node:path');
  // Load core helpers + module files with a stub DOM of plain {value} inputs; returns the output box text.
  function runCard(files, values, call, outId) {
    const els = {};
    const get = id => {
      if (!els[id]) {
        if (id !== 'globalG' && id !== outId && !(id in values)) return null;
        const v = id === 'globalG' ? '9.82' : (values[id] ?? '');
        els[id] = { id, value: String(v), checked: v === true, style: {}, className: '', innerHTML: '', placeholder: '', classList: { add() {}, remove() {} }, dispatchEvent() {} };
      }
      return els[id];
    };
    const ctx = vm.createContext({ document: { getElementById: get, querySelector: () => null, querySelectorAll: () => [] }, console });
    for (const f of ['src/js/core/01-constants-helpers.js', ...files]) {
      vm.runInContext(fs.readFileSync(path.join(L.ROOT, f), 'utf8'), ctx, { filename: f });
    }
    vm.runInContext(call, ctx);
    const out = els[outId];
    return { cls: out.className, text: out.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
  }
  // Inputs the card would hold after applyPrefill: defaults, then selects, clears, fills (+ unit selects)
  function afterPlan(plan, defaults) {
    const v = { ...defaults };
    for (const s of plan.selects) v[s.id] = s.value;
    for (const id of plan.clearIds) v[id] = '';
    for (const f of plan.fills) { v[f.id] = f.value; if (f.unitSelectId && f.unitSelectVal !== null) v[f.unitSelectId] = f.unitSelectVal; }
    return v;
  }
  // Labels may be written in KaTeX ("Power $P$", "$v_{\text{ideal}}$") or plain ("Power P", "v_ideal").
  // Match the label exactly first; otherwise compare both sides with the math markup stripped.
  const GREEK = { mu: 'μ', theta: 'θ', omega: 'ω', alpha: 'α', tau: 'τ', varepsilon: 'ε', epsilon: 'ε', Delta: 'Δ', rho: 'ρ', sigma: 'σ', lambda: 'λ', phi: 'φ', pi: 'π' };
  const plain = s => s.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\([A-Za-z]+)/g, (m, w) => GREEK[w] || w).replace(/[${}]/g, '').replace(/\s+/g, ' ');
  const num = (text, label) => {
    let t = text, l = label, i = t.indexOf(l);
    if (i < 0) { t = plain(text); l = plain(label); i = t.indexOf(l); }
    assert.ok(i >= 0, `missing "${label}" in: ${text}`);
    return Number(t.slice(i + l.length).match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/)[0]);
  };
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: got ${a}, want ${b} ± ${tol}`);

  const EQ_DEFAULTS = { eqMode: 'beam', eqL: '4', eqMb: '20', eqXa: '0', eqXb: '4', eqLoadUnit: 'N', eqLoads: '500, 1.0', eqTh: '60', eqMp: '0', eqDp: '2', eqMuw: '0', eqMuf: '',
    eqHd: '', eqHth: '35', eqHm: '40', eqHx: '2.2', eqHb: '' };
  const solveEq = v => runCard(['src/js/modules/06-rotation.js'], v, 'calcStaticEq()', 'eqOut');

  test('hinged beam (EN): cable to the free end at 35° to the beam -> T = 707.65 N, H = (579.68, 222.59) N', () => {
    // python3: T = 9.82*(24*1.5 + 40*2.2)/(3*sin 35°) = 707.653; Hx = T cos35 = 579.676; Hy = 64*9.82 - T sin35 = 222.587; |H| = 620.94 at 21.006°
    const q = String.raw`A uniform horizontal beam of mass $M = 24\ \mathrm{kg}$ and length $L = 3.0\ \mathrm{m}$ is attached to a vertical wall by a frictionless hinge at its left end. The beam is held horizontal by a light cable attached to its right (free) end; the cable runs up to a point on the wall and makes an angle of $35^\circ$ with the beam. A load of mass $m = 40\ \mathrm{kg}$ hangs from the beam at a distance $2.2\ \mathrm{m}$ from the hinge. The system is in static equilibrium. What is the tension in the cable?`;
    const plan = QRP.planPrefill(q, BY_KEY.get('eqOut'));
    const fm = fillMap(plan);
    assert.equal(selMap(plan).get('eqMode'), 'hinge');
    assert.deepEqual(['eqL', 'eqMb', 'eqHd', 'eqHth', 'eqHm', 'eqHx'].map(id => fm.get(id)?.numValue), [3, 24, 3, 35, 40, 2.2]);
    assert.equal(fm.get('eqHd').note, 'free end = L');
    const out = solveEq(afterPlan(plan, EQ_DEFAULTS));
    assert.equal(out.cls, 'out-box ok');
    near(num(out.text, '}$ '), 707.65, 0.01, 'T');
    near(num(out.text, '(+ = away from wall) '), 579.68, 0.01, 'Hx');
    near(num(out.text, '(+ = up) '), 222.59, 0.01, 'Hy');
    near(num(out.text, '/ direction '), 620.94, 0.01, '|H|');
    near(num(out.text, 'N at '), 21.01, 0.01, 'H angle');
  });

  test('hinged beam (DA): wire 3,0 m fra hængslet, last i yderste ende -> T = 1324.0 N, H_y = -65.47 N', () => {
    // python3: T = 9.82*(30*2 + 50*4)/(3*sin 40°) = 1324.025; Hx = 1014.262; Hy = 80*9.82 - T sin40 = -65.467
    const q = 'En homogen bjælke med længden 4,0 m og massen 30 kg er fastgjort til en væg med et hængsel. En wire er fastgjort til bjælken 3,0 m fra hængslet og danner en vinkel på 40° med bjælken. En last på 50 kg hænger i bjælkens yderste ende. Bestem snorkraften.';
    const ranked = QR.makeFieldRouter(L.makeDocs(CARDS, QR.PROFILES))(q);
    assert.equal(ranked[0].key, 'eqOut');
    const plan = QRP.planPrefill(q, BY_KEY.get('eqOut'));
    const fm = fillMap(plan);
    assert.equal(selMap(plan).get('eqMode'), 'hinge');
    assert.deepEqual(['eqL', 'eqMb', 'eqHd', 'eqHth', 'eqHm', 'eqHx'].map(id => fm.get(id)?.numValue), [4, 30, 3, 40, 50, 4]);
    const out = solveEq(afterPlan(plan, EQ_DEFAULTS));
    near(num(out.text, '}$ '), 1324.02, 0.05, 'T');
    near(num(out.text, '(+ = away from wall) '), 1014.26, 0.05, 'Hx');
    near(num(out.text, '(+ = up) '), -65.467, 0.01, 'Hy');
    assert.match(out.text, /hinge pulls the beam down/);
  });

  test('hinged beam tilted 20° with the cable angle to the boom -> T = 361.38 N; guards for θ and d', () => {
    // python3 (geometric check via law of sines): T = 361.380, Hx = 312.965, Hy = 310.310
    const q = 'A 4.0 m long uniform boom of mass 30 kg is hinged at a wall and makes an angle of 20° above the horizontal. A cable attached 4.0 m from the hinge makes an angle of 50° with the boom. A 20 kg crate hangs 3.0 m from the hinge.';
    const plan = QRP.planPrefill(q, BY_KEY.get('eqOut'));
    const fm = fillMap(plan);
    assert.deepEqual(['eqL', 'eqMb', 'eqHd', 'eqHth', 'eqHm', 'eqHx', 'eqHb'].map(id => fm.get(id)?.numValue), [4, 30, 4, 50, 20, 3, 20]);
    const out = solveEq(afterPlan(plan, EQ_DEFAULTS));
    near(num(out.text, '}$ '), 361.38, 0.01, 'T');
    near(num(out.text, '(+ = away from wall) '), 312.96, 0.01, 'Hx');
    near(num(out.text, '(+ = up) '), 310.31, 0.01, 'Hy');

    const base = { ...EQ_DEFAULTS, eqMode: 'hinge', eqL: '3', eqMb: '24' };
    assert.equal(solveEq({ ...base, eqHth: '0' }).cls, 'out-box err');
    assert.equal(solveEq({ ...base, eqHd: '3.5' }).cls, 'out-box err');
    assert.equal(solveEq({ ...base, eqHx: '-1' }).cls, 'out-box err');
    assert.equal(solveEq({ ...base, eqMb: '0', eqHm: '0' }).cls, 'out-box err');
    // Ladder questions keep the ladder mode and never fill hinge inputs
    const pl = QRP.planPrefill('A uniform ladder of length 5 m and mass 20 kg leans against a frictionless wall at 60° with the floor.', BY_KEY.get('eqOut'));
    assert.equal(selMap(pl).get('eqMode'), 'ladder');
    assert.equal(pl.fills.some(f => f.id.startsWith('eqH')), false);
  });

  const EM_DEFAULTS = { emSrc: 'sheet', emField: '5', emM: '50', emMu: '1e-3', emQ: '1', emQu: '1e-6', emGrav: '1', emH: '2.5', emY0: '1.25', emLaunchMode: 'cart', emVx: '0', emVy: '0', emL: '' };
  const solveEm = v => runCard(['src/js/modules/10-elec.js'], v, 'calcEFieldMotion()', 'emOut');

  test('emOut deflection at L (EN): plates of length 5.0 cm, 50 V over 1.0 cm -> |dy| = 2.748 mm, exit angle 6.273°', () => {
    // python3: a = e*5000/m_e = 8.7941e14 m/s^2, t = 0.05/2e7 = 2.5e-9 s, dy = a t^2/2 = 2.7482e-3 m, vy = 2.1985e6 m/s, atan(vy/vx) = 6.2731°
    const q = 'An electron enters midway between two parallel plates of length 5.0 cm separated by 1.0 cm with speed 2.0e7 m/s. The potential difference is 50 V (upper plate positive). Neglect gravity. Find the deflection when it leaves the plates.';
    assert.equal(QR.makeFieldRouter(L.makeDocs(CARDS, QR.PROFILES))(q)[0].key, 'emOut');
    const plan = QRP.planPrefill(q, BY_KEY.get('emOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('emL').numValue, 0.05);
    assert.equal(fm.get('emH').numValue, 0.01);
    assert.equal(fm.get('emY0').numValue, 0.005);
    assert.equal(fm.get('emField').numValue, -5000);
    const out = solveEm(afterPlan(plan, EM_DEFAULTS));
    assert.equal(out.cls, 'out-box ok');
    near(num(out.text, '$t = L/v_{0x}$ '), 2.5e-9, 1e-13, 't_L');
    near(num(out.text, '|Δy| = '), 2.7482e-3, 1e-6, '|dy|');
    near(num(out.text, 'v_y = '), 2.1985e6, 100, 'vy(L)');
    near(Number(out.text.match(/([\d.]+)° above \+x/)[1]), 6.2731, 1e-3, 'exit angle');
    assert.match(out.text, /YES: stays between/);
  });

  test('emOut deflection at L: 100 V hits the plate at x = 4.769 cm before L; Danish "pladerne er 5 cm lange"', () => {
    // python3: a = 1.75882e15, y reaches H after t = sqrt(2*0.005/a) = 2.38446e-9 s -> x = 0.047689 m < L
    const q = 'An electron enters midway between two parallel plates of length 5.0 cm separated by 1.0 cm with speed 2.0e7 m/s. The potential difference is 100 V (upper plate positive). Neglect gravity.';
    const out = solveEm(afterPlan(QRP.planPrefill(q, BY_KEY.get('emOut')), EM_DEFAULTS));
    assert.match(out.text, /NO: hits CEILING at x = 0\.04769 m/);
    assert.match(out.text, /if nothing were in the way/);

    // python3: E = 200/0.02 = 1e4 V/m, a = -1.75882e15, t = 1.66667e-9 s, dy = -2.4428e-3 m, vy = -2.93137e6 m/s, 5.5808° below +x
    const da = 'En elektron skydes vandret ind midt imellem to plader med farten 3,0·10^7 m/s. Pladerne er 5 cm lange, og afstanden mellem pladerne er 2,0 cm. Spændingen er 200 V. Se bort fra tyngdekraften. Hvor meget afbøjes elektronen?';
    const pDa = QRP.planPrefill(da, BY_KEY.get('emOut'));
    const fm = fillMap(pDa);
    assert.equal(fm.get('emL').numValue, 0.05);
    assert.equal(fm.get('emH').numValue, 0.02);
    assert.equal(fm.get('emVx').numValue, 3e7);
    const oDa = solveEm(afterPlan(pDa, EM_DEFAULTS));
    near(num(oDa.text, '|Δy| = '), 2.4428e-3, 1e-6, '|dy|');
    near(num(oDa.text, 'v_y = '), -2.93137e6, 100, 'vy(L)');
    assert.match(oDa.text, /5\.581° below \+x/);

    // Guards: L <= 0 and v0x = 0 explain themselves instead of printing NaN
    const base = afterPlan(pDa, EM_DEFAULTS);
    assert.match(solveEm({ ...base, emL: '-1' }).text, /L must be > 0 m/);
    assert.match(solveEm({ ...base, emVx: '0' }).text, /Needs v₀x > 0/);
    assert.doesNotMatch(solveEm({ ...base, emVx: '0' }).text, /NaN/);
  });

  const OHM_DEFAULTS = { ohmMode: 'dc', ohmV: '12', ohmI: '', ohmR: '4', ohmP: '', ohmC: '100', ohmCu: '1e-6', ohmT: '', ohmTu: '1', ohmVc: '' };
  const solveOhm = v => runCard(['src/js/modules/10-elec.js'], v, 'calcOhm()', 'ohmOut');

  test('RC discharge (EN): "charged to 12 V and disconnected ... discharges" -> tau = 0.1034 s, E_R(0.10 s) = 2.895 mJ', () => {
    // python3: tau = 2200*47e-6 = 0.1034 s; x = e^(-0.1/tau); V_C = 4.5621 V; I = 2.0737e-3 A; U = 4.8911e-4 J; U0 = 3.384e-3 J; U0(1-x^2) = 2.8949e-3 J
    const q = String.raw`A capacitor with capacitance $C = 47\ \mu\mathrm{F}$ is charged to a voltage of $12\ \mathrm{V}$ and disconnected from the source. At $t = 0$ it is connected across a resistor $R = 2.2\ \mathrm{k\Omega}$ and discharges through it. How much energy is dissipated in the resistor during the first $0.10\ \mathrm{s}$ of the discharge?`;
    assert.equal(QR.makeFieldRouter(L.makeDocs(CARDS, QR.PROFILES))(q)[0].key, 'ohmOut');
    const plan = QRP.planPrefill(q, BY_KEY.get('ohmOut'));
    const fm = fillMap(plan);
    assert.equal(selMap(plan).get('ohmMode'), 'discharge');
    assert.equal(fm.get('ohmV').numValue, 12);
    assert.equal(fm.get('ohmR').numValue, 2200);
    assert.equal(fm.get('ohmC').numValue, 47);
    assert.equal(fm.get('ohmC').unitSelectVal, '1e-6');
    assert.equal(fm.get('ohmT').numValue, 0.1);
    const out = solveOhm(afterPlan(plan, OHM_DEFAULTS));
    assert.equal(out.cls, 'out-box ok');
    near(num(out.text, '$\\tau = RC$ '), 0.1034, 1e-6, 'tau');
    near(num(out.text, 'e^{-t/RC}$ '), 4.5621, 1e-4, 'V_C(t)');
    near(num(out.text, '\\frac{V_0}{R} e^{-t/RC}$ '), 2.0737e-3, 1e-7, 'I(t)');
    near(num(out.text, 'V_C(t)^2$ '), 4.8911e-4, 1e-8, 'U(t)');
    near(num(out.text, 'U_0(1 - e^{-2t/RC})$ '), 2.8949e-3, 1e-7, 'dissipated');
  });

  test('RC charging (DA): 220 nF, 1,5 MΩ, emf 9,0 V, "før spændingen ... er 6,0 V" -> t = 0.36254 s; guards', () => {
    // python3: tau = 0.33 s; t = -tau ln(1 - 6/9) = 0.362542 s; Q = 1.32e-6 C; U = 3.96e-6 J; dissipated 7.92e-6 J (matches numeric ∫I²R dt); delivered 1.188e-5 J
    const q = 'En kondensator med kapacitansen 220 nF oplades gennem en modstand på 1,5 MΩ fra et batteri med emf 9,0 V. Hvor lang tid går der, før spændingen over kondensatoren er 6,0 V?';
    assert.equal(QR.makeFieldRouter(L.makeDocs(CARDS, QR.PROFILES))(q)[0].key, 'ohmOut');
    const plan = QRP.planPrefill(q, BY_KEY.get('ohmOut'));
    const fm = fillMap(plan);
    assert.equal(selMap(plan).get('ohmMode'), 'charge');
    assert.deepEqual(['ohmV', 'ohmR', 'ohmC', 'ohmVc'].map(id => fm.get(id)?.numValue), [9, 1.5e6, 220, 6]);
    assert.equal(fm.get('ohmC').unitSelectVal, '1e-9');
    assert.ok(plan.clearIds.includes('ohmT'));
    const v = afterPlan(plan, OHM_DEFAULTS);
    const out = solveOhm(v);
    near(num(out.text, '$\\tau = RC$ '), 0.33, 1e-9, 'tau');
    near(num(out.text, '\\ln(1 - V_C/\\varepsilon)$ '), 0.36254, 1e-5, 't');
    near(num(out.text, 'C\\,V_C(t)$ '), 1.32e-6, 1e-10, 'Q');
    near(num(out.text, 'V_C(t)^2$ '), 3.96e-6, 1e-10, 'U');
    near(num(out.text, '(1 - e^{-2t/RC})$ '), 7.92e-6, 1e-10, 'dissipated');
    near(num(out.text, 'C\\varepsilon^2(1 - e^{-t/RC})$ '), 1.188e-5, 1e-9, 'delivered');

    // Non-physical input: V_C >= ε when charging, V_C > V0 or <= 0 when discharging, negative t, R or C <= 0
    assert.match(solveOhm({ ...v, ohmVc: '9' }).text, /0 ≤ V_C < ε/);
    assert.equal(solveOhm({ ...v, ohmVc: '12' }).cls, 'out-box err');
    assert.equal(solveOhm({ ...v, ohmMode: 'discharge', ohmVc: '0' }).cls, 'out-box err');
    assert.equal(solveOhm({ ...v, ohmMode: 'discharge', ohmVc: '10' }).cls, 'out-box err');
    assert.equal(solveOhm({ ...v, ohmVc: '', ohmT: '-1' }).cls, 'out-box err');
    assert.equal(solveOhm({ ...v, ohmC: '0' }).cls, 'out-box err');
    assert.doesNotMatch(solveOhm({ ...v, ohmVc: '', ohmT: '' }).text, /NaN|—/);
  });

  test('RC: two voltages split into V0 and target; "90% of the emf" target; ms time unit; DC questions keep Ohm mode', () => {
    // python3: t = 470e-6*22e3*ln(9/3) = 11.3597 s; EN: tau = 0.047 s, V_C(30 ms) = 12(1 - e^(-0.03/0.047)) = 5.6617 V
    const pDis = QRP.planPrefill('A 470 µF capacitor charged to 9.0 V discharges through a 22 kΩ resistor. How long until the voltage has dropped to 3.0 V?', BY_KEY.get('ohmOut'));
    const fmD = fillMap(pDis);
    assert.equal(fmD.get('ohmV').numValue, 9);
    assert.equal(fmD.get('ohmVc').numValue, 3);
    near(num(solveOhm(afterPlan(pDis, OHM_DEFAULTS)).text, '\\ln(V_0/V_C)$ '), 11.3597, 1e-3, 't');

    const pMs = QRP.planPrefill('An RC circuit with R = 10 kΩ and C = 4.7 µF is connected to a 12 V battery at t = 0. Find the voltage across the capacitor after 30 ms.', BY_KEY.get('ohmOut'));
    const fmMs = fillMap(pMs);
    assert.equal(fmMs.get('ohmT').numValue, 30);
    assert.equal(fmMs.get('ohmT').unitSelectVal, '1e-3');
    near(num(solveOhm(afterPlan(pMs, OHM_DEFAULTS)).text, '(1 - e^{-t/RC})$ '), 5.6617, 1e-4, 'V_C(30 ms)');

    const pPct = QRP.planPrefill('A capacitor of 100 µF is charged through 5 kΩ by a 6 V source. How long does it take to reach 90% of the emf?', BY_KEY.get('ohmOut'));
    assert.equal(fillMap(pPct).get('ohmVc').numValue, 5.4);

    const pDc = QRP.planPrefill('A 12 V battery drives 3 A through a resistor. Find the power.', BY_KEY.get('ohmOut'));
    assert.equal(selMap(pDc).has('ohmMode'), false);
    assert.equal(pDc.fills.some(f => ['ohmC', 'ohmT', 'ohmVc'].includes(f.id)), false);
    const outDc = solveOhm(afterPlan(pDc, OHM_DEFAULTS));
    near(num(outDc.text, 'Power $P$ '), 36, 1e-9, 'P');
  });

  const BNK_DEFAULTS = { bnkR: '100', bnkAng: '15', bnkV: '', bnkVu: '1', bnkMu: '0.3' };
  const solveBnk = v => runCard(['src/js/modules/03-forces.js'], v, 'calcBanked()', 'bnkOut');

  test('banked curve (DA): "Friktionen ... er nul" -> mu_s = 0, stale angle cleared, theta = 26.984° for 72 km/h on R = 80 m', () => {
    // python3: theta = atan((72/3.6)^2 / (80*9.82)) = 26.9836°
    const q = 'En bil kører gennem et doseret sving med radius 80 m. Friktionen mellem dæk og vej er nul. Hvilken hældningsvinkel skal svinget have, hvis bilen kører 72 km/h?';
    const plan = QRP.planPrefill(q, BY_KEY.get('bnkOut'));
    const fm = fillMap(plan);
    assert.equal(fm.get('bnkMu').numValue, 0);
    assert.equal(fm.get('bnkR').numValue, 80);
    assert.equal(fm.get('bnkV').numValue, 72);
    assert.equal(fm.get('bnkV').unitSelectId, 'bnkVu');
    assert.ok(plan.clearIds.includes('bnkAng'), 'demo angle 15° must be cleared so the solver finds θ');
    const out = solveBnk(afterPlan(plan, BNK_DEFAULTS));
    near(num(out.text, '(ideal for $v_{\\text{ideal}}$) '), 26.984, 5e-3, 'theta');
    assert.doesNotMatch(out.text, /v_{\\max}/);
  });

  test('rolling sphere: energies in joules, K_rot = 2/7 of Mgh = 7.014 J', () => {
    const q = 'A homogeneous solid sphere of mass 2.0 kg and radius 0.10 m is released from rest at the top of a rough incline with angle 30° to the horizontal. It rolls without slipping a distance of 2.5 m along the incline. Use g = 9.82 m/s². What is the sphere\'s kinetic energy of rotation about its centre of mass after it has rolled this distance?';
    const plan = QRP.planPrefill(q, BY_KEY.get('rollOut'));
    const v = afterPlan(plan, { rollC: '0.5', rollAng: '20', rollH: '1', rollM: '1', rollR: '0.05' });
    assert.equal(v.rollC, '0.4');
    const out = runCard(['src/js/modules/06-rotation.js'], v, 'calcRolling()', 'rollOut');
    near(num(out.text, 'Mgh$ at bottom '), 24.55, 0.01, 'K_total');
    near(num(out.text, 'Mv^2$ '), 17.536, 0.01, 'K_trans');
    near(num(out.text, 'I\\omega^2$ '), 7.014, 0.01, 'K_rot');
  });

  test('banked curve: frictionless / no friction / friktionsfri / uden friktion / negligible friction -> mu_s = 0; explicit mu kept', () => {
    // python3: v = sqrt(50*9.82*tan 20°) = 13.368 m/s; v_max(R=200, 10°, mu=0.4) = 34.897 m/s
    for (const q of [
      'Et doseret sving har radius 50 m og hældningen 20°. Se bort fra friktion. Hvor hurtigt skal bilen køre?',
      'Et doseret sving har radius 50 m og hældningen 20°. Vejen er friktionsfri. Hvor hurtigt skal bilen køre?',
      'Et doseret sving har radius 50 m og hældningen 20°, og der er ingen friktion.',
      'Et doseret sving har radius 50 m og hældningen 20°. Bilen kører uden friktion.',
      'A frictionless curve of radius 50 m is banked at 20°. Find the speed.',
      'A curve of radius 50 m is banked at 20°. There is no friction. Find the speed.',
      'A curve of radius 50 m is banked at 20°. Friction is negligible. Find the speed.',
    ]) {
      const plan = QRP.planPrefill(q, BY_KEY.get('bnkOut'));
      assert.equal(fillMap(plan).get('bnkMu')?.numValue, 0, q);
      assert.ok(plan.clearIds.includes('bnkV'), q);
      near(num(solveBnk(afterPlan(plan, BNK_DEFAULTS)).text, '$v_{\\text{ideal}}$ '), 13.368, 1e-3, q);
    }
    const pMu = QRP.planPrefill('A curve of radius 200 m is banked at 10°. The coefficient of static friction is 0.40. Find the maximum speed.', BY_KEY.get('bnkOut'));
    assert.equal(fillMap(pMu).get('bnkMu').numValue, 0.4);
    near(num(solveBnk(afterPlan(pMu, BNK_DEFAULTS)).text, '(with $\\mu_s$) '), 34.897, 1e-3, 'v_max');
    const pDa = QRP.planPrefill('Friktionskoefficienten er 0,3 og svinget har radius 100 m og hældning 12°.', BY_KEY.get('bnkOut'));
    assert.equal(fillMap(pDa).get('bnkMu').numValue, 0.3);
    // "friktionen er 0,3" is a coefficient, not zero friction
    assert.equal(QRP.extractQuantities('Friktionen er 0,3 i svinget.').some(x => x.implicit && x.dim === 'mu'), false);
  });
});

test.describe('prefill: KaTeX-rendered labels', () => {
  test('zero-width spaces in rendered labels keep T_hot / T_cold roles (Carnot temps not swapped)', () => {
    const f = QRP.classifyField({ id: 'engTh', type: 'number', label: 'Thot\u200b °C or K', units: ['°C or K'], unitOptions: [], defaultVal: '23' });
    assert.ok(f.roles.has('hot'));
    const c = QRP.classifyField({ id: 'engTc', type: 'number', label: 'Tcold\u200b °C or K', units: ['°C or K'], unitOptions: [], defaultVal: '-18' });
    assert.ok(c.roles.has('cold'));
    const t2 = QRP.classifyField({ id: 'x', type: 'number', label: 'T2\u200b', units: [], unitOptions: [], defaultVal: '22' });
    assert.equal(t2.dim, 'temp');
  });
});
