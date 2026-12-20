// ---------- MODULE 07: THERMODYNAMICS I ----------
function calcIdealGas() {
  const pRaw = num('igP'), pU = parseFloat($('igPu').value);
  const vRaw = num('igV'), vU = parseFloat($('igVu').value);
  const nRaw = num('igN'), nU = $('igNu').value;
  const tRaw = num('igT'), tU = $('igTu').value;
  let p = isNum(pRaw) ? pRaw * pU : NaN;
  let V = isNum(vRaw) ? vRaw * vU : NaN;
  let n = isNum(nRaw) ? (nU === 'mol' ? nRaw : nRaw / PHYS.NA) : NaN;
  let T = isNum(tRaw) ? (tU === 'K' ? tRaw : tRaw + 273.15) : NaN;
  const blanks = [p, V, n, T].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('igOut', 'Leave EXACTLY ONE of (p, V, n, T) blank to solve.', 'err'); return; }
  if (!isNum(p)) p = n * PHYS.R * T / V;
  else if (!isNum(V)) V = n * PHYS.R * T / p;
  else if (!isNum(n)) n = p * V / (PHYS.R * T);
  else if (!isNum(T)) T = p * V / (n * PHYS.R);
  setOut('igOut', resGrid([
    ['Pressure $p$', `${fmt(p)} Pa (${fmt(p / PHYS.atm, 4)} atm)`, !isNum(pRaw)],
    ['Volume $V$', `${fmt(V)} m³ (${fmt(V * 1e3, 4)} L)`, !isNum(vRaw)],
    ['Amount $n$ / $N$', `${fmt(n, 5)} mol (${fmt(n * PHYS.NA, 4)} molec.)`, !isNum(nRaw)],
    ['Temperature $T$', `${fmt(T, 5)} K (${fmt(T - 273.15, 4)} °C)`, !isNum(tRaw)]
  ]), 'ok');
}
function presetQ12() {
  $('igP').value = '1.35'; $('igPu').value = '101325';
  $('igV').value = '3.20'; $('igVu').value = '1e-3';
  $('igN').value = '0.0200'; $('igNu').value = 'mol';
  $('igT').value = ''; $('igTu').value = 'K';
  calcIdealGas();
}

function calcCombinedGas() {
  let p1 = num('cgP1'), V1 = num('cgV1'), T1c = num('cgT1');
  let p2 = num('cgP2'), V2 = num('cgV2'), T2c = num('cgT2');
  let T1 = isNum(T1c) ? T1c + 273.15 : NaN;
  let T2 = isNum(T2c) ? T2c + 273.15 : NaN;
  const blanks = [p1, V1, T1, p2, V2, T2].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('cgOut', 'Leave EXACTLY ONE of (p₁, V₁, T₁, p₂, V₂, T₂) blank to solve.', 'err'); return; }
  let solvedName = '', solvedVal = '';
  if (!isNum(p2)) { p2 = p1 * (V1 / V2) * (T2 / T1); solvedName = 'Final Pressure $p_2$'; solvedVal = `${fmt(p2, 5)} (same unit as p₁)`; }
  else if (!isNum(V2)) { V2 = V1 * (p1 / p2) * (T2 / T1); solvedName = 'Final Volume $V_2$'; solvedVal = `${fmt(V2, 5)} (same unit as V₁)`; }
  else if (!isNum(T2)) { T2 = T1 * (p2 * V2) / (p1 * V1); solvedName = 'Final Temp $T_2$'; solvedVal = `${fmt(T2, 5)} K (${fmt(T2 - 273.15, 4)} °C)`; }
  else if (!isNum(p1)) { p1 = p2 * (V2 / V1) * (T1 / T2); solvedName = 'Initial Pressure $p_1$'; solvedVal = `${fmt(p1, 5)} (same unit as p₂)`; }
  else if (!isNum(V1)) { V1 = V2 * (p2 / p1) * (T1 / T2); solvedName = 'Initial Volume $V_1$'; solvedVal = `${fmt(V1, 5)} (same unit as V₂)`; }
  else if (!isNum(T1)) { T1 = T2 * (p1 * V1) / (p2 * V2); solvedName = 'Initial Temp $T_1$'; solvedVal = `${fmt(T1, 5)} K (${fmt(T1 - 273.15, 4)} °C)`; }
  setOut('cgOut', resGrid([
    [solvedName, solvedVal, true],
    ['Kelvin Temps $T_1 \\to T_2$', `${fmt(T1, 5)} K → ${fmt(T2, 5)} K`],
    ['Ratios $(V_1/V_2)$ & $(T_2/T_1)$', `${fmt(V1 / V2, 4)} × ${fmt(T2 / T1, 4)} = ${fmt((V1 / V2) * (T2 / T1), 5)}`]
  ]), 'ok');
}
function preset2025Q11() {
  $('cgP1').value = '1.0'; $('cgV1').value = '250'; $('cgT1').value = '10';
  $('cgP2').value = ''; $('cgV2').value = '350'; $('cgT2').value = '22';
  calcCombinedGas();
}

