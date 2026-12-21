// ---------- MODULE 09: GRAVITATION & ORBITS ----------
function applyGravPreset() {
  const b = $('grBody').value;
  const map = { earth: [5.9722e24, 6.371e6], sun: [1.9885e30, 6.957e8], moon: [7.342e22, 1.7374e6], mars: [6.417e23, 3.3895e6], jupiter: [1.898e27, 6.9911e7] };
  $('grM').value = map[b][0]; $('grR').value = map[b][1];
  calcGrav();
}
function calcGrav() {
  const M = num('grM'), R = num('grR'), m = num('grSatM');
  const Traw = num('grT'), Tin = isNum(Traw) ? Traw * parseFloat($('grTu')?.value || '1') : NaN;
  if (!isNum(M) || M <= 0 || !isNum(R) || R <= 0) { setOut('grOut', 'Enter positive central mass M and body radius R.', 'err'); return; }
  if (isNum(Traw) && Traw <= 0) { setOut('grOut', 'Orbital period T must be positive.', 'err'); return; }
  // A given period fixes the orbit radius (Kepler 3): r = (GMT²/4π²)^(1/3), h = r − R
  const h = isNum(Tin) ? Math.cbrt(PHYS.G * M * Tin * Tin / (4 * Math.PI * Math.PI)) - R : (num('grH') || 0);
  if (isNum(Tin) && h < 0) { setOut('grOut', `A period of ${fmt(Tin, 4)} s needs r = ${fmt(h + R, 4)} m, inside the body (R = ${fmt(R, 4)} m).`, 'err'); return; }
  if (h < 0) { setOut('grOut', 'Altitude h must be ≥ 0: these formulas hold outside the body only (inside a uniform body g = GMr/R³).', 'err'); return; }
  const r = R + h;
  const gSurf = PHYS.G * M / (R * R);
  const gAlt = PHYS.G * M / (r * r);
  const Fg = m * gAlt;
  const vEsc = Math.sqrt(2 * PHYS.G * M / R);
  const vOrb = Math.sqrt(PHYS.G * M / r);
  const T = 2 * Math.PI * Math.pow(r, 1.5) / Math.sqrt(PHYS.G * M);
  const U = -PHYS.G * M * m / r, K = 0.5 * m * vOrb * vOrb, Etot = K + U;
  const Rs = 2 * PHYS.G * M / (PHYS.c * PHYS.c);
  const fromT = isNum(Tin) ? [['Altitude $h = r - R$ from $T$', `${fmt(h, 5)} m (${fmt(h / 1e3, 4)} km), r = ${fmt(r, 5)} m`, true]] : [];
  setOut('grOut', resGrid([
    ...fromT,
    ['Surface $g$ / Orbit $g(r)$', `${fmt(gSurf, 4)} / ${fmt(gAlt, 4)} m/s²`],
    ['Escape Speed $v_{\\text{esc}}$ (from $R$)', `${fmt(vEsc, 5)} m/s (${fmt(vEsc / 1e3, 4)} km/s)`, true],
    ['Circular Orbit Speed $v_{\\text{orb}}$', `${fmt(vOrb, 5)} m/s (${fmt(vOrb / 1e3, 4)} km/s)`, true],
    ['Orbital Period $T$', `${fmt(T, 5)} s (${fmt(T / 60, 4)} min = ${fmt(T / 3600, 4)} h)`, true],
    ['Gravity Force $F_G$', `${fmt(Fg, 4)} N`],
    ['$K$ / $U$ / $E_{\\text{tot}}$', `${fmt(K, 3)} / ${fmt(U, 3)} / ${fmt(Etot, 3)} J`],
    ['Schwarzschild Radius $R_S$', `${fmt(Rs, 4)} m`]
  ]), 'ok');
}

