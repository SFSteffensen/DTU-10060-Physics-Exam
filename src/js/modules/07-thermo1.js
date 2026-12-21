// ---------- MODULE 07: THERMODYNAMICS I ----------
function calcIdealGas() {
  const pRaw = num('igP'), pU = parseFloat($('igPu').value);
  const vRaw = num('igV'), vU = parseFloat($('igVu').value);
  const nRaw = num('igN'), nU = $('igNu').value;
  const tRaw = num('igT'), tU = $('igTu').value;
  const mRaw = num('igMass'), mU = $('igMassU') ? parseFloat($('igMassU').value) : 1e-3;
  const M_g = num('igMolar');

  let p = isNum(pRaw) ? pRaw * pU : NaN;
  let V = isNum(vRaw) ? vRaw * vU : NaN;
  let n = isNum(nRaw) ? (nU === 'mol' ? nRaw : nRaw / PHYS.NA) : NaN;
  let usedMassM = false;
  if (!isNum(n) && isNum(mRaw) && isNum(M_g)) {
    if (mRaw <= 0 || M_g <= 0) { setOut('igOut', 'Mass m and molar mass M must be > 0.', 'err'); return; }
    n = (mRaw * mU) / (M_g * 1e-3);
    usedMassM = true;
  }
  let T = isNum(tRaw) ? (tU === 'K' ? tRaw : tRaw + 273.15) : NaN;
  if (!usedMassM && isNum(mRaw) && isNum(M_g)) {
    const nM = (mRaw * mU) / (M_g * 1e-3);
    if (!(Math.abs(n - nM) <= 0.01 * Math.abs(nM))) { setOut('igOut', `n = ${fmt(n, 4)} mol contradicts m/M = ${fmt(nM, 4)} mol. Clear n to use m and M (or clear m).`, 'err'); return; }
  }

  if (isNum(p) && p <= 0) { setOut('igOut', 'Pressure p must be > 0.', 'err'); return; }
  if (isNum(V) && V <= 0) { setOut('igOut', 'Volume V must be > 0.', 'err'); return; }
  if (isNum(n) && n <= 0) { setOut('igOut', 'Amount n (or N) must be > 0.', 'err'); return; }
  if (isNum(T) && T <= 0) { setOut('igOut', 'Temperature T must be > 0 K (−273.15 °C).', 'err'); return; }

  const blanks = [p, V, n, T].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('igOut', 'Leave EXACTLY ONE of (p, V, n, T) blank to solve (or enter m & M with n blank to solve p, V, or T).', 'err'); return; }
  if (!isNum(p)) p = n * PHYS.R * T / V;
  else if (!isNum(V)) V = n * PHYS.R * T / p;
  else if (!isNum(n)) n = p * V / (PHYS.R * T);
  else if (!isNum(T)) T = p * V / (n * PHYS.R);
  const items = [
    ['Pressure $p$', `${fmt(p)} Pa (${fmt(p / PHYS.atm, 4)} atm | ${fmt(p / 133.322387415, 4)} mmHg)`, !isNum(pRaw)],
    ['Volume $V$', `${fmt(V)} m³ (${fmt(V * 1e3, 4)} L)`, !isNum(vRaw)],
    ['Amount $n$ / $N$', `${fmt(n, 5)} mol (${fmt(n * PHYS.NA, 4)} molec.)`, !isNum(nRaw) && !usedMassM],
    ['Temperature $T$', `${fmt(T, 5)} K (${fmt(T - 273.15, 4)} °C)`, !isNum(tRaw)]
  ];
  if (isNum(M_g) && M_g > 0) {
    const mKg = n * M_g * 1e-3;
    const rho = mKg / V;
    items.push(['Gas Mass $m$ / Density $\\rho$', `${fmt(mKg * 1e3, 4)} g (${fmt(rho, 4)} kg/m³)`, usedMassM]);
  }
  const pV = p * V;
  items.push(['Total translational KE $\\frac{3}{2}pV$', `${fmt(1.5 * pV, 5)} J`]);
  items.push(['Internal energy $U = \\frac{f}{2}pV$', `monatomic (f=3): ${fmt(1.5 * pV, 4)} J | diatomic (f=5): ${fmt(2.5 * pV, 4)} J`]);
  if (isNum(mRaw) && !isNum(M_g)) items.push(['Mass $m$', 'Not used: enter molar mass $M$ too (and clear $n$ to use $m$)']);
  setOut('igOut', resGrid(items), 'ok');
}
function presetQ12() {
  $('igP').value = '1.35'; $('igPu').value = '101325';
  $('igV').value = '3.20'; $('igVu').value = '1e-3';
  $('igN').value = '0.0200'; $('igNu').value = 'mol';
  $('igT').value = ''; $('igTu').value = 'K';
  if ($('igMass')) $('igMass').value = '';
  if ($('igMolar')) $('igMolar').value = '';
  calcIdealGas();
}

function calcCombinedGas() {
  let p1 = num('cgP1'), V1 = num('cgV1'), T1raw = num('cgT1');
  let p2 = num('cgP2'), V2 = num('cgV2'), T2raw = num('cgT2');
  const tu = $('cgTu') ? $('cgTu').value : 'C';
  let T1 = isNum(T1raw) ? (tu === 'K' ? T1raw : T1raw + 273.15) : NaN;
  let T2 = isNum(T2raw) ? (tu === 'K' ? T2raw : T2raw + 273.15) : NaN;
  if ([p1, V1, T1, p2, V2, T2].filter(isNum).some(x => x <= 0)) {
    setOut('cgOut', 'All pressures, volumes, and absolute temperatures (K) must be > 0.', 'err');
    return;
  }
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
  if ($('cgTu')) $('cgTu').value = 'C';
  calcCombinedGas();
}