function calcKineticGas() {
  const T = num('ktT'), M_g = num('ktM'), d = parseFloat($('ktD').value);
  const M = M_g * 1e-3; // kg/mol
  const vmp = Math.sqrt(2 * PHYS.R * T / M);
  const vav = Math.sqrt(8 * PHYS.R * T / (Math.PI * M));
  const vrms = Math.sqrt(3 * PHYS.R * T / M);
  const Kavg = 1.5 * PHYS.kB * T;
  const CV = 0.5 * d * PHYS.R, CP = CV + PHYS.R, gamma = CP / CV;
  setOut('ktOut', resGrid([
    ['$v_{\\text{mp}}$ / $v_{\\text{av}}$ / $v_{\\text{rms}}$', `${fmt(vmp, 4)} / ${fmt(vav, 4)} / ${fmt(vrms, 4)} m/s`, true],
    ['Mean Trans. KE ($\\frac{3}{2} k_B T$)', `${fmt(Kavg, 4)} J (${fmt(Kavg / PHYS.e, 4)} eV)`],
    ['$C_V$ / $C_P$', `${fmt(CV, 4)} / ${fmt(CP, 4)} J/(mol·K)`],
    ['Adiabatic Index $\\gamma = C_P/C_V$', `${fmt(gamma, 4)}`, true]
  ]), 'ok');
}

function calcWaterHeating() {
  const m = num('calM'), T1 = num('calT1'), T2 = num('calT2');
  const P = num('calP') || 1000;
  const cop = isNum(num('calCop')) && num('calCop') > 0 ? num('calCop') : 1;
  const phase = $('calPhase') ? $('calPhase').value : 'auto';
  if (![m, T1, T2].every(isNum) || m <= 0) { setOut('calOut', 'Enter valid m, T₁, T₂.', 'err'); return; }
  const cIce = 2100, Lf = 334000, cW = 4186, Lv = 2256000, cS = 2010;
  const dir = T2 >= T1 ? 1 : -1;
  const lo = Math.min(T1, T2), hi = Math.max(T1, T2);
  let Q_ice = 0, Q_melt = 0, Q_liq = 0, Q_boil = 0, Q_stm = 0;
  if (lo < 0) Q_ice = m * cIce * (Math.min(hi, 0) - lo);
  if ((lo < 0 && hi > 0) || (phase === 'freeze' && lo <= 0 && hi >= 0)) Q_melt = m * Lf;
  if (lo < 100 && hi > 0) Q_liq = m * cW * (Math.min(hi, 100) - Math.max(lo, 0));
  if ((lo < 100 && hi > 100) || (phase === 'boil' && lo <= 100 && hi >= 100)) Q_boil = m * Lv;
  if (hi > 100) Q_stm = m * cS * (hi - Math.max(lo, 100));
  const Qtot = dir * (Q_ice + Q_melt + Q_liq + Q_boil + Q_stm);
  const Qdot = P * cop;
  const time = Math.abs(Qtot) / Qdot;
  setOut('calOut', resGrid([
    ['Total Heat $Q$ ($|Q|$)', `${fmt(Qtot / 1e3, 5)} kJ (${fmt(Math.abs(Qtot) / 1e6, 4)} MJ)`, true],
    [`Heat Rate $\\dot{Q} = P \\cdot \\text{COP}$ (${P}×${cop})`, `${fmt(Qdot, 5)} W`],
    ['Required Time $t = |Q| / \\dot{Q}$', `${fmt(time, 5)} s = ${fmt(time / 60, 4)} min`, true],
    ['Sensible Liquid / Latent Freeze (0°C)', `${fmt(dir * Q_liq / 1e3, 4)} / ${fmt(dir * Q_melt / 1e3, 4)} kJ`],
    ['Ice / Boil (100°C) / Steam', `${fmt(dir * Q_ice / 1e3, 3)} / ${fmt(dir * Q_boil / 1e3, 3)} / ${fmt(dir * Q_stm / 1e3, 3)} kJ`]
  ]), 'ok');
}
function preset2025Q10() {
  $('calM').value = '1'; $('calT1').value = '20'; $('calT2').value = '0';
  $('calPhase').value = 'freeze'; $('calP').value = '150'; $('calCop').value = '2.50';
  calcWaterHeating();
}