// the ellipse card has its own central body; a typed mass switches it to "custom" (no radius, so no altitude)
const ELL_BODIES = { earth: [5.9722e24, 6.371e6], sun: [1.9885e30, 6.957e8] };
function applyEllBody() {
  const body = ELL_BODIES[$('ellBody').value];
  if (body) $('ellM').value = body[0];
  calcElliptical();
}
function calcElliptical() {
  const M = num('ellM'), rp = num('ellRp'), ra = num('ellRa');
  const Traw = num('ellT'), Tu = $('ellTu') ? parseFloat($('ellTu').value) : 1;
  const Ttarget = isNum(Traw) ? Traw * Tu : NaN;
  if (![M, rp, ra].every(isNum) || M <= 0 || rp <= 0 || ra <= 0 || rp > ra) {
    setOut('ellOut', 'Enter positive $M$, $r_p$, $r_a$ with $r_p \\le r_a$.', 'err');
    return;
  }
  const a = 0.5 * (rp + ra);
  const cFoc = 0.5 * (ra - rp);
  const ecc = cFoc / a;
  const vp = Math.sqrt(PHYS.G * M * (2 / rp - 1 / a));
  const va = Math.sqrt(PHYS.G * M * (2 / ra - 1 / a));
  const Tell = 2 * Math.PI * Math.pow(a, 1.5) / Math.sqrt(PHYS.G * M);
  const rFromT = (isNum(Ttarget) && Ttarget > 0) ? Math.cbrt(PHYS.G * M * Ttarget * Ttarget / (4 * Math.PI * Math.PI)) : NaN;
  const R = ELL_BODIES[$('ellBody').value]?.[1];
  const alt = rFromT > R ? `, alt ${fmt((rFromT - R) / 1e3, 4)} km` : '';
  setOut('ellOut', resGrid([
    ['Central Mass $M$ used', `${fmt(M, 5)} kg`],
    ['Semi-major $a$ / Eccentricity $e$', `${fmt(a, 4)} m | e = ${fmt(ecc, 4)}`],
    ['Perigee Speed $v_p$ (FASTEST!)', `${fmt(vp, 5)} m/s`, true],
    ['Apogee Speed $v_a$ (SLOWEST)', `${fmt(va, 5)} m/s`],
    ['Speed Ratio $v_p / v_a = r_a / r_p$', `${fmt(vp / va, 4)}`],
    ['Elliptical Period $T$', `${fmt(Tell / 3600, 4)} h (${fmt(Tell, 4)} s)`],
    ['Radius for Target $T$ (Kepler 3)', isNum(rFromT) ? `${fmt(rFromT, 5)} m (${fmt(rFromT / 1e3, 4)} km${alt})` : '—', true]
  ]), 'ok');

  const b = a * Math.sqrt(1 - ecc * ecc);
  const pts = [];
  for (let i = 0; i <= 100; i++) {
    const th = 2 * Math.PI * i / 100;
    pts.push([a * Math.cos(th), b * Math.sin(th)]);
  }
  drawPlot('ellCanvas', [{
    name: 'Elliptical Orbit', pts,
    labels: [[cFoc, 0, 'Occupied Focus (Fastest nearby!)'], [a, 0, 'Perigee'], [-a, 0, 'Apogee']]
  }], { xlabel: 'x (m)', ylabel: 'y (m)' });
}

