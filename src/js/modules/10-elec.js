// ---------- MODULE 10: ELECTROSTATICS & CIRCUITS ----------
// Exactly n finite numbers, or null. Commas/spaces separate; decimal commas only where spaces or ';' separate unambiguously.
function parseTuple(text, n) {
  const s = text.replace(/−/g, '-').trim().replace(/^[([{]\s*(.*?)\s*[)\]}]$/, '$1').replace(/[\s,;]+$/, '');
  const comma = /^[+-]?\d+,\d+(e[+-]?\d+)?$/i;
  const toNums = a => a.length === n && a.every(x => x !== '' && isNum(Number(x))) ? a.map(Number) : null;
  const dec = x => comma.test(x) ? x.replace(',', '.') : x;
  if (s.includes(';')) return toNums(s.split(';').map(x => dec(x.trim())));
  const words = s.split(/\s+/);
  if (words.length === n && words.every(w => comma.test(w) || isNum(Number(w)))) return toNums(words.map(dec));
  if (/\d,\d/.test(s) && /,\s/.test(s)) return null; // "1e-6, -0,5, 0": decimal comma or separator?
  return toNums(s.split(/\s*,\s*|\s+/));
}

function calcCharges() {
  const lines = $('chgList').value.split('\n').map(l => l.trim()).filter(Boolean);
  const quote = l => '"' + l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\$/g, '&#36;') + '"';
  const qs = [];
  for (const l of lines) {
    const p = parseTuple(l, 4);
    if (!p) { setOut('chgOut', `Cannot read the charge line ${quote(l)}: it needs exactly 4 numbers q, x, y, z. Write decimals with a point (0.5, not 0,5).`, 'err'); return; }
    qs.push({ q: p[0], x: p[1], y: p[2], z: p[3] });
  }
  const P = parseTuple($('chgP').value, 3);
  const q0 = num('chgQ0') || 0;
  if (!qs.length) { setOut('chgOut', 'Enter source charges and field point P(x,y,z).', 'err'); return; }
  if (!P) { setOut('chgOut', `Cannot read the field point ${quote($('chgP').value.trim())}: it needs exactly 3 numbers x, y, z. Write decimals with a point (0.5, not 0,5).`, 'err'); return; }
  let Ex = 0, Ey = 0, Ez = 0, V = 0;
  const atP = [];
  for (let i = 0; i < qs.length; i++) {
    const c = qs[i];
    const dx = P[0] - c.x, dy = P[1] - c.y, dz = P[2] - c.z;
    const r = Math.hypot(dx, dy, dz);
    if (r === 0) { atP.push(`q${i + 1}`); continue; }
    const f = PHYS.kC * c.q / (r * r * r);
    Ex += f * dx; Ey += f * dy; Ez += f * dz;
    V += PHYS.kC * c.q / r;
  }
  let Usys = 0;
  for (let i = 0; i < qs.length; i++) {
    for (let j = i + 1; j < qs.length; j++) {
      const r = Math.hypot(qs[i].x - qs[j].x, qs[i].y - qs[j].y, qs[i].z - qs[j].z);
      if (r > 0) Usys += PHYS.kC * qs[i].q * qs[j].q / r;
    }
  }
  const Emag = Math.hypot(Ex, Ey, Ez);
  const items = [
    ['$\\vec{E}(P)$ Vector', `(${fmt(Ex, 4)}, ${fmt(Ey, 4)}, ${fmt(Ez, 4)}) N/C`, true],
    ['Magnitude $|\\vec{E}(P)|$', `${fmt(Emag, 5)} N/C (V/m)`, true],
    ['Electric Potential $V(P)$', `${fmt(V, 5)} V`, true],
    ['Force on $q_0$ at $P$: $|q_0 E|$', `${fmt(Math.abs(q0) * Emag, 4)} N`],
    ['System Assembly Work $W_{\\text{sys}}$', `${fmt(Usys, 5)} J`]
  ];
  let html = resGrid(items);
  if (atP.length) {
    html = `<div class="callout" style="margin:0 0 8px"><strong>P lies on charge ${atP.join(', ')}:</strong> E(P), V(P) and the force below come from the OTHER charges only (a charge's own field is left out). The force on ${atP.join(', ')} itself uses that charge's q, not q₀ (see the table).</div>` + html;
  }
  if (qs.length >= 2 && qs.length <= 6) {
    let rows = '';
    for (let i = 0; i < qs.length; i++) {
      let fx = 0, fy = 0, fz = 0;
      for (let j = 0; j < qs.length; j++) {
        if (i === j) continue;
        const dx = qs[i].x - qs[j].x, dy = qs[i].y - qs[j].y, dz = qs[i].z - qs[j].z;
        const r = Math.hypot(dx, dy, dz);
        if (r === 0) continue;
        const fac = PHYS.kC * qs[i].q * qs[j].q / (r * r * r);
        fx += fac * dx; fy += fac * dy; fz += fac * dz;
      }
      const fmag = Math.hypot(fx, fy, fz);
      rows += `<tr class="mono"><td>q${i + 1} (${fmt(qs[i].q, 3)} C)</td><td>(${fmt(fx, 3)}, ${fmt(fy, 3)}, ${fmt(fz, 3)})</td><td><strong>${fmt(fmag, 4)} N</strong></td></tr>`;
    }
    html += `<div class="tbl-wrap" style="margin-top:8px"><table class="data-tbl"><thead><tr><th>Source Charge</th><th>Net Force Fᵢ (N)</th><th>|Fᵢ|</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  setOut('chgOut', html, atP.length ? 'warn' : 'ok');
}

function calcFieldDist() {
  const lam = num('edLam'), z = num('edZ'), sig = num('edSig'), dV = num('edDV'), part = $('edPart').value;
  if (![lam, z, sig, dV].every(isNum) || z <= 0) {
    setOut('edOut', 'Enter numeric λ, σ, ΔV and strictly positive distance z > 0.', 'err');
    return;
  }
  const Eline = lam / (2 * Math.PI * PHYS.eps0 * z);
  const Eplane = sig / (2 * PHYS.eps0);
  const Eplates = sig / PHYS.eps0;
  const pmap = { proton: [PHYS.e, PHYS.mp], electron: [PHYS.e, PHYS.me], alpha: [2 * PHYS.e, 6.644657e-27] };
  const [q, m] = pmap[part];
  const v = Math.sqrt(2 * q * Math.abs(dV) / m);
  const fast = v > 0.1 * PHYS.c;
  const vRel = PHYS.c * Math.sqrt(1 - 1 / (1 + q * Math.abs(dV) / (m * PHYS.c ** 2)) ** 2);
  setOut('edOut', resGrid([
    ['Infinite Line $E = \\frac{\\lambda}{2\\pi\\varepsilon_0 z}$', `${fmt(Eline, 5)} V/m`],
    ['Single Plane $E = \\frac{\\sigma}{2\\varepsilon_0}$', `${fmt(Eplane, 5)} V/m`],
    ['Parallel Plates ($\\pm\\sigma$): $E = \\frac{\\sigma}{\\varepsilon_0}$', `${fmt(Eplates, 5)} V/m`, true],
    [`Speed after $\\Delta V =$ ${dV} V (${part})`, `${fmt(v, 5)} m/s (${fmt(v / PHYS.c * 100, 3)}% c)`, true]
  ].concat(fast ? [['WARNING: above 0.1c, use the relativistic speed ($\\gamma = 1 + |q\\Delta V|/mc^2$)', `v = ${fmt(vRel, 5)} m/s (${fmt(vRel / PHYS.c * 100, 3)}% c); the classical value above is too high`, true]] : [])), fast ? 'warn' : 'ok');
}

function calcChargedPendulum() {
  const mode = $('cpMode').value;
  const q = num('cpQ') * parseFloat($('cpQu').value);
  const E = num('cpE');
  const m = num('cpM') * parseFloat($('cpMu').value);
  const l = num('cpL');
  const th0Deg = num('cpTh0'), thDeg = num('cpTh');
  if (![q, E, m, l, th0Deg, thDeg].every(isNum) || m <= 0 || l <= 0) {
    setOut('cpOut', 'Enter positive m, l and numeric q, E, θ₀, θ.', 'err');
    return;
  }
  const Fe = q * E;
  let Fx = 0, Fy = 0; // Fy positive UP
  if (mode === 'e_only') { Fx = Math.abs(Fe); Fy = 0; }
  else if (mode === 'eg_horiz') { Fx = Fe; Fy = -m * PHYS.g; }
  else if (mode === 'eg_vert') { Fx = 0; Fy = Fe - m * PHYS.g; }

  const Feff = Math.hypot(Fx, Fy);
  if (Feff < 1e-18) {
    setOut('cpOut', 'Effective restoring force F_eff = 0 (weight balanced by electric force — neutral equilibrium!).', 'warn');
    return;
  }
  const geff = Feff / m;
  // Angle of equilibrium measured from downward vertical (-y) toward +x
  const thEqDeg = mode === 'e_only' ? 0 : Math.atan2(Fx, -Fy) * 180 / Math.PI;
  const phi0 = (th0Deg - thEqDeg) * Math.PI / 180;
  const phi = (thDeg - thEqDeg) * Math.PI / 180;
  const dCos = Math.cos(phi) - Math.cos(phi0);
  const dCosMax = 1 - Math.cos(phi0);

  if (dCos < -1e-12) {
    setOut('cpOut', `Cannot reach θ = ${fmt(thDeg, 4)}° from release θ₀ = ${fmt(th0Deg, 4)}° (equilibrium is at θ_eq = ${fmt(thEqDeg, 4)}°). Turning point exceeded!`, 'err');
    return;
  }
  // T(φ) = F_eff(3cos φ − 2cos φ0) is smallest at release, so T ≥ 0 on the whole path exactly when cos φ0 ≥ 0
  if (Math.cos(phi0) < -1e-12) {
    const off = Math.acos(Math.cos(phi0)) * 180 / Math.PI;
    setOut('cpOut', `The string is SLACK at release: θ₀ is ${fmt(off, 4)}° (more than 90°) from the equilibrium direction θ_eq = ${fmt(thEqDeg, 4)}°, where T = F_eff cos(${fmt(off, 4)}°) &lt; 0. The mass first falls freely and jerks the string taut, so the energy result v, T does not hold.`, 'err');
    return;
  }
  const dCosSafe = Math.max(0, dCos);
  const v = Math.sqrt(2 * geff * l * dCosSafe);
  const T = Feff * (3 * Math.cos(phi) - 2 * Math.cos(phi0));
  const vMax = Math.sqrt(2 * geff * l * Math.max(0, dCosMax));
  const Tmax = Feff * (3 - 2 * Math.cos(phi0));
  const Tosc = 2 * Math.PI * Math.sqrt(l / geff);

  const items = [
    ['Equilibrium $F_{\\text{eff}}$ & $g_{\\text{eff}}$', `F_eff = ${fmt(Feff, 5)} N | g_eff = ${fmt(geff, 5)} m/s²`, true],
    ['Equilibrium Angle $\\theta_{\\text{eq}}$', mode === 'e_only' ? '0° (along qE vector)' : `${fmt(thEqDeg, 4)}° from downward vertical`, true],
    [`String Tension $T(\\theta =$ ${fmt(thDeg, 3)}°$)$`, `${fmt(T, 5)} N (${fmt(T / Feff, 4)} × F_eff)`, true],
    [`Speed $v(\\theta =$ ${fmt(thDeg, 3)}°$)$`, `${fmt(v, 5)} m/s`, true],
    ['At Equilibrium (max $v$ & $T$)', `v_max = ${fmt(vMax, 4)} m/s | T_max = ${fmt(Tmax, 4)} N`],
    ['Small-Angle Period $2\\pi\\sqrt{l/g_{\\text{eff}}}$', `${fmt(Tosc, 5)} s (f = ${fmt(1 / Tosc, 4)} Hz)`]
  ];
  setOut('cpOut', resGrid(items), 'ok');
}
function presetCp2024Q20() {
  $('cpMode').value = 'e_only'; $('cpQ').value = '1'; $('cpQu').value = '1e-6';
  $('cpE').value = '1000'; $('cpM').value = '10'; $('cpMu').value = '1e-3';
  $('cpL').value = '0.5'; $('cpTh0').value = '90'; $('cpTh').value = '0';
  calcChargedPendulum();
}
function presetCpHorizG() {
  $('cpMode').value = 'eg_horiz'; $('cpQ').value = '20'; $('cpQu').value = '1e-6';
  $('cpE').value = '3000'; $('cpM').value = '10'; $('cpMu').value = '1e-3';
  $('cpL').value = '0.8'; $('cpTh0').value = '0'; $('cpTh').value = '30';
  calcChargedPendulum();
}

function calcEFieldFall() {
  const m = num('efM') * 1e-3; // g -> kg
  const q = num('efQ') * 1e-3; // mC -> C (signed)
  const h = num('efH') * 1e-2; // cm -> m
  const t = num('efT');
  const v0 = num('efV0') || 0;
  if (![m, q, h, t].every(isNum) || m <= 0 || t <= 0 || q === 0) {
    setOut('efOut', 'Enter positive m, t, h and non-zero signed charge q.', 'err');
    return;
  }
  const g = PHYS.g;
  const a = 2 * (h - v0 * t) / (t * t); // downward +
  const v = v0 + a * t;
  // Downward +: m*g + q*E_down = m*a => E_down = m*(a - g)/q
  const Fe_down = m * (a - g);
  const E_down = Fe_down / q;
  const Emag = Math.abs(E_down);
  const dirF = Math.abs(Fe_down) < 1e-12 ? 'ZERO' : (Fe_down < 0 ? 'UPWARDS ↑ (opposes gravity)' : 'DOWNWARDS ↓ (aids gravity)');
  const dirE = Math.abs(E_down) < 1e-12 ? 'ZERO (free fall a = g)' : (E_down < 0 ? 'UPWARDS ↑' : 'DOWNWARDS ↓');
  setOut('efOut', resGrid([
    ['Downward Acceleration $a$', `${fmt(a, 5)} m/s² (vs g = ${g} m/s²)`, true],
    ['Impact Velocity $v = v_0 + at$', `${fmt(v, 5)} m/s`, true],
    ['Electric Force $F_E = m(a - g)$', `${fmt(Math.abs(Fe_down), 5)} N — ${dirF}`],
    ['$E$-Field Direction ($q ' + (q > 0 ? '\\gt' : '\\lt') + ' 0$)', dirE, true],
    ['$E$-Field Magnitude $|E| = \\frac{m|g - a|}{|q|}$', `${fmt(Emag, 5)} V/m = ${fmt(Emag / 1e3, 4)} kV/m`, true]
  ]), 'ok');
}
function preset2025Q16_18() {
  $('efM').value = '53'; $('efQ').value = '0.13'; $('efH').value = '20'; $('efT').value = '0.65'; $('efV0').value = '0';
  calcEFieldFall();
}

function calcResRatio() {
  const La = num('rrLa'), Da = num('rrDa'), Lb = num('rrLb'), Db = num('rrDb');
  const rRaw = num('rrRho');
  if (![La, Da, Lb, Db].every(x => isNum(x) && x > 0)) {
    setOut('rrOut', 'Enter strictly positive lengths and diameters (L_A, d_A, L_B, d_B > 0).', 'err');
    return;
  }
  const rRatio = isNum(rRaw) ? rRaw : 1;
  if (rRatio <= 0) {
    setOut('rrOut', 'Resistivity ratio ρ_A / ρ_B must be > 0 (or leave blank for identical material = 1).', 'err');
    return;
  }
  const ratio = rRatio * (La / Lb) * Math.pow(Db / Da, 2);
  setOut('rrOut', resGrid([
    ['Resistance Ratio $R_A / R_B$', `${fmt(ratio, 5)}  (inverse R_B/R_A = ${fmt(1 / ratio, 5)})`, true],
    ['Formula', '$(\\rho_A/\\rho_B) \\cdot (L_A/L_B) \\cdot (d_B/d_A)^2$']
  ]), 'ok');
}
function presetQ19() {
  $('rrLa').value = '10'; $('rrDa').value = '1'; $('rrLb').value = '50'; $('rrDb').value = '2'; $('rrRho').value = '1';
  calcResRatio();
}

function applyWirePreset() {
  const presets = {
    ag: ['1.59e-8', '0.0038', '5.86e28'],
    cu: ['1.68e-8', '0.0039', '8.5e28'],
    au: ['2.44e-8', '0.0034', '5.90e28'],
    al: ['2.82e-8', '0.0039', '1.81e29'],
    w: ['5.60e-8', '0.0045', '1.26e29']
  };
  const key = $('wrMat').value;
  if (presets[key]) {
    $('wrRho').value = presets[key][0];
    $('wrAlp').value = presets[key][1];
    $('wrN').value = presets[key][2];
    calcWire();
  }
}

function calcWire() {
  const rho0 = num('wrRho'), L = num('wrL'), dmm = num('wrD'), alp = num('wrAlp');
  let dT = num('wrDT');
  const Rtarget = $('wrRtarget') ? num('wrRtarget') : NaN;
  const I = num('wrI'), n = num('wrN');
  if (![rho0, L, dmm, I, n].every(isNum) || rho0 <= 0 || L <= 0 || dmm <= 0 || n <= 0) {
    setOut('wrOut', 'Enter positive ρ₀, L, d, n and numeric I.', 'err');
    return;
  }
  const A = Math.PI * Math.pow((dmm * 1e-3) / 2, 2);
  const R0 = rho0 * L / A;
  let solvedDT = false;
  if (!isNum(dT)) {
    if (!isNum(Rtarget) || Rtarget <= 0 || !isNum(alp) || alp === 0) {
      setOut('wrOut', 'Leave ΔT blank only when Target R > 0 and α ≠ 0 are entered to solve ΔT = (R/R₀ − 1)/α.', 'err');
      return;
    }
    dT = (Rtarget / R0 - 1) / alp;
    solvedDT = true;
  }
  const rho = rho0 * (1 + (isNum(alp) ? alp : 0) * dT);
  if (rho <= 0) {
    setOut('wrOut', `Solved resistivity ρ = ${fmt(rho, 4)} Ω·m ≤ 0 — ΔT is too negative for linear ρ(T) model.`, 'err');
    return;
  }
  const sigma = 1 / rho;
  const R = rho * L / A;
  const hasTarget = !solvedDT && isNum(Rtarget);
  const dTTarget = hasTarget && Rtarget > 0 && alp ? (Rtarget / R0 - 1) / alp : NaN;
  if (hasTarget && Math.abs(R - Rtarget) > 0.01 * Math.max(R, Math.abs(Rtarget))) {
    setOut('wrOut', `Conflicting inputs: ΔT = ${fmt(dT, 4)} K gives R = ${fmt(R, 4)} Ω, but Target R = ${fmt(Rtarget, 4)} Ω was entered. Clear ΔT to solve for it, or clear Target R.`, 'err');
    return;
  }
  const V = I * R, P = I * V;
  const J = I / A, E_int = rho * J;
  const vd = I / (n * PHYS.e * A);
  const items = [
    ['Resistance $R(T)$ / $R_0$', `${fmt(R, 5)} Ω (R₀ = ${fmt(R0, 5)} Ω, ρ = ${fmt(rho, 4)} Ω·m, σ = ${fmt(sigma, 4)} S/m)`, true],
    ['Temp Change $\\Delta T = T - T_0$', `${fmt(dT, 5)} K${solvedDT ? ' [solved from R/R₀]' : ''}`, solvedDT],
    ['Voltage Drop $V$ / Power $P$', `${fmt(V, 4)} V | ${fmt(P, 4)} W`],
    ['Current Density $J$ / Field $E = \\rho J$', `J = ${fmt(J, 4)} A/m² | E = ${fmt(E_int, 4)} V/m`],
    ['Drift Velocity $v_d = \\frac{I}{nqA}$', `${fmt(vd, 4)} m/s (${fmt(vd * 1e3, 4)} mm/s)`, true]
  ];
  if (isNum(dTTarget)) items.push(['$\\Delta T$ that gives the Target $R$ exactly', `${fmt(dTTarget, 4)} K (the values above use ΔT = ${fmt(dT, 4)} K)`]);
  setOut('wrOut', resGrid(items), 'ok');
}

function calcOhm() {
  const mode = $('ohmMode')?.value || 'dc';
  if ($('ohmIField')) $('ohmIField').style.display = mode === 'dc' ? '' : 'none';
  if ($('ohmPField')) $('ohmPField').style.display = mode === 'dc' ? '' : 'none';
  if ($('ohmRcFields')) $('ohmRcFields').style.display = mode === 'dc' ? 'none' : '';
  if (mode !== 'dc') { calcRC(mode === 'charge'); return; }
  let V = num('ohmV'), I = num('ohmI'), R = num('ohmR'), P = num('ohmP');
  const k = [V, I, R, P].filter(isNum).length;
  if (k < 2) { setOut('ohmOut', 'Enter any 2 of (V, I, R, P).', 'err'); return; }
  if (isNum(R) && R <= 0) { setOut('ohmOut', 'Resistance R must be strictly positive (> 0).', 'err'); return; }
  if (isNum(P) && P < 0) { setOut('ohmOut', 'Dissipated power P must be ≥ 0.', 'err'); return; }
  const typed = [['V', V, 'V'], ['I', I, 'A'], ['R', R, 'Ω'], ['P', P, 'W']].filter(x => isNum(x[1]));
  if (isNum(V) && isNum(R)) { I = V / R; P = V * I; }
  else if (isNum(V) && isNum(I)) {
    if (I === 0) { setOut('ohmOut', 'Cannot solve R when I = 0.', 'err'); return; }
    R = V / I; P = V * I;
    if (R <= 0) { setOut('ohmOut', 'V and I must have the same sign for positive resistance R.', 'err'); return; }
  } else if (isNum(I) && isNum(R)) { V = I * R; P = I * I * R; }
  else if (isNum(P) && isNum(V)) {
    if (V === 0) { setOut('ohmOut', 'Cannot solve I when V = 0.', 'err'); return; }
    I = P / V;
    if (I === 0) { setOut('ohmOut', 'Cannot solve R when P = 0 (I = 0).', 'err'); return; }
    R = V / I;
  } else if (isNum(P) && isNum(I)) {
    if (I === 0) { setOut('ohmOut', 'Cannot solve V when I = 0.', 'err'); return; }
    V = P / I; R = V / I;
  } else if (isNum(P) && isNum(R)) {
    I = Math.sqrt(P / R); V = I * R;
  }
  const got = { V, I, R, P };
  const off = typed.filter(([k, x]) => Math.abs(x - got[k]) > 0.01 * Math.max(Math.abs(x), Math.abs(got[k])));
  if (off.length) {
    const list = a => a.map(([k, x, u]) => `${k} = ${fmt(x, 4)} ${u}`).join(', ');
    const used = typed.filter(t => !off.includes(t));
    setOut('ohmOut', `Conflicting inputs: ${list(used)} give ${list(off.map(([k, , u]) => [k, got[k], u]))}, but ${list(off)} was entered. Clear one of ${typed.map(t => t[0]).join(', ')}.`, 'err');
    return;
  }
  setOut('ohmOut', resGrid([
    ['Voltage $V$', `${fmt(V, 5)} V`, true],
    ['Current $I$', `${fmt(I, 5)} A`, true],
    ['Resistance $R$', `${fmt(R, 5)} Ω`, true],
    ['Power $P$', `${fmt(P, 5)} W`, true]
  ]), 'ok');
}

// RC charging (ε through R into C) or discharging (C from V₀ through R); t given, or solved from a target V_C
function calcRC(isCh) {
  const V = num('ohmV'), R = num('ohmR');
  const C = num('ohmC') * parseFloat($('ohmCu')?.value || '1e-6');
  const tRaw = num('ohmT'), t = isNum(tRaw) ? tRaw * parseFloat($('ohmTu')?.value || '1') : NaN;
  const Vc = num('ohmVc');
  const src = isCh ? 'ε' : 'V₀';
  if (!isNum(V) || V <= 0) { setOut('ohmOut', `Enter ${isCh ? 'the source emf ε' : 'the initial capacitor voltage V₀'} > 0 (V).`, 'err'); return; }
  if (!isNum(R) || R <= 0 || !isNum(C) || C <= 0) { setOut('ohmOut', 'Enter R > 0 and C > 0.', 'err'); return; }
  if (isNum(t) && t < 0) { setOut('ohmOut', 'Time t must be ≥ 0.', 'err'); return; }
  if (isNum(Vc) && isCh && (Vc < 0 || Vc >= V)) {
    setOut('ohmOut', `Charging: the target needs 0 ≤ V_C < ε = ${fmt(V, 4)} V (V_C only approaches ε as t → ∞).`, 'err'); return;
  }
  if (isNum(Vc) && !isCh && (Vc <= 0 || Vc > V)) {
    setOut('ohmOut', `Discharging: the target needs 0 < V_C ≤ V₀ = ${fmt(V, 4)} V (V_C only approaches 0 as t → ∞).`, 'err'); return;
  }
  const tau = R * C, U0 = 0.5 * C * V * V;
  const items = [['Time constant $\\tau = RC$', `${fmt(tau, 5)} s (half-time τ ln 2 = ${fmt(tau * Math.LN2, 4)} s)`, true]];
  const tInv = isNum(Vc) ? (isCh ? -tau * Math.log(1 - Vc / V) : tau * Math.log(V / Vc)) : NaN;
  if (isNum(tInv)) {
    items.push([isCh ? 'Time to reach $V_C$: $t = -\\tau\\ln(1 - V_C/\\varepsilon)$' : 'Time to fall to $V_C$: $t = \\tau\\ln(V_0/V_C)$',
      `${fmt(tInv, 5)} s (${fmt(tInv / tau, 4)} τ) for V_C = ${fmt(Vc, 4)} V`, true]);
  }
  const tUse = isNum(t) ? t : tInv;
  if (!isNum(tUse)) {
    items.push([isCh ? 'Start current $\\varepsilon/R$ / final charge $C\\varepsilon$' : 'Start current $V_0/R$ / initial charge $CV_0$', `${fmt(V / R, 5)} A | ${fmt(C * V, 5)} C`]);
    items.push([isCh ? 'Final energy $U_\\infty = \\tfrac12 C\\varepsilon^2$' : 'Initial energy $U_0 = \\tfrac12 CV_0^2$', `${fmt(U0, 5)} J`]);
    items.push(['Next', `Enter t or a target V_C for V_C(t), I(t), Q(t) and the energies (${src} = ${fmt(V, 4)} V).`]);
    setOut('ohmOut', resGrid(items), 'ok');
    return;
  }
  const x = Math.exp(-tUse / tau);
  const VcT = isCh ? V * (1 - x) : V * x;
  const I = (V / R) * x, Q = C * VcT, U = 0.5 * C * VcT * VcT;
  const at = `at t = ${fmt(tUse, 4)} s`;
  items.push([isCh ? '$V_C(t) = \\varepsilon(1 - e^{-t/RC})$' : '$V_C(t) = V_0 e^{-t/RC}$', `${fmt(VcT, 5)} V ${at}`, true]);
  items.push([isCh ? 'Current $I(t) = \\frac{\\varepsilon}{R} e^{-t/RC}$' : 'Current $I(t) = \\frac{V_0}{R} e^{-t/RC}$', `${fmt(I, 5)} A ${at}${isCh ? '' : ' (opposite to the charging direction)'}`, true]);
  items.push(['Charge $Q(t) = C\\,V_C(t)$', `${fmt(Q, 5)} C (${fmt(Q * 1e6, 4)} μC)`]);
  items.push(['Stored energy $U(t) = \\tfrac12 C V_C(t)^2$', `${fmt(U, 5)} J (${fmt(U * 1e3, 4)} mJ)`, true]);
  if (isCh) {
    items.push(['Final energy $U_\\infty = \\tfrac12 C\\varepsilon^2$', `${fmt(U0, 5)} J (${fmt(U0 * 1e3, 4)} mJ)`]);
    items.push(['Dissipated in $R$ (0 → t): $\\tfrac12 C\\varepsilon^2(1 - e^{-2t/RC})$', `${fmt(U0 * (1 - x * x), 5)} J (${fmt(U0 * (1 - x * x) * 1e3, 4)} mJ)`, true]);
    items.push(['Delivered by source (0 → t): $C\\varepsilon^2(1 - e^{-t/RC})$', `${fmt(2 * U0 * (1 - x), 5)} J (= stored + dissipated)`]);
  } else {
    items.push(['Initial energy $U_0 = \\tfrac12 CV_0^2$', `${fmt(U0, 5)} J (${fmt(U0 * 1e3, 4)} mJ)`]);
    items.push(['Dissipated in $R$ (0 → t): $U_0(1 - e^{-2t/RC})$', `${fmt(U0 * (1 - x * x), 5)} J (${fmt(U0 * (1 - x * x) * 1e3, 4)} mJ)`, true]);
  }
  setOut('ohmOut', resGrid(items), 'ok');
}

function calcResNet() {
  const raw = $('resList').value.split(/[\s,;]+/).filter(Boolean).map(Number);
  const arr = raw.filter(x => isNum(x) && x > 0);
  if (!arr.length || arr.length !== raw.length) {
    setOut('resNetOut', 'Enter one or more strictly positive resistor values (Ω), comma separated.', 'err');
    return;
  }
  const Rs = arr.reduce((a, b) => a + b, 0);
  const Rp = 1 / arr.reduce((a, b) => a + 1 / b, 0);
  setOut('resNetOut', resGrid([
    ['Series $R_{\\text{eq}} = \\sum R_i$', `${fmt(Rs, 5)} Ω`, true],
    ['Parallel $R_{\\text{eq}} = (\\sum 1/R_i)^{-1}$', `${fmt(Rp, 5)} Ω`, true]
  ]), 'ok');
}

function calcPotCurEnergy() {
  let E = num('pceE'), d = num('pceD'), dV = num('pceDV'), q = num('pceQ');
  let I = num('pceI'), dQ = num('pceDQ'), dt = num('pceDt'), P = num('pceP');
  const items = [];

  const vBlanks = [E, d, dV].filter(x => !isNum(x)).length;
  if (vBlanks === 1) {
    if (!isNum(dV)) dV = -E * d;
    else if (!isNum(E)) { if (d === 0) { setOut('pceOut', 'd must be non-zero to solve E.', 'err'); return; } E = -dV / d; }
    else if (!isNum(d)) { if (E === 0) { setOut('pceOut', 'E must be non-zero to solve d.', 'err'); return; } d = -dV / E; }
    items.push(['$\\Delta V = -Ed$', `${fmt(dV, 5)} V (E = ${fmt(E, 4)} V/m, d = ${fmt(d, 4)} m)`, !isNum(num('pceDV'))]);
    if (isNum(q)) {
      const dU = q * dV;
      items.push(['Potential Energy $\\Delta U = q\\Delta V$', `${fmt(dU, 5)} J (${fmt(dU / PHYS.e, 4)} eV)`, true]);
    }
  } else if (isNum(dV) && isNum(q)) {
    const dU = q * dV;
    items.push(['Potential Energy $\\Delta U = q\\Delta V$', `${fmt(dU, 5)} J (${fmt(dU / PHYS.e, 4)} eV)`, true]);
  }

  const iBlanks = [I, dQ, dt].filter(x => !isNum(x)).length;
  if (iBlanks === 1) {
    if (!isNum(dQ)) { if (dt < 0) { setOut('pceOut', 'Time Δt must be ≥ 0.', 'err'); return; } dQ = I * dt; }
    else if (!isNum(I)) { if (dt <= 0) { setOut('pceOut', 'Time Δt must be > 0.', 'err'); return; } I = dQ / dt; }
    else if (!isNum(dt)) { if (I === 0) { setOut('pceOut', 'Current I must be non-zero to solve Δt.', 'err'); return; } dt = dQ / I; }
    if (dt < 0) { setOut('pceOut', `I = ${fmt(I, 4)} A and ΔQ = ${fmt(dQ, 4)} C have opposite signs, which would make Δt = ${fmt(dt, 4)} s negative. Enter both as magnitudes (same sign).`, 'err'); return; }
    const ne = Math.abs(dQ) / PHYS.e;
    items.push(['Current $I = \\Delta Q/\\Delta t$', `${fmt(I, 5)} A (ΔQ = ${fmt(dQ, 5)} C, Δt = ${fmt(dt, 4)} s)`, true]);
    items.push(['Electrons $n_e = |\\Delta Q|/e$', `${fmt(ne, 5)} electrons`]);
  }

  if (isNum(P) && isNum(dt) && dt >= 0) {
    const Eelec = P * dt;
    items.push(['Energy $E = P\\Delta t$', `${fmt(Eelec, 5)} J (${fmt(Eelec / 1e3, 4)} kJ | ${fmt(Eelec / 3.6e6, 4)} kWh)`, true]);
  }
  if (!items.length) {
    setOut('pceOut', 'Leave 1 blank in (E, d, ΔV) and/or 1 blank in (I, ΔQ, Δt) to solve.', 'err');
    return;
  }
  setOut('pceOut', resGrid(items), 'ok');
}

function onEmLaunchChange() {
  const isPolar = $('emLaunchMode') && $('emLaunchMode').value === 'polar';
  if ($('emVelLbl')) {
    $('emVelLbl').innerHTML = isPolar ? 'Speed $v_0$ / Angle $\\theta$ <span class="unit">m/s, deg</span>' : '$v_{0x}$ / $v_{0y}$ <span class="unit">m/s (2D opt)</span>';
    renderMath($('emVelLbl'));
  }
  if ($('emVx')) $('emVx').placeholder = isPolar ? 'v₀ (m/s)' : 'v₀x';
  if ($('emVy')) $('emVy').placeholder = isPolar ? 'θ (deg)' : 'v₀y';
  calcEFieldMotion();
}

function calcEFieldMotion() {
  const src = $('emSrc').value;
  const fIn = num('emField');
  const m = num('emM') * parseFloat($('emMu').value);
  const q = num('emQ') * parseFloat($('emQu').value);
  const useG = $('emGrav').value === '1';
  const H = num('emH'), y0 = num('emY0');
  const isPolar = $('emLaunchMode') && $('emLaunchMode').value === 'polar';
  const vIn1 = num('emVx') || 0, vIn2 = num('emVy') || 0;
  const vx0 = isPolar ? vIn1 * Math.cos(vIn2 * Math.PI / 180) : vIn1;
  const vy0 = isPolar ? vIn1 * Math.sin(vIn2 * Math.PI / 180) : vIn2;
  if (![fIn, m, q, H, y0].every(isNum) || m <= 0 || H <= 0 || y0 < 0 || y0 > H) {
    setOut('emOut', 'Enter positive m, H with 0 ≤ y₀ ≤ H and numeric field/charge.', 'err');
    return;
  }
  const Ey = src === 'sheet' ? (fIn * 1e-6) / (2 * PHYS.eps0) : src === 'plates' ? (fIn * 1e-6) / PHYS.eps0 : fIn;
  const Fe = q * Ey;
  const Fg = useG ? -m * PHYS.g : 0;
  const Fnet = Fe + Fg;
  const ay = Fnet / m;

  // Find earliest positive impact time with y = 0 (floor) or y = H (ceiling)
  const hitTime = targetY => {
    const dy = y0 - targetY; // 0.5*ay*t^2 + vy0*t + dy = 0
    if (Math.abs(ay) < 1e-14) {
      if (Math.abs(vy0) < 1e-14) return Infinity;
      const t = -dy / vy0;
      return t > 1e-12 ? t : Infinity;
    }
    const disc = vy0 * vy0 - 2 * ay * dy;
    if (disc < 0) return Infinity;
    const s = Math.sqrt(disc);
    const ts = [(-vy0 - s) / ay, (-vy0 + s) / ay].filter(t => t > 1e-12);
    return ts.length ? Math.min(...ts) : Infinity;
  };

  const tFloor = hitTime(0), tCeil = hitTime(H);
  // Already against a plate and moving or pushed into it: nothing below/above is ever reached
  const pressed = (y0 <= 0 && (vy0 < 0 || (vy0 === 0 && ay < 0))) ? 'floor (y = 0)' : (y0 >= H && (vy0 > 0 || (vy0 === 0 && ay > 0))) ? 'ceiling (y = H)' : '';
  let outcome = 'Floats / remains suspended (a_y = 0, v₀y = 0)', tHit = NaN;
  if (pressed) outcome = vy0 === 0 ? `Rests on the ${pressed}: the net force pushes it into the surface` : `Starts on the ${pressed} moving into it (impact at t = 0)`;
  else if (tFloor < tCeil && Number.isFinite(tFloor)) { outcome = 'HITS FLOOR (y = 0)'; tHit = tFloor; }
  else if (Number.isFinite(tCeil)) { outcome = 'HITS CEILING (y = H)'; tHit = tCeil; }

  const items = [
    ['Uniform Field $E_y$ (+ = up)', `${fmt(Ey, 5)} V/m (${fmt(Ey / 1e3, 4)} kV/m)`],
    ['Forces: $F_E$ / $F_g$ / Net $a_y$', `F_E = ${fmt(Fe, 4)} N | F_g = ${fmt(Fg, 4)} N | a_y = ${fmt(ay, 4)} m/s²`],
    ['Outcome', outcome, true]
  ];
  if (isPolar) {
    items.push(['Launch Components $(v_{0x}, v_{0y})$', `(${fmt(vx0, 4)}, ${fmt(vy0, 4)}) m/s`]);
  }
  if (!pressed && ay * vy0 < 0 && Math.abs(ay) > 1e-14) {
    const tApex = -vy0 / ay;
    const yApex = y0 + vy0 * tApex + 0.5 * ay * tApex * tApex;
    const tSameY = 2 * tApex;
    const RSameY = vx0 * tSameY;
    const lblApex = ay < 0 ? 'Apex $h_{\\max}$ (from $y=0$ / rise)' : 'Turnaround $y_{\\min}$';
    const before = t => !(t > tHit * (1 + 1e-9)); // reached before any impact (true when there is none)
    if (before(tApex)) items.push([lblApex, `${fmt(yApex, 5)} m (Δy = ${fmt(yApex - y0, 4)} m at t = ${fmt(tApex, 4)} s)`]);
    else items.push(['Apex / return to $y_0$', 'Not reached: the impact below comes first.']);
    if (Math.abs(vx0) > 1e-12 && before(tSameY)) items.push(['Range $R$ (back to $y_0$)', `${fmt(RSameY, 5)} m (t_R = ${fmt(tSameY, 4)} s)`]);
  }
  if (isNum(tHit)) {
    const vyHit = vy0 + ay * tHit;
    const vHit = Math.hypot(vx0, vyHit);
    const xHit = vx0 * tHit;
    const K = 0.5 * m * vHit * vHit;
    items.push(['Impact Time $t$ & Horiz. $x(t)$', `t = ${fmt(tHit, 5)} s | x = ${fmt(xHit, 5)} m`, true]);
    items.push(['Impact Speed $v$ & Kinetic Energy $K$', `v = ${fmt(vHit, 5)} m/s | K = ${fmt(K, 5)} J (${fmt(K / PHYS.e, 4)} eV)`, true]);
  }
  // Optional horizontal distance L (e.g. plate length): state of the particle when x = L
  const Lx = num('emL');
  if (isNum(Lx)) {
    if (Lx <= 0) items.push(['Horizontal distance $L$', 'L must be > 0 m.']);
    else if (!(vx0 > 1e-12)) items.push(['Horizontal distance $L$', 'Needs v₀x > 0 to reach x = L.']);
    else if (pressed) items.push(['Horizontal distance $L$', `It is against the ${pressed} from the start, so there is no free flight to x = L.`]);
    else {
      const tL = Lx / vx0;
      const yL = y0 + vy0 * tL + 0.5 * ay * tL * tL;
      const dyL = yL - y0, vyL = vy0 + ay * tL;
      const angL = Math.atan2(vyL, vx0) * 180 / Math.PI;
      const hitsFirst = isNum(tHit) && tHit < tL;
      items.push(['Time to $x = L$: $t = L/v_{0x}$', `${fmt(tL, 5)} s`]);
      items.push(['$y(L)$ & deflection $|\\Delta y|$' + (hitsFirst ? ' (if nothing were in the way)' : ''), `y = ${fmt(yL, 5)} m | Δy = ${fmt(dyL, 5)} m | |Δy| = ${fmt(Math.abs(dyL), 5)} m (${fmt(Math.abs(dyL) * 1e3, 4)} mm)`, true]);
      items.push(['$v_y(L)$ & exit angle', `v_y = ${fmt(vyL, 5)} m/s | ${fmt(Math.abs(angL), 4)}° ${angL < 0 ? 'below' : 'above'} +x (tanθ = v_y/v₀x)`, true]);
      items.push(['Reaches $x = L$?', hitsFirst
        ? `NO: ${outcome.replace('HITS', 'hits').replace(' (', ' at x = ' + fmt(vx0 * tHit, 4) + ' m (')} before x = L`
        : 'YES: stays between y = 0 and y = H up to x = L', true]);
    }
  }
  setOut('emOut', resGrid(items), 'ok');
}
function presetEm2025Q20() {
  $('emSrc').value = 'sheet'; $('emField').value = '5';
  $('emM').value = '50'; $('emMu').value = '1e-3';
  $('emQ').value = '1'; $('emQu').value = '1e-6';
  $('emGrav').value = '1'; $('emH').value = '2.5'; $('emY0').value = '1.25';
  $('emVx').value = '0'; $('emVy').value = '0';
  calcEFieldMotion();
}
function presetE2D() {
  $('emSrc').value = 'direct'; $('emField').value = '2000';
  $('emM').value = '1'; $('emMu').value = '9.1093837e-31';
  $('emQ').value = '-1'; $('emQu').value = '1.602176634e-19';
  $('emGrav').value = '0'; $('emH').value = '0.02'; $('emY0').value = '0.01';
  $('emVx').value = '1e7'; $('emVy').value = '0';
  calcEFieldMotion();
}

function calcElecDipole() {
  const q = num('dpQ'), d = num('dpDist'), pIn = num('dpP');
  const E = num('dpE'), thDeg = num('dpTh'), r = num('dpR'), thrDeg = num('dpThr');
  let p = isNum(pIn) ? pIn : (isNum(q) && isNum(d) ? Math.abs(q) * d : NaN);
  if (!isNum(p) || p <= 0) {
    setOut('dpDipOut', 'Enter positive (|q|, d) OR a positive dipole moment p.', 'err');
    return;
  }
  const items = [['Dipole Moment $p = qd$', `${fmt(p, 5)} C·m`, true]];
  if (isNum(pIn) && isNum(q) && !isNum(d) && q !== 0) items.push(['Solved Separation $d = p/|q|$', `${fmt(p / Math.abs(q), 5)} m`, true]);
  if (isNum(pIn) && isNum(d) && !isNum(q) && d > 0) items.push(['Solved Charge $|q| = p/d$', `${fmt(p / d, 5)} C`, true]);
  if (isNum(E) && isNum(thDeg)) {
    const th = thDeg * Math.PI / 180;
    const tau = p * E * Math.sin(th);
    const U = -p * E * Math.cos(th);
    const Wflip = 2 * p * E;
    items.push(['Torque $|\\tau| = pE \\sin\\theta$', `${fmt(Math.abs(tau), 5)} N·m`, true]);
    items.push(['Potential Energy $U = -pE \\cos\\theta$', `${fmt(U, 5)} J (${fmt(U / PHYS.e, 4)} eV)`, true]);
    items.push(['180° Flip Work $W = 2pE$', `${fmt(Math.abs(Wflip), 5)} J`]);
  }
  if (isNum(r) && r > 0 && isNum(thrDeg)) {
    const thr = thrDeg * Math.PI / 180;
    const Vp = PHYS.kC * p * Math.cos(thr) / (r * r);
    const Eaxis = 2 * PHYS.kC * p / (r * r * r);
    const Eeq = PHYS.kC * p / (r * r * r);
    items.push(['Far-Field Potential $V(r, \\theta_r)$', `${fmt(Vp, 5)} V`, true]);
    items.push(['Far-Field $|E|$ (Axial / Equatorial)', `${fmt(Eaxis, 4)} / ${fmt(Eeq, 4)} V/m`]);
  }
  setOut('dpDipOut', resGrid(items), 'ok');
}