function calcExpansion() {
  const L0 = num('expL0'), a = num('expA'), dT = num('expDT');
  const dL = a * L0 * dT, dA = 2 * a * L0 * dT, dV = 3 * a * L0 * dT;
  setOut('expOut', resGrid([
    ['Linear $\\Delta L$ ($L_f$)', `${fmt(dL)} (${fmt(L0 + dL, 6)})`, true],
    ['Area $\\Delta A$ (if $A_0=$ input)', `${fmt(dA)} (+${fmt(2 * a * dT * 100, 3)}%)`],
    ['Volume $\\Delta V$ ($\\beta = 3\\alpha$)', `${fmt(dV)} (+${fmt(3 * a * dT * 100, 3)}%)`]
  ]), 'ok');
}

function calcHeatTransfer() {
  const A = num('htA'), Th = num('htTh'), Tc = num('htTc'), k = num('htK'), d = num('htD'), e = num('htE');
  const Pcond = k * A * (Th - Tc) / d;
  const Prad = A * e * PHYS.sigma * Math.pow(Th, 4);
  const PradNet = A * e * PHYS.sigma * (Math.pow(Th, 4) - Math.pow(Tc, 4));
  const items = [
    ['Single-Layer Conduction $k_1 A \\Delta T / d_1$', `${fmt(Pcond)} W`, true],
    ['Emitted Radiation $A e \\sigma T_h^4$', `${fmt(Prad)} W`],
    ['Net Radiation $A e \\sigma (T_h^4 - T_c^4)$', `${fmt(PradNet)} W`, true]
  ];
  const k2raw = ($('htK2')?.value || '').trim();
  if (k2raw) {
    const parts = k2raw.split(/[,\s]+/).map(Number);
    if (parts.length >= 2 && isNum(parts[0]) && isNum(parts[1]) && parts[0] > 0 && parts[1] > 0) {
      const [k2, d2] = parts;
      const R1 = d / (k * A), R2 = d2 / (k2 * A);
      const Pser = (Th - Tc) / (R1 + R2);
      const Tj = Th - Pser * R1;
      items.push(['Series 2-Layer Heat Flow $P_{\\text{series}}$', `${fmt(Pser, 5)} W (R_th = ${fmt(R1 + R2, 4)} K/W)`, true]);
      items.push(['Junction Temperature $T_{\\text{junction}}$', `${fmt(Tj, 5)} K (${fmt(Tj - 273.15, 4)} °C)`, true]);
    }
  }
  setOut('htOut', resGrid(items), 'ok');
}