function calcKineticGas() {
  const T = num('ktT'), M_g = num('ktM'), d = parseFloat($('ktD').value);
  if (!isNum(T) || !isNum(M_g) || T <= 0 || M_g <= 0) {
    setOut('ktOut', 'Enter positive T (K) and molar mass M (g/mol).', 'err');
    return;
  }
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
  const P = num('calP');
  const cop = num('calCop');
  const cWraw = $('calCw') ? num('calCw') : 4186;
  const phase = $('calPhase') ? $('calPhase').value : 'auto';
  if (![m, T1, T2].every(isNum) || m <= 0) { setOut('calOut', 'Enter valid m > 0, T₁, T₂.', 'err'); return; }
  if (!isNum(cWraw) || cWraw <= 0) { setOut('calOut', 'Specific heat c_w must be > 0 J/(kg·K).', 'err'); return; }
  if (!isNum(cop) || cop <= 0) { setOut('calOut', 'COP / K_R must be > 0 (use 1 for electric heater).', 'err'); return; }
  const cIce = 2100, Lf = 334000, cW = cWraw, Lv = 2256000, cS = 2010;
  const lo = Math.min(T1, T2), hi = Math.max(T1, T2);
  // a selected phase change counts in both directions, but only if the range reaches its temperature
  const frz = phase === 'freeze' && lo <= 0 && hi >= 0;
  const boil = phase === 'boil' && lo <= 100 && hi >= 100;
  const dir = T2 >= T1 ? 1 : -1;
  let Q_ice = 0, Q_melt = 0, Q_liq = 0, Q_boil = 0, Q_stm = 0;
  if (lo < 0) Q_ice = m * cIce * (Math.min(hi, 0) - lo);
  if ((lo < 0 && hi > 0) || frz) Q_melt = m * Lf;
  if (lo < 100 && hi > 0) Q_liq = m * cW * (Math.min(hi, 100) - Math.max(lo, 0));
  if ((lo < 100 && hi > 100) || boil) Q_boil = m * Lv;
  if (hi > 100) Q_stm = m * cS * (hi - Math.max(lo, 100));
  const Qtot = dir * (Q_ice + Q_melt + Q_liq + Q_boil + Q_stm);
  const items = [
    ['Total Heat $Q$ ($|Q|$)', `${fmt(Qtot / 1e3, 5)} kJ (${fmt(Math.abs(Qtot) / 1e6, 4)} MJ)`, true]
  ];
  if (isNum(P) && P > 0) {
    const Qdot = P * cop;
    const time = Math.abs(Qtot) / Qdot;
    items.push([`Heat Rate $\\dot{Q} = P \\cdot \\text{COP}$ (${fmt(P, 4)}×${fmt(cop, 3)})`, `${fmt(Qdot, 5)} W`]);
    items.push(['Required Time $t = |Q| / \\dot{Q}$', `${fmt(time, 5)} s = ${fmt(time / 60, 4)} min`, true]);
  } else {
    items.push(['Time $t = |Q| / (P \\cdot \\text{COP})$', 'Enter Electric Power P > 0 W for heating/cooling time']);
  }
  items.push(['Sensible Liquid / Latent Freeze (0°C)', `${fmt(dir * Q_liq / 1e3, 4)} / ${fmt(dir * Q_melt / 1e3, 4)} kJ`]);
  items.push(['Ice / Boil (100°C) / Steam', `${fmt(dir * Q_ice / 1e3, 3)} / ${fmt(dir * Q_boil / 1e3, 3)} / ${fmt(dir * Q_stm / 1e3, 3)} kJ`]);
  let ignored = '';
  if (phase === 'freeze' && !frz) {
    ignored = `“Freeze completely” ignored: the range does not reach 0 °C.`;
  } else if (phase === 'boil' && !boil) {
    ignored = `“Boil completely” ignored: the range does not reach 100 °C.`;
  }
  if (ignored) items.push(['Phase selector', ignored]);
  // starting exactly at 0 or 100 °C in the "wrong" direction: the start state decides, so give both answers
  const counted = frz && T1 === 0 && T2 > 0 ? ['melting', 'ice', 'liquid water', Q_melt] : boil && T1 === 100 && T2 < 100 ? ['condensing', 'steam', 'liquid water', Q_boil] : null;
  if (counted) items.push(['Start state matters', `Includes ${counted[0]} (starts as ${counted[1]} at ${T1} °C). If it starts as ${counted[2]}: Q = ${fmt((Qtot - dir * counted[3]) / 1e3, 4)} kJ`, true]);
  if (frz && T1 === T2) items.push(['Sign of $Q$', 'No temperature change: $|Q| = mL_f$. Heat is removed when freezing and added when melting.']);
  for (const [name, T, other] of [['$T_{\\text{initial}}$', T1, T2], ['$T_{\\text{final}}$', T2, T1]]) {
    if ((T !== 0 && T !== 100) || (T === 0 ? frz : boil)) continue;
    if (other === T) { items.push(['Ambiguous phase', `No temperature change at ${T} °C: no latent heat counted. Select the phase change if there is one.`]); break; }
    const assumed = T === 0 ? (other > 0 ? 'liquid water' : 'ice') : (other > 100 ? 'steam' : 'liquid water');
    items.push(['Ambiguous phase', `${name} = ${T} °C: assumed ${assumed} there (no latent heat at that point). If not, enter ${other > T ? T - 0.001 : T + 0.001} °C.`]);
  }
  setOut('calOut', resGrid(items), ignored || counted || (isNum(P) && P <= 0) ? 'warn' : 'ok');
}
function preset2025Q10() {
  $('calM').value = '1'; $('calT1').value = '20'; $('calT2').value = '0';
  $('calPhase').value = 'freeze'; $('calP').value = '150'; $('calCop').value = '2.50';
  if ($('calCw')) $('calCw').value = '4186';
  calcWaterHeating();
}