function calcOrbInv() {
  const G = PHYS.G, AU = 1.495978707e11;
  const mRaw = num('oiM');
  const rRaw = num('oiR'), rU = parseFloat($('oiRu').value);
  const vRaw = num('oiV'), vU = parseFloat($('oiVu').value);
  const tRaw = num('oiT'), tU = parseFloat($('oiTu').value);
  const gRaw = num('oiG');

  let M = isNum(mRaw) ? mRaw : NaN;
  let r = isNum(rRaw) ? rRaw * rU : NaN;
  let v = isNum(vRaw) ? vRaw * vU : NaN;
  let T = isNum(tRaw) ? tRaw * tU : NaN;
  let g = isNum(gRaw) ? gRaw : NaN;

  const given = [M, r, v, T, g].filter(isNum);
  if (given.length !== 2) {
    setOut('oiOut', 'Enter EXACTLY TWO of (M, r, v_orb, T, g) and leave the other 3 blank.', 'err');
    return;
  }
  if (given.some(x => x <= 0)) {
    setOut('oiOut', 'All entered orbital quantities must be strictly positive.', 'err');
    return;
  }

  // All 10 pairs of 2 from (M, r, v, T, g) uniquely determine the circular orbit
  if (isNum(M) && isNum(r)) {
    v = Math.sqrt(G * M / r); T = 2 * Math.PI * r / v; g = G * M / (r * r);
  } else if (isNum(M) && isNum(v)) {
    r = G * M / (v * v); T = 2 * Math.PI * r / v; g = v * v / r;
  } else if (isNum(M) && isNum(T)) {
    r = Math.cbrt(G * M * T * T / (4 * Math.PI * Math.PI)); v = 2 * Math.PI * r / T; g = G * M / (r * r);
  } else if (isNum(M) && isNum(g)) {
    r = Math.sqrt(G * M / g); v = Math.sqrt(g * r); T = 2 * Math.PI * r / v;
  } else if (isNum(r) && isNum(v)) {
    M = v * v * r / G; T = 2 * Math.PI * r / v; g = v * v / r;
  } else if (isNum(r) && isNum(T)) {
    v = 2 * Math.PI * r / T; M = v * v * r / G; g = v * v / r;
  } else if (isNum(r) && isNum(g)) {
    M = g * r * r / G; v = Math.sqrt(g * r); T = 2 * Math.PI * r / v;
  } else if (isNum(v) && isNum(T)) {
    r = v * T / (2 * Math.PI); M = v * v * r / G; g = v * v / r;
  } else if (isNum(v) && isNum(g)) {
    r = v * v / g; M = v * v * r / G; T = 2 * Math.PI * r / v;
  } else if (isNum(T) && isNum(g)) {
    r = g * T * T / (4 * Math.PI * Math.PI); v = 2 * Math.PI * r / T; M = g * r * r / G;
  }

  const vEsc = Math.SQRT2 * v;
  setOut('oiOut', resGrid([
    ['Central Mass $M$', `${fmt(M, 5)} kg`, !isNum(mRaw)],
    ['Orbital Radius $r$', `${fmt(r / 1e3, 5)} km (${fmt(r, 4)} m = ${fmt(r / AU, 4)} AU)`, !isNum(rRaw)],
    ['Orbital Speed $v_{\\text{orb}}$', `${fmt(v, 5)} m/s (${fmt(v / 1e3, 4)} km/s)`, !isNum(vRaw)],
    ['Orbital Period $T$', `${fmt(T, 5)} s (${fmt(T / 3600, 4)} h = ${fmt(T / 86400, 4)} d = ${fmt(T / 31557600, 4)} yr)`, !isNum(tRaw)],
    ['Gravity $g(r) = GM/r^2$', `${fmt(g, 5)} m/s²`, !isNum(gRaw)],
    ['Escape Speed at $r$ ($\\sqrt{2}\\,v_{\\text{orb}}$)', `${fmt(vEsc, 5)} m/s (${fmt(vEsc / 1e3, 4)} km/s)`]
  ]), 'ok');
}
function clearOrbInv() {
  clearInputs(['oiM', 'oiR', 'oiV', 'oiT', 'oiG']);
  setOut('oiOut', 'Cleared — enter any 2 of (M, r, v_orb, T, g).', 'warn');
}
function presetTrainQ10() {
  clearInputs(['oiR', 'oiV', 'oiG']);
  $('oiM').value = '2.43e29';
  $('oiT').value = '1039'; $('oiTu').value = '86400';
  $('oiRu').value = '1e3';
  calcOrbInv();
}
function presetOiGeo() {
  clearInputs(['oiR', 'oiV', 'oiG']);
  $('oiM').value = '5.9722e24';
  $('oiT').value = '86164'; $('oiTu').value = '1';
  $('oiRu').value = '1e3';
  calcOrbInv();
}