function calcGenCal() {
  const mRaw = num('gcM'), mU = parseFloat($('gcMu').value);
  const c = num('gcC'), Ti = num('gcTi'), Tf = num('gcTf');
  const L_kJ = num('gcL');
  const Lsign = $('gcLsign') ? parseFloat($('gcLsign').value) : 1;
  const L = isNum(L_kJ) ? (L_kJ < 0 ? L_kJ : Lsign * L_kJ) * 1e3 : 0; // J/kg (honors explicit minus or selector)
  const qRaw = num('gcQ'), qU = parseFloat($('gcQu').value);

  let m = isNum(mRaw) ? mRaw * mU : NaN;
  let Q = isNum(qRaw) ? qRaw * qU : NaN;

  const blanks = [m, c, Ti, Tf, Q].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('gcOut', 'Leave EXACTLY ONE of (m, c, T_i, T_f, Q) blank to solve.', 'err');
    return;
  }

  let solvedC = c, solvedTi = Ti, solvedTf = Tf;
  if (!isNum(Q)) {
    if (m <= 0 || c <= 0) { setOut('gcOut', 'Mass m and specific heat c must be > 0.', 'err'); return; }
    Q = m * c * (Tf - Ti) + m * L;
  } else if (!isNum(m)) {
    const denom = c * (Tf - Ti) + L;
    if (Math.abs(denom) < 1e-12) { setOut('gcOut', 'Cannot solve for m when c·ΔT + L = 0.', 'err'); return; }
    m = Q / denom;
    if (m <= 0) { setOut('gcOut', `Solved mass m = ${fmt(m, 4)} kg ≤ 0 — check sign of Q, ΔT, or L.`, 'err'); return; }
  } else if (!isNum(c)) {
    if (m <= 0 || Math.abs(Tf - Ti) < 1e-12) { setOut('gcOut', 'Need m > 0 and T_f ≠ T_i to solve for specific heat c.', 'err'); return; }
    solvedC = (Q - m * L) / (m * (Tf - Ti));
    if (solvedC <= 0) { setOut('gcOut', `Solved c = ${fmt(solvedC, 4)} J/(kg·K) ≤ 0 — check signs of Q and ΔT.`, 'err'); return; }
  } else if (!isNum(Tf)) {
    if (m <= 0 || c <= 0) { setOut('gcOut', 'Mass m and specific heat c must be > 0.', 'err'); return; }
    solvedTf = Ti + (Q - m * L) / (m * c);
  } else if (!isNum(Ti)) {
    if (m <= 0 || c <= 0) { setOut('gcOut', 'Mass m and specific heat c must be > 0.', 'err'); return; }
    solvedTi = Tf - (Q - m * L) / (m * c);
  }

  const dT = solvedTf - solvedTi;
  const Qsens = m * solvedC * dT;
  const Qlat = m * L;
  setOut('gcOut', resGrid([
    ['Total Heat $Q$', `${fmt(Q, 5)} J (${fmt(Q / 1e3, 4)} kJ)`, !isNum(qRaw)],
    ['Mass $m$', `${fmt(m, 5)} kg (${fmt(m * 1e3, 4)} g)`, !isNum(mRaw)],
    ['Specific Heat $c$', `${fmt(solvedC, 5)} J/(kg·K)`, !isNum(c)],
    ['$T_i \\to T_f$ ($\\Delta T$)', `${fmt(solvedTi, 4)} °C → ${fmt(solvedTf, 4)} °C (ΔT = ${fmt(dT, 4)} K)`, !isNum(Ti) || !isNum(Tf)],
    ['Sensible / Latent Split', `${fmt(Qsens / 1e3, 4)} kJ / ${fmt(Qlat / 1e3, 4)} kJ`]
  ]), 'ok');
}