// ---- Heating / cooling curve reader: T(t) corner points -> phase per segment, c & L from slopes/plateaus ----
// Constant heat rate P: a sloped segment is one phase (P = m c dT/dt), a plateau is a phase change (P Δt = m L).
const HC_PHASE = {
  solid: { name: 'Solid', key: 'solid' }, liquid: { name: 'Liquid', key: 'liquid' }, gas: { name: 'Gas', key: 'gas' },
};
function parseHeatCurvePoints(text) {
  const pts = [];
  for (const raw of String(text || '').split(/[;\n]+/)) {
    const item = raw.trim();
    if (!item) continue;
    const m = item.match(/^([A-Za-z][A-Za-z0-9']{0,2})?[\s:,(]*(-?\d+(?:[.,]\d+)?(?:e[-+]?\d+)?)[\s,]+(-?\d+(?:[.,]\d+)?(?:e[-+]?\d+)?)\s*\)?$/i);
    if (!m) return { err: `Could not read "${item}". Use: label t T (e.g. "B 2 2").` };
    pts.push({ label: m[1] || '', t: parseFloat(m[2].replace(',', '.')), T: parseFloat(m[3].replace(',', '.')) });
  }
  if (pts.length < 2) return { err: 'Enter at least 2 points.' };
  for (let i = 1; i < pts.length; i++) if (!(pts[i].t > pts[i - 1].t)) return { err: 'Times must increase from point to point.' };
  pts.forEach((p, i) => { if (!p.label) p.label = String.fromCharCode(65 + i); });
  return { pts };
}
// Pure: points + phase at the first point -> segments with phase / transition names
function heatCurveSegments(pts, start) {
  const Ts = pts.map(p => p.T);
  const tol = Math.max(1e-9, (Math.max(...Ts) - Math.min(...Ts)) * 1e-6);
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dT = b.T - a.T, dt = b.t - a.t;
    const flat = Math.abs(dT) <= tol, prev = segs[segs.length - 1];
    // consecutive flat pieces at one temperature are a single plateau (one phase change)
    if (flat && prev && prev.flat) { prev.b = b; prev.name = `${prev.a.label}–${b.label}`; prev.dt += dt; continue; }
    segs.push({ a, b, name: a.label + b.label, dt, dT, slope: dT / dt, flat });
  }
  // A plateau's direction (heating/cooling) comes from the nearest sloped segment before it, else after it
  const dirAt = i => {
    for (let j = i - 1; j >= 0; j--) if (!segs[j].flat) return Math.sign(segs[j].dT);
    for (let j = i + 1; j < segs.length; j++) if (!segs[j].flat) return Math.sign(segs[j].dT);
    return 1;
  };
  let state = start in HC_PHASE ? start : 'solid';
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (!s.flat) {
      s.kind = 'single'; s.phase = state;
      s.desc = `${HC_PHASE[state].name} ${s.dT > 0 ? 'warming' : 'cooling'} (pure ${state})`;
      continue;
    }
    const heat = dirAt(i) >= 0;
    const tr = heat ? { solid: ['Melting', 'solid + liquid', 'liquid', 'Lf'], liquid: ['Boiling', 'liquid + gas', 'gas', 'Lv'] }[state]
      : { gas: ['Condensing', 'gas + liquid', 'liquid', 'Lv'], liquid: ['Freezing', 'liquid + solid', 'solid', 'Lf'] }[state];
    s.kind = 'change';
    if (!tr) { s.desc = `Plateau with no phase change left (${state}) — check the starting phase`; s.phase = state; continue; }
    s.desc = `${tr[0]} at T = ${fmt(s.a.T, 4)} K/°C (${tr[1]})`; s.trans = tr[0].toLowerCase(); s.latent = tr[3]; s.phase = tr[2];
    state = tr[2];
  }
  return segs;
}
function calcHeatCurve() {
  const out = 'hcOut';
  if (!$(out)) return;
  const parsed = parseHeatCurvePoints($('hcPts').value);
  if (parsed.err) { setOut(out, parsed.err, 'err'); return; }
  const pts = parsed.pts, tu = parseFloat($('hcTu').value) || 1, tuName = $('hcTu').selectedOptions[0].textContent.trim();
  const P = num('hcP'), m = num('hcM');
  const haveP = isNum(P) && P > 0, haveM = isNum(m) && m > 0;
  const segs = heatCurveSegments(pts, $('hcStart').value);
  const rows = [];
  const pick = f => segs.filter(f).map(s => s.name).join(', ') || '—';
  rows.push(['Pure solid / pure liquid / pure gas', `${pick(s => s.kind === 'single' && s.phase === 'solid')} / ${pick(s => s.kind === 'single' && s.phase === 'liquid')} / ${pick(s => s.kind === 'single' && s.phase === 'gas')}`, true]);
  rows.push(['Two phases (plateaus)', segs.filter(s => s.kind === 'change').map(s => `${s.name}: ${s.trans || '?'}`).join(', ') || '—', true]);
  for (const s of segs) {
    let v = `${s.desc}; Δt = ${fmt(s.dt, 4)} ${tuName}` + (s.flat ? '' : `, ΔT = ${s.dT >= 0 ? '+' : ''}${fmt(s.dT, 4)} K`);
    if (!s.flat) v += `, slope ${fmt(s.slope, 4)} K/${tuName}`;
    if (haveP) v += `; Q = PΔt = ${fmt(P * s.dt * tu, 4)} J`;
    if (haveP && haveM) v += s.flat ? (s.latent ? `; ${s.latent === 'Lf' ? 'L_f' : 'L_v'} = PΔt/m = ${fmt(P * s.dt * tu / m, 4)} J/kg` : '')
      : `; c = P/(m·|dT/dt|) = ${fmt(P / (m * Math.abs(s.slope) / tu), 4)} J/(kg·K)`;
    rows.push([`Segment ${s.name}`, v]);
  }
  // Ratios work without P and m: c ∝ 1/|slope|, L ∝ plateau duration
  const cOf = ph => { const s = segs.find(x => x.kind === 'single' && x.phase === ph); return s ? 1 / Math.abs(s.slope) : null; };
  const cs = ['solid', 'liquid', 'gas'].map(cOf);
  const ref = cs.find(x => x != null);
  if (cs.filter(x => x != null).length >= 2) rows.push(['Specific heats $c_{\\text{solid}} : c_{\\text{liquid}} : c_{\\text{gas}}$ ($c \\propto 1/|dT/dt|$)', cs.map(x => (x == null ? '—' : fmt(x / ref, 4))).join(' : ')]);
  const Lf = segs.find(s => s.latent === 'Lf'), Lv = segs.find(s => s.latent === 'Lv');
  if (Lf && Lv) rows.push(['Latent heats $L_v / L_f$ (plateau durations)', `${fmt(Lv.dt / Lf.dt, 4)}`]);
  const single = segs.find(s => s.kind === 'single'), plat = segs.find(s => s.latent);
  if (single && plat) rows.push([`$L / c$ (${plat.name} vs ${single.name}) $= |dT/dt|\\,\\Delta t$`, `${fmt(Math.abs(single.slope) * plat.dt, 4)} K`]);
  if (!haveP || !haveM) rows.push(['Absolute $c$ and $L$', 'Enter heating power P and mass m']);
  setOut(out, resGrid(rows), 'ok');
  const col = getCanvasColors();
  const colour = { solid: col.accent, liquid: col.ok, gas: col.err };
  drawPlot('hcCanvas', segs.map((s, i) => ({
    name: s.kind === 'change' ? (s.trans ? s.trans[0].toUpperCase() + s.trans.slice(1) : '?') : HC_PHASE[s.phase].name,
    pts: [[s.a.t, s.a.T], [s.b.t, s.b.T]], color: s.kind === 'change' ? col.warn : colour[s.phase], dashed: s.kind === 'change' && s.latent === 'Lv',
    labels: i === segs.length - 1 ? [[s.a.t, s.a.T, s.a.label], [s.b.t, s.b.T, s.b.label]] : [[s.a.t, s.a.T, s.a.label]],
  })).filter((s, i, arr) => arr.findIndex(x => x.name === s.name) === i ? true : (s.name = '', true)), { xlabel: `t (${tuName})`, ylabel: 'T' });
}
function presetHcHeat() {
  $('hcPts').value = 'A 0 0; B 2 2; C 5 2; D 7 4; E 10 4; F 12 6';
  $('hcStart').value = 'solid'; $('hcTu').value = '60'; $('hcP').value = ''; $('hcM').value = '';
  calcHeatCurve();
}
function presetHcCool() {
  // 1 kg water, P/m = 41.9 kJ/(kg·min): steam 2010, water 4186, ice 2100 J/(kg·K); L_v 2256, L_f 334 kJ/kg
  $('hcPts').value = 'A 0 130; B 1.44 100; C 55.3 100; D 65.3 0; E 73.3 0; F 74.3 -20';
  $('hcStart').value = 'gas'; $('hcTu').value = '60'; $('hcP').value = '698.3'; $('hcM').value = '1';
  calcHeatCurve();
}

function calcExpansion() {
  const L0 = num('expL0'), a = num('expA'), bRaw = $('expB') ? num('expB') : NaN, dT = num('expDT');
  if (!isNum(L0) || !isNum(a) || !isNum(dT) || L0 <= 0) {
    setOut('expOut', 'Enter positive L₀/V₀ and numeric α, ΔT.', 'err');
    return;
  }
  const hasBeta = isNum(bRaw);
  const beta = hasBeta ? bRaw : 3 * a;
  const dL = a * L0 * dT, dA = 2 * a * L0 * dT, dV = beta * L0 * dT;
  setOut('expOut', resGrid([
    ['Linear $\\Delta L$ ($L_f$)', `${fmt(dL)} (${fmt(L0 + dL, 6)})`, true],
    ['Area $\\Delta A$ (if $A_0=$ input)', `${fmt(dA)} (${fmt(2 * a * dT * 100, 3)}%)`],
    [`Volume $\\Delta V$ ($\\beta = ${hasBeta ? fmt(beta, 4) : '3\\alpha'}$)`, `${fmt(dV)} (${fmt(beta * dT * 100, 3)}%)`, hasBeta]
  ]), 'ok');
}

function calcHeatTransfer() {
  let P = $('htP') ? num('htP') : NaN;
  const Araw = num('htA');
  const diam = $('htDiam') ? num('htDiam') : NaN;
  const tu = $('htTu') ? $('htTu').value : 'K';
  let ThRaw = num('htTh'), TcRaw = num('htTc');
  let dTraw = $('htDT') ? num('htDT') : NaN;
  let k = num('htK'), d = num('htD'), e = num('htE');

  const hasDiam = isNum(diam);
  if (hasDiam && diam <= 0) { setOut('htOut', 'Diameter D must be > 0.', 'err'); return; }
  let A = hasDiam ? Math.PI * (diam * diam) / 4 : Araw;

  if (isNum(k) && k <= 0) { setOut('htOut', 'Thermal conductivity k₁ must be > 0.', 'err'); return; }
  if (isNum(A) && A <= 0) { setOut('htOut', 'Area A must be > 0.', 'err'); return; }
  if (isNum(d) && d <= 0) { setOut('htOut', 'Thickness d₁ must be > 0.', 'err'); return; }
  if (isNum(P) && P === 0) { setOut('htOut', 'Power P must be non-zero when solving conduction unknowns.', 'err'); return; }

  const toK = x => isNum(x) ? (tu === 'K' ? x : x + 273.15) : NaN;
  let ThK = toK(ThRaw), TcK = toK(TcRaw);
  let dT = isNum(dTraw) ? dTraw : (isNum(ThK) && isNum(TcK) ? ThK - TcK : NaN);

  // Optional 2nd layer "k2, d2": ", ", ";" or a space separates, so decimal commas work; "205,0.5" still splits
  const k2raw = ($('htK2')?.value || '').trim();
  let parts = k2raw.split(/\s*;\s*|\s*,\s+|\s+,\s*|\s+/).filter(Boolean);
  if (parts.length === 1 && k2raw.includes('.') && k2raw.split(',').length === 2) parts = k2raw.split(',');
  const [k2, d2] = parts.map(x => Number(x.replace(',', '.')));
  const two = parts.length === 2 && isNum(k2) && isNum(d2) && k2 > 0 && d2 > 0;
  const r2 = two ? d2 / k2 : 0;   // R·A of layer 2

  const condBlanks = [P, k, A, d, dT].filter(x => !isNum(x)).length;
  if (condBlanks > 1) {
    setOut('htOut', 'Leave AT MOST ONE of (P, k₁, A/D, d₁, ΔT) blank to solve conduction.', 'err');
    return;
  }

  let solvedTag = '';
  const noLayer1 = () => setOut('htOut', `No positive solution: layer 2 alone (R = ${fmt(r2 / A, 4)} K/W) already lets no more than ${fmt(A * dT / r2, 4)} W through at this ΔT. Check P, ΔT, k₂ and d₂.`, 'err');
  if (!isNum(P)) {
    P = A * dT / (d / k + r2);
    solvedTag = 'P';
  } else if (!isNum(k)) {
    if (dT === 0) { setOut('htOut', 'Cannot solve for k₁ when ΔT = 0.', 'err'); return; }
    const r1 = A * dT / P - r2;
    if (two && !(r1 > 0)) { noLayer1(); return; }
    k = d / r1;
    if (!(k > 0 && isNum(k))) { setOut('htOut', `Solved k₁ = ${fmt(k, 4)} ≤ 0 — check signs of P and ΔT = T_h − T_c.`, 'err'); return; }
    solvedTag = 'k';
  } else if (!isNum(A)) {
    if (dT === 0) { setOut('htOut', 'Cannot solve for A when ΔT = 0.', 'err'); return; }
    A = P * (d / k + r2) / dT;
    if (A <= 0) { setOut('htOut', `Solved A = ${fmt(A, 4)} ≤ 0 — check signs of P and ΔT.`, 'err'); return; }
    solvedTag = 'A';
  } else if (!isNum(d)) {
    d = k * (A * dT / P - r2);
    if (two && d <= 0) { noLayer1(); return; }
    if (d <= 0) { setOut('htOut', `Solved d₁ = ${fmt(d, 4)} ≤ 0 — check signs of P and ΔT.`, 'err'); return; }
    solvedTag = 'd';
  } else if (!isNum(dT)) {
    dT = P * (d / k + r2) / A;
    if (!isNum(ThK) && isNum(TcK)) ThK = TcK + dT;
    else if (!isNum(TcK) && isNum(ThK)) TcK = ThK - dT;
    solvedTag = 'dT';
  } else {
    const Pc = A * dT / (d / k + r2);
    if (!(Math.abs(P - Pc) <= 0.01 * Math.abs(Pc))) {
      setOut('htOut', `Contradiction: P = ${fmt(P, 4)} W, but k, A, d${two ? ' (both layers)' : ''} and ${isNum(dTraw) ? 'ΔT' : 'T_hot − T_cold'} give ${fmt(Pc, 4)} W. Clear one of P, k₁, A/D, d₁ or ${isNum(dTraw) ? 'ΔT' : 'T_hot / T_cold'} to solve for it.`, 'err');
      return;
    }
  }

  const Deq = 2 * Math.sqrt(A / Math.PI);
  const items = [
    ['Conduction Power $P = \\frac{k_1 A \\Delta T}{d_1}$', `${fmt(P, 5)} W (R_th = ${fmt(d / (k * A), 4)} K/W)`, solvedTag === 'P' || solvedTag === ''],
    ['$k_1$ / $d_1$ / $\\Delta T$', `k₁=${fmt(k, 4)} W/(m·K) | d₁=${fmt(d, 4)} m | ΔT=${fmt(dT, 4)} K`, solvedTag === 'k' || solvedTag === 'd' || solvedTag === 'dT'],
    ['Area $A$ (equiv. $D$)', `${fmt(A, 5)} m² (D = ${fmt(Deq, 4)} m)${hasDiam ? ' [from D]' : ''}`, solvedTag === 'A']
  ];
  if (solvedTag === 'dT' && isNum(ThK) && isNum(TcK)) {
    items.push(['$T_{\\text{hot}}$ / $T_{\\text{cold}}$', `${fmt(ThK, 4)} K (${fmt(ThK - 273.15, 3)} °C) / ${fmt(TcK, 4)} K (${fmt(TcK - 273.15, 3)} °C)`, true]);
  }

  if (isNum(ThK) && isNum(TcK) && isNum(e)) {
    if (ThK <= 0 || TcK <= 0) {
      items.push(['Radiation Warning', 'T_hot and T_cold must be > 0 K for Stefan-Boltzmann T⁴ law!']);
    } else if (e < 0 || e > 1) {
      items.push(['Radiation Warning', 'Emissivity e must be between 0 and 1.']);
    } else {
      const Prad = A * e * PHYS.sigma * Math.pow(ThK, 4);
      const PradNet = A * e * PHYS.sigma * (Math.pow(ThK, 4) - Math.pow(TcK, 4));
      const radLbl = PradNet >= 0 ? 'emitted' : 'absorbed';
      items.push(['Emitted Radiation $A e \\sigma T_h^4$', `${fmt(Prad)} W`]);
      items.push(['Net Radiation $A e \\sigma (T_h^4 - T_c^4)$', `${fmt(PradNet)} W (net ${radLbl})`, true]);
    }
  }

  let Pflow = P;
  if (two) {
    const R1 = d / (k * A), R2 = r2 / A;
    const Pser = dT / (R1 + R2);
    Pflow = Pser;
    const Tj = isNum(ThK) ? ThK - Pser * R1 : TcK + Pser * R2;
    // the series answer leads; the single-layer rows stay, relabelled so they are not read as the answer
    items[0] = ['Layer 1 alone (full $\\Delta T$ across it)', `${fmt(k * A * dT / d, 5)} W (R_th = ${fmt(R1, 4)} K/W)`];
    items.unshift(
      ['Series 2-Layer Heat Flow $P_{\\text{series}}$', `${fmt(Pser, 5)} W (R_th = ${fmt(R1 + R2, 4)} K/W)`, true],
      isNum(Tj) ? ['Junction Temperature $T_{\\text{junction}}$ (layer 1 on the hot side)', `${fmt(Tj, 5)} K (${fmt(Tj - 273.15, 4)} °C)`, true]
        : ['$\\Delta T$ across layer 1 (hot side) / layer 2', `${fmt(Pser * R1, 5)} K / ${fmt(Pser * R2, 5)} K`, true]
    );
  }
  if (k2raw && !two) items.push(['Second layer', 'Not used: enter both $k_2$ and $d_2$, e.g. <code>0.04, 0.1</code>']);
  if (isNum(dTraw) && isNum(ThK) && isNum(TcK) && Math.abs(ThK - TcK - dTraw) > 0.01 * Math.abs(dTraw)) {
    items.push(['Which $\\Delta T$', `The ΔT field (${fmt(dTraw, 4)} K) is used for conduction, not T_hot − T_cold = ${fmt(ThK - TcK, 4)} K. Radiation uses T_hot and T_cold${two ? '; the junction temperature is counted down from T_hot' : ''}.`]);
  }
  const t = num('htTime'), Lm = num('htLatent');
  if (t > 0) {
    const Q = Math.abs(Pflow) * t;
    items.push(['Heat conducted in time $t$: $Q = |P| t$', `${fmt(Q, 5)} J`, true]);
    if (Lm > 0) items.push(['Mass melted / evaporated $m = Q/L$', `${fmt(Q / Lm, 4)} g`, true]);   // J / (kJ/kg) = g
  }
  setOut('htOut', resGrid(items), 'ok');
}

function calcGenCal() {
  const mRaw = num('gcM'), mU = parseFloat($('gcMu').value);
  const c = num('gcC'), Ti = num('gcTi'), Tf = num('gcTf');
  const L_kJ = num('gcL');
  const Lsign = $('gcLsign') ? parseFloat($('gcLsign').value) : 1;
  const qRaw = num('gcQ'), qU = parseFloat($('gcQu').value);

  let m = isNum(mRaw) ? mRaw * mU : NaN;
  let Q = isNum(qRaw) ? qRaw * qU : NaN;
  let L = isNum(L_kJ) ? (L_kJ < 0 ? L_kJ : Lsign * L_kJ) * 1e3 : NaN;

  const blanks = [m, c, Ti, Tf, L, Q].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('gcOut', 'Leave EXACTLY ONE of (m, c, T_i, T_f, L, Q) blank to solve.', 'err');
    return;
  }

  let solvedC = c, solvedTi = Ti, solvedTf = Tf, solvedL = L;
  if (!isNum(Q)) {
    if (m <= 0 || c <= 0) { setOut('gcOut', 'Mass m and specific heat c must be > 0.', 'err'); return; }
    Q = m * c * (Tf - Ti) + m * L;
  } else if (!isNum(L)) {
    if (m <= 0 || c < 0) { setOut('gcOut', 'Mass m must be > 0 and c ≥ 0 to solve for L.', 'err'); return; }
    solvedL = (Q - m * c * (Tf - Ti)) / m;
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
  const Qlat = m * solvedL;
  setOut('gcOut', resGrid([
    ['Total Heat $Q$', `${fmt(Q, 5)} J (${fmt(Q / 1e3, 4)} kJ)`, !isNum(qRaw)],
    ['Mass $m$', `${fmt(m, 5)} kg (${fmt(m * 1e3, 4)} g)`, !isNum(mRaw)],
    ['Specific Heat $c$', `${fmt(solvedC, 5)} J/(kg·K)`, !isNum(c)],
    ['Latent Heat $L$', `${fmt(solvedL / 1e3, 5)} kJ/kg (${fmt(solvedL, 5)} J/kg)`, !isNum(L_kJ)],
    ['$T_i \\to T_f$ ($\\Delta T$)', `${fmt(solvedTi, 4)} °C → ${fmt(solvedTf, 4)} °C (ΔT = ${fmt(dT, 4)} K)`, !isNum(Ti) || !isNum(Tf)],
    ['Sensible / Latent Split', `${fmt(Qsens / 1e3, 4)} kJ / ${fmt(Qlat / 1e3, 4)} kJ`]
  ]), 'ok');
}

function onMixModeChange() {
  const mode = $('mixMode') ? $('mixMode').value : 'simple';
  const showPhase = mode !== 'simple';
  if ($('mixTeqField')) $('mixTeqField').style.display = showPhase ? 'none' : '';
  if ($('mixLField')) $('mixLField').style.display = showPhase ? '' : 'none';
  if ($('mixTmField')) $('mixTmField').style.display = showPhase ? '' : 'none';
  if ($('mixCLiqField')) $('mixCLiqField').style.display = showPhase ? '' : 'none';
  if ($('mixLblM1')) {
    $('mixLblM1').innerHTML = mode === 'melt' ? '$m_1$ (ice/solid) <span class="unit">kg</span>' : mode === 'condense' ? '$m_1$ (steam/vapor) <span class="unit">kg</span>' : '$m_1$ <span class="unit">kg</span>';
    renderMath($('mixLblM1'));
  }
  if ($('mixLblC1')) {
    $('mixLblC1').innerHTML = mode === 'melt' ? '$c_1$ (solid) <span class="unit">J/(kg·K)</span>' : mode === 'condense' ? '$c_1$ (vapor) <span class="unit">J/(kg·K)</span>' : '$c_1$ <span class="unit">J/(kg·K)</span>';
    renderMath($('mixLblC1'));
  }
  calcThermalMix();
}

function calcThermalMix() {
  const mode = $('mixMode') ? $('mixMode').value : 'simple';
  let m1 = num('mixM1'), c1 = num('mixC1'), T1 = num('mixT1');
  let m2 = num('mixM2'), c2 = num('mixC2'), T2 = num('mixT2');

  if (mode === 'melt' || mode === 'condense') {
    const L = num('mixL') * 1e3; // kJ/kg -> J/kg
    const Tm = num('mixTm');
    const c1After = num('mixCLiq');
    if (![m1, c1, T1, m2, c2, T2, L, Tm, c1After].every(isNum) || m1 <= 0 || m2 <= 0 || c1 <= 0 || c2 <= 0 || c1After <= 0 || L <= 0) {
      setOut('mixOut', 'Enter positive m₁, m₂, c₁, c₂, c₁\', L, and valid temperatures T₁, T₂, T_m/T_b.', 'err');
      return;
    }
    const T1K = T1 + 273.15, T2K = T2 + 273.15, TmK = Tm + 273.15;
    if (T1K <= 0 || T2K <= 0 || TmK <= 0) { setOut('mixOut', 'All temperatures must be > −273.15 °C (0 K).', 'err'); return; }

    if (mode === 'melt') {
      if (T1 > Tm || T2 < Tm) { setOut('mixOut', 'For melting mode, need solid T₁ ≤ T_m and warm liquid T₂ ≥ T_m.', 'err'); return; }
      const QwarmIce = m1 * c1 * (Tm - T1);
      const QmeltAll = m1 * L;
      const QcoolLiqToTm = m2 * c2 * (T2 - Tm);
      let regime = '', Teq = Tm, mMelted = 0, dS1 = 0, dS2 = 0;
      // body 2 can change phase only if it is the same substance as body 1 (same liquid c)
      const same = Math.abs(c2 - c1After) <= 0.01 * c1After;
      const QfreezeAll = m2 * L;
      let mFrozen = 0;
      if (QcoolLiqToTm < QwarmIce && same && QwarmIce - QcoolLiqToTm <= QfreezeAll) {
        mFrozen = (QwarmIce - QcoolLiqToTm) / L;
        regime = `PART OF THE WATER FREEZES: equilibrium at T_m = ${fmt(Tm, 4)} °C, no ice melts`;
        dS1 = m1 * c1 * Math.log(TmK / T1K);
        dS2 = m2 * c2 * Math.log(TmK / T2K) - mFrozen * L / TmK;
      } else if (QcoolLiqToTm < QwarmIce && same) {
        mFrozen = m2;
        Teq = Tm - (QwarmIce - QcoolLiqToTm - QfreezeAll) / ((m1 + m2) * c1);
        regime = 'ALL THE WATER FREEZES and everything ends below T_m (frozen water uses the solid c₁)';
        const TeqK = Teq + 273.15;
        dS1 = m1 * c1 * Math.log(TeqK / T1K);
        dS2 = m2 * c2 * Math.log(TmK / T2K) - m2 * L / TmK + m2 * c1 * Math.log(TeqK / TmK);
      } else if (QcoolLiqToTm < QwarmIce) {
        regime = 'All ice stays solid; liquid ends below T_m (c₂ ≠ c₁′, so taken as another liquid that does not freeze)';
        Teq = (m1 * c1 * T1 + m2 * c2 * T2) / (m1 * c1 + m2 * c2);
        const TeqK = Teq + 273.15;
        dS1 = m1 * c1 * Math.log(TeqK / T1K);
        dS2 = m2 * c2 * Math.log(TeqK / T2K);
      } else if (QcoolLiqToTm <= QwarmIce + QmeltAll) {
        mMelted = (QcoolLiqToTm - QwarmIce) / L;
        regime = mMelted > 0 ? `PARTIAL MELT at T_m = ${fmt(Tm, 4)} °C`
          : `Ice warms exactly to T_m = ${fmt(Tm, 4)} °C: nothing melts, all the water stays liquid`;
        Teq = Tm;
        dS1 = m1 * c1 * Math.log(TmK / T1K) + mMelted * L / TmK;
        dS2 = m2 * c2 * Math.log(TmK / T2K);
      } else {
        mMelted = m1;
        Teq = Tm + (QcoolLiqToTm - QwarmIce - QmeltAll) / (m1 * c1After + m2 * c2);
        const TeqK = Teq + 273.15;
        regime = 'COMPLETE MELT (all solid turns to liquid)';
        dS1 = m1 * c1 * Math.log(TmK / T1K) + m1 * L / TmK + m1 * c1After * Math.log(TeqK / TmK);
        dS2 = m2 * c2 * Math.log(TeqK / T2K);
      }
      const dSuniv = dS1 + dS2;
      setOut('mixOut', resGrid([
        ['Regime', regime, true],
        ['Equilibrium Temp $T_{\\text{eq}}$', `${fmt(Teq, 5)} °C (${fmt(Teq + 273.15, 5)} K)`, true],
        mFrozen > 0 ? ['Water Frozen / Total Solid', `${fmt(mFrozen, 5)} kg / ${fmt(m1 + mFrozen, 5)} kg`, true]
          : ['Mass Melted / Solid Left', `${fmt(mMelted, 5)} kg / ${fmt(m1 - mMelted, 5)} kg`],
        ['Heat: Warm Ice / Melt All / Available', `${fmt(QwarmIce / 1e3, 3)} / ${fmt(QmeltAll / 1e3, 3)} / ${fmt(QcoolLiqToTm / 1e3, 3)} kJ`],
        ['$\\Delta S_1$ / $\\Delta S_2$ / $\\Delta S_{\\text{univ}}$', `${fmt(dS1, 4)} / ${fmt(dS2, 4)} / ${fmt(dSuniv, 5)} J/K`, true]
      ]), 'ok');
      return;
    } else {
      if (T1 < Tm || T2 > Tm) { setOut('mixOut', 'For condensing mode, need vapor T₁ ≥ T_b and cool liquid T₂ ≤ T_b.', 'err'); return; }
      const QcoolVap = m1 * c1 * (T1 - Tm);
      const QcondAll = m1 * L;
      const QwarmLiqToTm = m2 * c2 * (Tm - T2);
      let regime = '', Teq = Tm, mCond = 0, dS1 = 0, dS2 = 0;
      const same = Math.abs(c2 - c1After) <= 0.01 * c1After;
      const excess = QcoolVap - QwarmLiqToTm, QboilAll = m2 * L;
      let mBoiled = 0;
      if (excess > 0 && same && excess <= QboilAll) {
        mBoiled = excess / L;
        regime = `PART OF THE LIQUID BOILS: equilibrium at T_b = ${fmt(Tm, 4)} °C, no vapor condenses`;
        dS1 = m1 * c1 * Math.log(TmK / T1K);
        dS2 = m2 * c2 * Math.log(TmK / T2K) + mBoiled * L / TmK;
      } else if (excess > 0 && same) {
        mBoiled = m2;
        Teq = Tm + (excess - QboilAll) / ((m1 + m2) * c1);
        regime = 'ALL THE LIQUID BOILS: everything ends as gas above T_b (boiled liquid uses the vapor c₁)';
        const TeqK = Teq + 273.15;
        dS1 = m1 * c1 * Math.log(TeqK / T1K);
        dS2 = m2 * c2 * Math.log(TmK / T2K) + m2 * L / TmK + m2 * c1 * Math.log(TeqK / TmK);
      } else if (excess > 0) {
        regime = 'Vapor remains gas; liquid ends above T_b (c₂ ≠ c₁′, so taken as another liquid that does not boil)';
        Teq = (m1 * c1 * T1 + m2 * c2 * T2) / (m1 * c1 + m2 * c2);
        const TeqK = Teq + 273.15;
        dS1 = m1 * c1 * Math.log(TeqK / T1K);
        dS2 = m2 * c2 * Math.log(TeqK / T2K);
      } else if (QwarmLiqToTm <= QcoolVap + QcondAll) {
        mCond = (QwarmLiqToTm - QcoolVap) / L;
        regime = `PARTIAL CONDENSATION at T_b = ${fmt(Tm, 4)} °C`;
        Teq = Tm;
        dS1 = m1 * c1 * Math.log(TmK / T1K) - mCond * L / TmK;
        dS2 = m2 * c2 * Math.log(TmK / T2K);
      } else {
        mCond = m1;
        Teq = Tm - (QwarmLiqToTm - QcoolVap - QcondAll) / (m1 * c1After + m2 * c2);
        const TeqK = Teq + 273.15;
        regime = 'COMPLETE CONDENSATION (all vapor turns to liquid)';
        dS1 = m1 * c1 * Math.log(TmK / T1K) - m1 * L / TmK + m1 * c1After * Math.log(TeqK / TmK);
        dS2 = m2 * c2 * Math.log(TeqK / T2K);
      }
      const dSuniv = dS1 + dS2;
      setOut('mixOut', resGrid([
        ['Regime', regime, true],
        ['Equilibrium Temp $T_{\\text{eq}}$', `${fmt(Teq, 5)} °C (${fmt(Teq + 273.15, 5)} K)`, true],
        mBoiled > 0 ? ['Liquid Boiled / Total Gas', `${fmt(mBoiled, 5)} kg / ${fmt(m1 + mBoiled, 5)} kg`, true]
          : ['Mass Condensed / Vapor Left', `${fmt(mCond, 5)} kg / ${fmt(m1 - mCond, 5)} kg`],
        ['Heat: Cool Vapor / Cond. All / Needed', `${fmt(QcoolVap / 1e3, 3)} / ${fmt(QcondAll / 1e3, 3)} / ${fmt(QwarmLiqToTm / 1e3, 3)} kJ`],
        ['$\\Delta S_1$ / $\\Delta S_2$ / $\\Delta S_{\\text{univ}}$', `${fmt(dS1, 4)} / ${fmt(dS2, 4)} / ${fmt(dSuniv, 5)} J/K`, true]
      ]), 'ok');
      return;
    }
  }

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
    if (m1 <= 0 || c1 <= 0 || m2 <= 0 || Math.abs(Teq - T2) < 1e-12) { setOut('mixOut', 'Invalid inputs (need T_eq ≠ T₂ and positive m₁, m₂, c₁).', 'err'); return; }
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
  if ($('mixMode')) $('mixMode').value = 'simple';
  $('mixM1').value = '0.25'; $('mixC1').value = '385'; $('mixT1').value = '95';
  $('mixM2').value = '0.50'; $('mixC2').value = '4186'; $('mixT2').value = '20';
  $('mixTeq').value = '';
  onMixModeChange();
}
function presetMixIce() {
  $('mixMode').value = 'melt';
  $('mixM1').value = '0.15'; $('mixC1').value = '2100'; $('mixT1').value = '-10';
  $('mixM2').value = '0.50'; $('mixC2').value = '4186'; $('mixT2').value = '25';
  $('mixL').value = '334'; $('mixTm').value = '0'; $('mixCLiq').value = '4186';
  onMixModeChange();
}
function presetMixSteam() {
  $('mixMode').value = 'condense';
  $('mixM1').value = '0.05'; $('mixC1').value = '2010'; $('mixT1').value = '100';
  $('mixM2').value = '1.00'; $('mixC2').value = '4186'; $('mixT2').value = '20';
  $('mixL').value = '2256'; $('mixTm').value = '100'; $('mixCLiq').value = '4186';
  onMixModeChange();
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
  if (isNum(vrmsIn) && isNum(T) && M_g > 0) {
    const v = Math.sqrt(3 * PHYS.R * T / (M_g * 1e-3));
    if (Math.abs(vrmsIn - v) > 0.01 * v) { setOut('mfpOut', `Contradiction: T and M give v_rms = ${fmt(v, 4)} m/s, not the target ${fmt(vrmsIn, 4)} m/s. Clear T or M to solve it from v_rms (or clear v_rms).`, 'err'); return; }
  }
  if (blanks === 0) {
    const lamC = (PHYS.kB * T) / (K * r * r * p);
    if (Math.abs(lam - lamC) > 0.01 * lamC) { setOut('mfpOut', `Contradiction: T${solvedTFromV ? ' (from v_rms and M)' : ''}, p and r give λ = ${fmt(lamC * 1e9, 4)} nm, not ${fmt(lam * 1e9, 4)} nm. Clear one of T, p, r, λ.`, 'err'); return; }
  }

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

function applyVdwPreset() {
  const presets = {
    co2: ['0.3640', '4.267e-5'],
    h2o: ['0.5536', '3.049e-5'],
    n2: ['0.1408', '3.913e-5'],
    o2: ['0.1378', '3.183e-5'],
    ideal: ['0', '0']
  };
  const [a, b] = presets[$('vdwPreset').value] || presets.co2;
  $('vdwA').value = a;
  $('vdwB').value = b;
  calcVanDerWaals();
}

function calcVanDerWaals() {
  const n = num('vdwN'), vRaw = num('vdwV'), vU = parseFloat($('vdwVu').value);
  const a = num('vdwA'), b = num('vdwB');
  const pRaw = num('vdwP'), pU = parseFloat($('vdwPu').value);
  const tRaw = num('vdwT'), tU = $('vdwTu').value;

  if (![n, vRaw, a, b].every(isNum) || n <= 0 || vRaw <= 0 || a < 0 || b < 0) {
    setOut('vdwOut', 'Enter positive n, V and non-negative a, b.', 'err');
    return;
  }
  const V = vRaw * vU;
  if (V <= n * b) {
    setOut('vdwOut', `Invalid volume: V (${fmt(V, 4)} m³) must be strictly greater than excluded volume n·b (${fmt(n * b, 4)} m³).`, 'err');
    return;
  }

  let p = isNum(pRaw) ? pRaw * pU : NaN;
  let T = isNum(tRaw) ? (tU === 'K' ? tRaw : tRaw + 273.15) : NaN;
  const blanks = [p, T].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('vdwOut', 'Leave EXACTLY ONE of (p, T) blank to solve.', 'err');
    return;
  }

  const cohTerm = a * (n / V) * (n / V);
  const vEff = V - n * b;
  let solvedP = false;
  if (!isNum(p)) {
    if (T <= 0) { setOut('vdwOut', 'Temperature T must be > 0 K.', 'err'); return; }
    p = (n * PHYS.R * T) / vEff - cohTerm;
    solvedP = true;
  } else {
    if (p <= 0) { setOut('vdwOut', 'Pressure p must be > 0.', 'err'); return; }
    T = ((p + cohTerm) * vEff) / (n * PHYS.R);
  }

  const pIdeal = (n * PHYS.R * T) / V;
  const TIdeal = (p * V) / (n * PHYS.R);
  const diffPct = solvedP ? ((p - pIdeal) / pIdeal) * 100 : ((T - TIdeal) / TIdeal) * 100;
  const warnNeg = p <= 0 || T <= 0;

  setOut('vdwOut', resGrid([
    ['VdW Pressure $p$', `${fmt(p, 5)} Pa (${fmt(p / PHYS.atm, 4)} atm)`, solvedP],
    ['VdW Temperature $T$', `${fmt(T, 5)} K (${fmt(T - 273.15, 4)} °C)`, !solvedP],
    [solvedP ? 'Ideal Gas $p_{\\text{ideal}} = nRT/V$' : 'Ideal Gas $T_{\\text{ideal}} = pV/(nR)$', solvedP ? `${fmt(pIdeal, 5)} Pa (${fmt(pIdeal / PHYS.atm, 4)} atm)` : `${fmt(TIdeal, 5)} K (${fmt(TIdeal - 273.15, 4)} °C)`],
    ['Real vs Ideal Deviation', `${diffPct >= 0 ? '+' : ''}${fmt(diffPct, 4)}% (${solvedP ? 'Δp = ' + fmt(p - pIdeal, 4) + ' Pa' : 'ΔT = ' + fmt(T - TIdeal, 4) + ' K'})`, true],
    ['Attraction Term $a(n/V)^2$ / $nb/V$', `${fmt(cohTerm, 4)} Pa | nb/V = ${fmt(n * b / V * 100, 3)}%`]
  ]), warnNeg ? 'warn' : 'ok');
}
function presetVdwSolveT() {
  $('vdwPreset').value = 'co2'; $('vdwA').value = '0.3640'; $('vdwB').value = '4.267e-5';
  $('vdwN').value = '1'; $('vdwV').value = '1'; $('vdwVu').value = '1e-3';
  $('vdwP').value = '22'; $('vdwPu').value = '101325'; $('vdwT').value = ''; $('vdwTu').value = 'K';
  calcVanDerWaals();
}

function calcTwoGas() {
  const nA = num('tgNa'), MA_g = num('tgMa'), dA = parseFloat($('tgDa').value), TAraw = num('tgTa'), VA = num('tgVa');
  const nB = num('tgNb'), MB_g = num('tgMb'), dB = parseFloat($('tgDb').value), TBraw = num('tgTb'), VB = num('tgVb');
  const tu = $('tgTu') ? $('tgTu').value : 'K';
  const TA = tu === 'K' ? TAraw : TAraw + 273.15;
  const TB = tu === 'K' ? TBraw : TBraw + 273.15;

  if (![nA, MA_g, TA, VA, nB, MB_g, TB, VB].every(x => isNum(x) && x > 0)) {
    setOut('tgOut', 'All values (n, M, V, and absolute T in K) must be strictly positive.', 'err');
    return;
  }
  const MA = MA_g * 1e-3, MB = MB_g * 1e-3;
  const stats = (n, M, d, T, V_L) => {
    const V = V_L * 1e-3;
    return {
      vrms: Math.sqrt(3 * PHYS.R * T / M),
      vav: Math.sqrt(8 * PHYS.R * T / (Math.PI * M)),
      vmp: Math.sqrt(2 * PHYS.R * T / M),
      p: n * PHYS.R * T / V,
      E: 0.5 * d * n * PHYS.R * T
    };
  };
  const A = stats(nA, MA, dA, TA, VA);
  const B = stats(nB, MB, dB, TB, VB);
  const cmp = (a, b) => Math.abs(a - b) / Math.max(a, b) < 1e-6 ? 'A = B' : a > b ? 'A > B' : 'A < B';

  setOut('tgOut', resGrid([
    ['$v_{\\text{rms}}$: A / B (Ratio $A/B$)', `${fmt(A.vrms, 4)} / ${fmt(B.vrms, 4)} m/s  (${fmt(A.vrms / B.vrms, 4)}×, ${cmp(A.vrms, B.vrms)})`, true],
    ['$v_{\\text{av}}$: A / B', `${fmt(A.vav, 4)} / ${fmt(B.vav, 4)} m/s  (${fmt(A.vav / B.vav, 4)}×)`],
    ['$v_{\\text{mp}}$: A / B', `${fmt(A.vmp, 4)} / ${fmt(B.vmp, 4)} m/s  (${fmt(A.vmp / B.vmp, 4)}×)`],
    ['Pressure $p$: A / B (Ratio $A/B$)', `${fmt(A.p, 4)} / ${fmt(B.p, 4)} Pa  (${fmt(A.p / B.p, 4)}×, ${cmp(A.p, B.p)})`, true],
    ['Internal Energy $E_{\\text{int}} = \\frac{d}{2}nRT$', `${fmt(A.E / 1e3, 4)} / ${fmt(B.E / 1e3, 4)} kJ  (${fmt(A.E / B.E, 4)}×, ${cmp(A.E, B.E)})`, true]
  ]), 'ok');
}
function presetTwoGasQ12() {
  $('tgNa').value = '5'; $('tgMa').value = '2.016'; $('tgDa').value = '5'; $('tgTa').value = '300'; $('tgVa').value = '10';
  $('tgNb').value = '10'; $('tgMb').value = '32.00'; $('tgDb').value = '5'; $('tgTb').value = '300'; $('tgVb').value = '10';
  if ($('tgTu')) $('tgTu').value = 'K';
  calcTwoGas();
}

