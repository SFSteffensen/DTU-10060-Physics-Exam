// ---------- MODULE 10: ELECTROSTATICS & CIRCUITS ----------
function calcCharges() {
  const lines = $('chgList').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const qs = [];
  for (const l of lines) {
    const p = l.split(/[,\s]+/).map(Number);
    if (p.length >= 4 && p.every(isNum)) qs.push({ q: p[0], x: p[1], y: p[2], z: p[3] });
  }
  const P = $('chgP').value.split(/[,\s]+/).map(Number);
  const q0 = num('chgQ0') || 0;
  if (!qs.length || P.length < 3) { setOut('chgOut', 'Enter source charges and field point P(x,y,z).', 'err'); return; }
  let Ex = 0, Ey = 0, Ez = 0, V = 0;
  for (const c of qs) {
    const dx = P[0] - c.x, dy = P[1] - c.y, dz = P[2] - c.z;
    const r = Math.hypot(dx, dy, dz);
    if (r === 0) continue;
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
  setOut('chgOut', html, 'ok');
}

function calcFieldDist() {
  const lam = num('edLam'), z = num('edZ'), sig = num('edSig'), dV = num('edDV'), part = $('edPart').value;
  const Eline = lam / (2 * Math.PI * PHYS.eps0 * z);
  const Eplane = sig / (2 * PHYS.eps0);
  const Eplates = sig / PHYS.eps0;
  const pmap = { proton: [PHYS.e, PHYS.mp], electron: [PHYS.e, PHYS.me], alpha: [2 * PHYS.e, 6.644657e-27] };
  const [q, m] = pmap[part];
  const v = Math.sqrt(2 * q * Math.abs(dV) / m);
  setOut('edOut', resGrid([
    ['Infinite Line $E = \\frac{\\lambda}{2\\pi\\varepsilon_0 z}$', `${fmt(Eline, 5)} V/m`],
    ['Single Plane $E = \\frac{\\sigma}{2\\varepsilon_0}$', `${fmt(Eplane, 5)} V/m`],
    ['Parallel Plates ($\\pm\\sigma$): $E = \\frac{\\sigma}{\\varepsilon_0}$', `${fmt(Eplates, 5)} V/m`, true],
    [`Speed after $\\Delta V =$ ${dV} V (${part})`, `${fmt(v, 5)} m/s (${fmt(v / PHYS.c * 100, 3)}% c)`, true]
  ]), 'ok');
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
  const La = num('rrLa'), Da = num('rrDa'), Lb = num('rrLb'), Db = num('rrDb'), rRatio = num('rrRho') || 1;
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

function calcWire() {
  const rho0 = num('wrRho'), L = num('wrL'), dmm = num('wrD'), alp = num('wrAlp'), dT = num('wrDT') || 0, I = num('wrI'), n = num('wrN');
  if (![rho0, L, dmm, I, n].every(isNum) || rho0 <= 0 || L <= 0 || dmm <= 0 || n <= 0) {
    setOut('wrOut', 'Enter positive ρ₀, L, d, n and numeric I.', 'err');
    return;
  }
  const A = Math.PI * Math.pow((dmm * 1e-3) / 2, 2);
  const rho = rho0 * (1 + alp * dT);
  const sigma = 1 / rho;
  const R = rho * L / A;
  const V = I * R, P = I * V;
  const J = I / A, E_int = rho * J;
  const vd = I / (n * PHYS.e * A);
  setOut('wrOut', resGrid([
    ['Resistance $R(T)$', `${fmt(R, 5)} Ω (ρ = ${fmt(rho, 4)} Ω·m, σ = ${fmt(sigma, 4)} S/m)`, true],
    ['Voltage Drop $V$ / Power $P$', `${fmt(V, 4)} V | ${fmt(P, 4)} W`],
    ['Current Density $J$ / Field $E = \\rho J$', `J = ${fmt(J, 4)} A/m² | E = ${fmt(E_int, 4)} V/m`],
    ['Drift Velocity $v_d = \\frac{I}{nqA}$', `${fmt(vd, 4)} m/s (${fmt(vd * 1e3, 4)} mm/s)`, true]
  ]), 'ok');
}

function calcOhm() {
  let V = num('ohmV'), I = num('ohmI'), R = num('ohmR'), P = num('ohmP');
  const k = [V, I, R, P].filter(isNum).length;
  if (k < 2) { setOut('ohmOut', 'Enter any 2 of (V, I, R, P).', 'err'); return; }
  if (isNum(V) && isNum(R)) { I = V / R; P = V * I; }
  else if (isNum(V) && isNum(I)) { R = V / I; P = V * I; }
  else if (isNum(I) && isNum(R)) { V = I * R; P = I * I * R; }
  else if (isNum(P) && isNum(V)) { I = P / V; R = V / I; }
  else if (isNum(P) && isNum(I)) { V = P / I; R = V / I; }
  else if (isNum(P) && isNum(R)) { I = Math.sqrt(P / R); V = I * R; }
  setOut('ohmOut', resGrid([
    ['Voltage $V$', `${fmt(V, 5)} V`, true],
    ['Current $I$', `${fmt(I, 5)} A`, true],
    ['Resistance $R$', `${fmt(R, 5)} Ω`, true],
    ['Power $P$', `${fmt(P, 5)} W`, true]
  ]), 'ok');
}

function calcResNet() {
  const arr = $('resList').value.split(/[\s,;]+/).map(Number).filter(x => isNum(x) && x > 0);
  if (!arr.length) return;
  const Rs = arr.reduce((a, b) => a + b, 0);
  const Rp = 1 / arr.reduce((a, b) => a + 1 / b, 0);
  setOut('resNetOut', resGrid([
    ['Series $R_{\\text{eq}} = \\sum R_i$', `${fmt(Rs, 5)} Ω`, true],
    ['Parallel $R_{\\text{eq}} = (\\sum 1/R_i)^{-1}$', `${fmt(Rp, 5)} Ω`, true]
  ]), 'ok');
}

function calcEFieldMotion() {
  const src = $('emSrc').value;
  const fIn = num('emField');
  const m = num('emM') * parseFloat($('emMu').value);
  const q = num('emQ') * parseFloat($('emQu').value);
  const useG = $('emGrav').value === '1';
  const H = num('emH'), y0 = num('emY0');
  const vx0 = num('emVx') || 0, vy0 = num('emVy') || 0;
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
  let outcome = 'Floats / remains suspended (a_y = 0, v₀y = 0)', tHit = NaN, yHit = y0;
  if (tFloor < tCeil && Number.isFinite(tFloor)) { outcome = 'HITS FLOOR (y = 0)'; tHit = tFloor; yHit = 0; }
  else if (Number.isFinite(tCeil)) { outcome = 'HITS CEILING (y = H)'; tHit = tCeil; yHit = H; }

  const items = [
    ['Uniform Field $E_y$ (+ = up)', `${fmt(Ey, 5)} V/m (${fmt(Ey / 1e3, 4)} kV/m)`],
    ['Forces: $F_E$ / $F_g$ / Net $a_y$', `F_E = ${fmt(Fe, 4)} N | F_g = ${fmt(Fg, 4)} N | a_y = ${fmt(ay, 4)} m/s²`],
    ['Outcome', outcome, true]
  ];
  if (isNum(tHit)) {
    const vyHit = vy0 + ay * tHit;
    const vHit = Math.hypot(vx0, vyHit);
    const xHit = vx0 * tHit;
    const K = 0.5 * m * vHit * vHit;
    items.push(['Impact Time $t$ & Horiz. $x(t)$', `t = ${fmt(tHit, 5)} s | x = ${fmt(xHit, 5)} m`, true]);
    items.push(['Impact Speed $v$ & Kinetic Energy $K$', `v = ${fmt(vHit, 5)} m/s | K = ${fmt(K, 5)} J (${fmt(K / PHYS.e, 4)} eV)`, true]);
  }
  setOut('emOut', resGrid(items), 'ok');
}
function preset2025Q20() {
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