function calcThermalMix() {
  let m1 = num('mixM1'), c1 = num('mixC1'), T1 = num('mixT1');
  let m2 = num('mixM2'), c2 = num('mixC2'), T2 = num('mixT2');
  let Teq = num('mixTeq');

  const vars = [m1, c1, T1, m2, c2, T2, Teq];
  const blanks = vars.filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('mixOut', 'Leave EXACTLY ONE of (m₁, c₁, T₁, m₂, c₂, T₂, T_eq) blank to solve.', 'err');
    return;
  }

  let solvedLbl = '', solvedVal = '';
  if (!isNum(Teq)) {
    if (m1 <= 0 || c1 <= 0 || m2 <= 0 || c2 <= 0) { setOut('mixOut', 'Masses and specific heats must be > 0.', 'err'); return; }
    Teq = (m1 * c1 * T1 + m2 * c2 * T2) / (m1 * c1 + m2 * c2);
    solvedLbl = 'Equilibrium Temp $T_{\\text{eq}}$'; solvedVal = `${fmt(Teq, 5)} °C (${fmt(Teq + 273.15, 5)} K)`;
  } else if (!isNum(m1)) {
    if (c1 <= 0 || m2 <= 0 || c2 <= 0 || Math.abs(Teq - T1) < 1e-12) { setOut('mixOut', 'Invalid inputs (need T_eq ≠ T₁ and positive m₂, c₁, c₂).', 'err'); return; }
    m1 = -m2 * c2 * (Teq - T2) / (c1 * (Teq - T1));
    if (m1 <= 0) { setOut('mixOut', 'T_eq must lie strictly between T₁ and T₂ for positive mass m₁.', 'err'); return; }
    solvedLbl = 'Solved Mass $m_1$'; solvedVal = `${fmt(m1, 5)} kg (${fmt(m1 * 1e3, 4)} g)`;
  } else if (!isNum(c1)) {
    if (m1 <= 0 || m2 <= 0 || c2 <= 0 || Math.abs(Teq - T1) < 1e-12) { setOut('mixOut', 'Invalid inputs (need T_eq ≠ T₁ and positive m₁, m₂, c₂).', 'err'); return; }
    c1 = -m2 * c2 * (Teq - T2) / (m1 * (Teq - T1));
    if (c1 <= 0) { setOut('mixOut', 'T_eq must lie strictly between T₁ and T₂ for positive specific heat c₁.', 'err'); return; }
    solvedLbl = 'Solved Specific Heat $c_1$'; solvedVal = `${fmt(c1, 5)} J/(kg·K)`;
  } else if (!isNum(T1)) {
    if (m1 <= 0 || c1 <= 0 || m2 <= 0 || c2 <= 0) { setOut('mixOut', 'Masses and specific heats must be > 0.', 'err'); return; }
    T1 = Teq + (m2 * c2 * (Teq - T2)) / (m1 * c1);
    solvedLbl = 'Solved Initial Temp $T_1$'; solvedVal = `${fmt(T1, 5)} °C (${fmt(T1 + 273.15, 5)} K)`;
  } else if (!isNum(m2)) {
    if (m1 <= 0 || c1 <= 0 || c2 <= 0 || Math.abs(Teq - T2) < 1e-12) { setOut('mixOut', 'Invalid inputs (need T_eq ≠ T₂ and positive m₁, c₁, c₂).', 'err'); return; }
    m2 = -m1 * c1 * (Teq - T1) / (c2 * (Teq - T2));
    if (m2 <= 0) { setOut('mixOut', 'T_eq must lie strictly between T₁ and T₂ for positive mass m₂.', 'err'); return; }
    solvedLbl = 'Solved Mass $m_2$'; solvedVal = `${fmt(m2, 5)} kg (${fmt(m2 * 1e3, 4)} g)`;
  } else if (!isNum(c2)) {
    if (m1 <= 0 || c1 <= 0 || m2 <= 0 || Math.abs(Teq - T2) < 1e-12) { setOut('mixOut', 'Invalid inputs (need T_eq ≠ T₂ and positive m₁, c₁, m₂).', 'err'); return; }
    c2 = -m1 * c1 * (Teq - T1) / (m2 * (Teq - T2));
    if (c2 <= 0) { setOut('mixOut', 'T_eq must lie strictly between T₁ and T₂ for positive specific heat c₂.', 'err'); return; }
    solvedLbl = 'Solved Specific Heat $c_2$'; solvedVal = `${fmt(c2, 5)} J/(kg·K)`;
  } else if (!isNum(T2)) {
    if (m1 <= 0 || c1 <= 0 || m2 <= 0 || c2 <= 0) { setOut('mixOut', 'Masses and specific heats must be > 0.', 'err'); return; }
    T2 = Teq + (m1 * c1 * (Teq - T1)) / (m2 * c2);
    solvedLbl = 'Solved Initial Temp $T_2$'; solvedVal = `${fmt(T2, 5)} °C (${fmt(T2 + 273.15, 5)} K)`;
  }

  const T1K = T1 + 273.15, T2K = T2 + 273.15, TeqK = Teq + 273.15;
  if (T1K <= 0 || T2K <= 0 || TeqK <= 0) {
    setOut('mixOut', 'Temperatures must be > −273.15 °C (0 K).', 'err');
    return;
  }
  const Q1 = m1 * c1 * (Teq - T1);
  const dS1 = m1 * c1 * Math.log(TeqK / T1K);
  const dS2 = m2 * c2 * Math.log(TeqK / T2K);
  const dSuniv = dS1 + dS2;

  setOut('mixOut', resGrid([
    [solvedLbl, solvedVal, true],
    ['Heat Exchanged $Q_1 = -Q_2$', `${fmt(Q1 / 1e3, 5)} kJ (${fmt(Q1, 4)} J)`],
    ['Body 1 / Body 2 Entropy $\\Delta S$', `${fmt(dS1, 4)} / ${fmt(dS2, 4)} J/K`],
    ['Total Mixing Entropy $\\Delta S_{\\text{univ}}$', `${fmt(dSuniv, 5)} J/K (≥ 0 irreversible)`, true]
  ]), 'ok');
}
function presetMixCopper() {
  $('mixM1').value = '0.25'; $('mixC1').value = '385'; $('mixT1').value = '95';
  $('mixM2').value = '0.50'; $('mixC2').value = '4186'; $('mixT2').value = '20';
  $('mixTeq').value = '';
  calcThermalMix();
}