function calcGravEnergy() {
  const G = PHYS.G;
  const M = num('geM'), R = num('geR'), m = num('geSatM');
  if (!isNum(M) || M <= 0) { setOut('geOut', 'Central mass M must be > 0.', 'err'); return; }
  if (!(isNum(R) && R > 0) && [['geR1', 'geR1u'], ['geR2', 'geR2u']].some(([id, uid]) => isNum(num(id)) && $(uid).value === 'R')) {
    setOut('geOut', 'A radius is given in units of R_body: enter the body radius R > 0 (or change that unit to km or m).', 'err');
    return;
  }
  const parseR = (id, uid) => {
    const raw = num(id); if (!isNum(raw)) return NaN;
    const u = $(uid).value;
    if (u === 'R') return raw * R;
    return raw * parseFloat(u);
  };
  let r1 = parseR('geR1', 'geR1u');
  let r2 = parseR('geR2', 'geR2u');
  const v1Raw = num('geV1'), v1U = parseFloat($('geV1u').value);
  const v2Raw = num('geV2'), v2U = parseFloat($('geV2u').value);
  let v1 = isNum(v1Raw) ? v1Raw * v1U : NaN;
  let v2 = isNum(v2Raw) ? v2Raw * v2U : NaN;

  const blanks = [r1, v1, r2, v2].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('geOut', 'Leave EXACTLY ONE of (r₁, v₁, r₂, v₂) blank to solve (and set R > 0 if using R_body).', 'err');
    return;
  }
  if ((isNum(r1) && r1 <= 0) || (isNum(r2) && r2 <= 0)) { setOut('geOut', 'Radii r₁, r₂ must be > 0.', 'err'); return; }
  if ((isNum(v1) && v1 < 0) || (isNum(v2) && v2 < 0)) { setOut('geOut', 'Speeds v₁, v₂ must be ≥ 0.', 'err'); return; }

  const mu = G * M;
  let solvedName = '', solvedDisp = '', solvedR = NaN;
  if (!isNum(v2)) {
    const v2sq = v1 * v1 + 2 * mu * (1 / r2 - 1 / r1);
    if (v2sq < 0) {
      const invRmax = 1 / r1 - (v1 * v1) / (2 * mu);
      const rmax = 1 / invRmax;
      setOut('geOut', `Object does not reach r₂! Turning point (v=0) is r_max = ${fmt(rmax / 1e3, 5)} km` + (isNum(R) && R > 0 ? ` (${fmt(rmax / R, 4)} R_body, alt ${fmt((rmax - R) / 1e3, 4)} km)` : '') + '.', 'warn');
      return;
    }
    v2 = Math.sqrt(v2sq);
    solvedName = 'Final Speed $v_2$'; solvedDisp = `${fmt(v2, 5)} m/s (${fmt(v2 / 1e3, 4)} km/s)`;
  } else if (!isNum(v1)) {
    const v1sq = v2 * v2 + 2 * mu * (1 / r1 - 1 / r2);
    if (v1sq < 0) { setOut('geOut', 'No real v₁ exists (target energy is lower than gravitational potential at r₁).', 'err'); return; }
    v1 = Math.sqrt(v1sq);
    solvedName = 'Required Launch Speed $v_1$'; solvedDisp = `${fmt(v1, 5)} m/s (${fmt(v1 / 1e3, 4)} km/s)`;
  } else if (!isNum(r2)) {
    const invR2 = 1 / r1 + (v2 * v2 - v1 * v1) / (2 * mu);
    if (invR2 <= 0) {
      const vInf = Math.sqrt(Math.max(0, v1 * v1 - 2 * mu / r1));
      setOut('geOut', `Object escapes to infinity (v₁ ≥ v_esc(r₁) = ${fmt(Math.sqrt(2 * mu / r1) / 1e3, 4)} km/s)! Residual speed at ∞: v_∞ = ${fmt(vInf / 1e3, 4)} km/s.`, 'warn');
      return;
    }
    r2 = solvedR = 1 / invR2;
    const altTxt = (isNum(R) && R > 0) ? ` (${fmt(r2 / R, 4)} R_body, alt ${fmt((r2 - R) / 1e3, 4)} km)` : '';
    solvedName = 'Final Radius $r_2$'; solvedDisp = `${fmt(r2 / 1e3, 5)} km${altTxt}`;
  } else if (!isNum(r1)) {
    const invR1 = 1 / r2 + (v1 * v1 - v2 * v2) / (2 * mu);
    if (invR1 <= 0) { setOut('geOut', 'No finite r₁ exists for the given (v₁, r₂, v₂).', 'err'); return; }
    r1 = solvedR = 1 / invR1;
    const altTxt = (isNum(R) && R > 0) ? ` (${fmt(r1 / R, 4)} R_body, alt ${fmt((r1 - R) / 1e3, 4)} km)` : '';
    solvedName = 'Initial Radius $r_1$'; solvedDisp = `${fmt(r1 / 1e3, 5)} km${altTxt}`;
  }

  const dU_per_kg = -mu * (1 / r2 - 1 / r1);
  const dEorb_per_kg = -0.5 * mu * (1 / r2 - 1 / r1);
  const hasM = isNum(m) && m > 0;
  const items = [
    [solvedName, solvedDisp, true],
    ['Exact $\\Delta U = -GMm(\\frac{1}{r_2} - \\frac{1}{r_1})$', hasM ? `${fmt(m * dU_per_kg, 5)} J (${fmt(m * dU_per_kg / 1e6, 4)} MJ)` : `${fmt(dU_per_kg, 5)} J/kg`],
    ['Escape Speed at $r_1$ / $r_2$', `${fmt(Math.sqrt(2 * mu / r1) / 1e3, 4)} / ${fmt(Math.sqrt(2 * mu / r2) / 1e3, 4)} km/s`],
    ['Circular Orbit Transfer $\\Delta E_{\\text{orb}}$', hasM ? `${fmt(m * dEorb_per_kg, 5)} J (${fmt(m * dEorb_per_kg / 1e6, 4)} MJ)` : `${fmt(dEorb_per_kg, 5)} J/kg`]
  ];
  if (isNum(R) && R > 0) {
    const g0 = mu / (R * R);
    const flatApprox = g0 * (r2 - r1);
    items.push(['Flat-Earth $mg\\Delta r$ vs Exact $\\Delta U$', hasM ? `${fmt(m * flatApprox / 1e6, 4)} MJ vs ${fmt(m * dU_per_kg / 1e6, 4)} MJ` : `${fmt(flatApprox / 1e6, 4)} vs ${fmt(dU_per_kg / 1e6, 4)} MJ/kg`]);
  }
  const buried = isNum(R) && R > 0 && solvedR < R * (1 - 1e-6);
  if (buried) items.splice(1, 0, ['⚠ Below the surface', `The solved radius is inside the body (r = ${fmt(solvedR / R, 4)} R_body): not physical, since U = −GMm/r holds only outside. Check the inputs.`, true]);
  setOut('geOut', resGrid(items), buried ? 'warn' : 'ok');
}
function presetGeMaxH() {
  $('geM').value = '5.9722e24'; $('geR').value = '6.371e6'; $('geSatM').value = '1000';
  $('geR1').value = '1'; $('geR1u').value = 'R';
  $('geV1').value = '8'; $('geV1u').value = '1e3';
  $('geR2').value = ''; $('geR2u').value = 'R';
  $('geV2').value = '0'; $('geV2u').value = '1e3';
  calcGravEnergy();
}
function presetGeFall() {
  $('geM').value = '5.9722e24'; $('geR').value = '6.371e6'; $('geSatM').value = '1000';
  $('geR1').value = '2'; $('geR1u').value = 'R';
  $('geV1').value = '0'; $('geV1u').value = '1e3';
  $('geR2').value = '1'; $('geR2u').value = 'R';
  $('geV2').value = ''; $('geV2u').value = '1e3';
  calcGravEnergy();
}