function calcMfp() {
  const tRaw = num('mfpT'), tU = $('mfpTu').value;
  const pRaw = num('mfpP'), pU = parseFloat($('mfpPu').value);
  const rRaw = num('mfpR'), rU = parseFloat($('mfpRu').value);
  const lamRaw = num('mfpLam'), lamU = parseFloat($('mfpLamu').value);
  const mRaw = num('mfpM');
  const vrmsIn = num('mfpVrms');

  let T = isNum(tRaw) ? (tU === 'K' ? tRaw : tRaw + 273.15) : NaN;
  let p = isNum(pRaw) ? pRaw * pU : NaN;
  let r = isNum(rRaw) ? rRaw * rU : NaN;
  let lam = isNum(lamRaw) ? lamRaw * lamU : NaN;
  let M_g = isNum(mRaw) ? mRaw : NaN;

  // Optional inverse v_rms coupling: v_rms = sqrt(3RT/M)
  let solvedTFromV = false, solvedMFromV = false;
  if (isNum(vrmsIn)) {
    if (vrmsIn <= 0) { setOut('mfpOut', 'Target v_rms must be > 0.', 'err'); return; }
    if (!isNum(T) && isNum(M_g) && M_g > 0) {
      T = (M_g * 1e-3) * vrmsIn * vrmsIn / (3 * PHYS.R);
      solvedTFromV = true;
    } else if (!isNum(M_g) && isNum(T) && T > 0) {
      M_g = (3 * PHYS.R * T / (vrmsIn * vrmsIn)) * 1e3;
      solvedMFromV = true;
    }
  }

  const K = 4 * Math.SQRT2 * Math.PI;
  const blanks = [T, p, r, lam].filter(x => !isNum(x)).length;
  if (blanks > 1) {
    setOut('mfpOut', 'Leave AT MOST ONE of (T, p, r, λ) blank (or leave T blank and enter M + v_rms).', 'err');
    return;
  }
  if (isNum(T) && T <= 0) { setOut('mfpOut', 'Temperature T must be > 0 K.', 'err'); return; }
  if (isNum(p) && p <= 0) { setOut('mfpOut', 'Pressure p must be > 0.', 'err'); return; }
  if (isNum(r) && r <= 0) { setOut('mfpOut', 'Molecular radius r must be > 0.', 'err'); return; }
  if (isNum(lam) && lam <= 0) { setOut('mfpOut', 'Mean free path λ must be > 0.', 'err'); return; }

  if (!isNum(lam)) lam = (PHYS.kB * T) / (K * r * r * p);
  else if (!isNum(T)) T = (lam * K * r * r * p) / PHYS.kB;
  else if (!isNum(p)) p = (PHYS.kB * T) / (K * r * r * lam);
  else if (!isNum(r)) r = Math.sqrt((PHYS.kB * T) / (K * p * lam));

  // If M was blank and v_rms was given, now we have T so solve M
  if (!isNum(M_g) && isNum(vrmsIn) && vrmsIn > 0) {
    M_g = (3 * PHYS.R * T / (vrmsIn * vrmsIn)) * 1e3;
    solvedMFromV = true;
  }

  const nDens = p / (PHYS.kB * T);
  const items = [
    ['Mean Free Path $\\lambda$', `${fmt(lam, 5)} m (${fmt(lam * 1e9, 4)} nm)`, !isNum(lamRaw)],
    ['Temperature $T$', `${fmt(T, 5)} K (${fmt(T - 273.15, 4)} °C)`, !isNum(tRaw) || solvedTFromV],
    ['Pressure $p$', `${fmt(p, 5)} Pa (${fmt(p / PHYS.atm, 4)} atm)`, !isNum(pRaw)],
    ['Radius $r$ (Diameter $d = 2r$)', `${fmt(r * 1e12, 4)} pm (d = ${fmt(2 * r * 1e12, 4)} pm)`, !isNum(rRaw)],
    ['Number Density $N/V = p/(k_B T)$', `${fmt(nDens, 4)} m⁻³`]
  ];

  if (isNum(M_g) && M_g > 0) {
    const M = M_g * 1e-3;
    const vrms = Math.sqrt(3 * PHYS.R * T / M);
    const vav = Math.sqrt(8 * PHYS.R * T / (Math.PI * M));
    const tau = lam / vrms;
    const fColl = 1 / tau;
    if (solvedMFromV) items.push(['Solved Molar Mass $M$', `${fmt(M_g, 5)} g/mol`, true]);
    items.push(['$v_{\\text{rms}}$ / $v_{\\text{av}}$', `${fmt(vrms, 4)} / ${fmt(vav, 4)} m/s`]);
    items.push(['Mean Free Time $\\tau = \\lambda / v_{\\text{rms}}$', `${fmt(tau, 4)} s (f_coll = ${fmt(fColl, 4)} Hz)`, true]);
  }
  setOut('mfpOut', resGrid(items), 'ok');
}
function presetMfpAir() {
  $('mfpT').value = '300'; $('mfpTu').value = 'K';
  $('mfpP').value = '1'; $('mfpPu').value = '101325';
  $('mfpR').value = '150'; $('mfpRu').value = '1e-12';
  $('mfpLam').value = ''; $('mfpLamu').value = '1e-9';
  $('mfpM').value = '28.97'; $('mfpVrms').value = '';
  calcMfp();
}
function presetMfpVac() {
  $('mfpT').value = '300'; $('mfpTu').value = 'K';
  $('mfpP').value = '1e-6'; $('mfpPu').value = '1';
  $('mfpR').value = '150'; $('mfpRu').value = '1e-12';
  $('mfpLam').value = ''; $('mfpLamu').value = '1';
  $('mfpM').value = '28.97'; $('mfpVrms').value = '';
  calcMfp();
}

