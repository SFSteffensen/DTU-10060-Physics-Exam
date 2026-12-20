// ---------- MODULE 04: ODE SOLVER (RK4 / EULER-CROMER / EULER) & OSCILLATIONS ----------
function runOde1D() {
  const expr = $('odeExpr').value.trim();
  let y = num('odeY0'), v = num('odeV0'), tend = num('odeTend'), dt = num('odeDt');
  const method = $('odeMethod').value;
  if (![y, v, tend, dt].every(isNum) || dt <= 0 || tend <= 0) { setOut('odeOut', 'Check numeric parameters.', 'err'); return; }
  const steps = Math.min(Math.ceil(tend / dt), 200000);
  const accel = (t, yv, vv) => evalMath(expr, { t, y: yv, v: vv });

  try { const test = accel(0, y, v); if (!isNum(test)) throw new Error('Non-numeric acceleration'); }
  catch (e) { setOut('odeOut', `ODE expression error: ${e.message}`, 'err'); return; }

  const pts = [[0, y]];
  const sampleEvery = Math.max(1, Math.floor(steps / 400));
  let yMax = y, yMin = y, vMax = Math.abs(v);
  const upCrossings = [], peaks = [];
  let prevY = y, prevV = v;

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    let ny, nv;
    if (method === 'rk4') {
      const k1y = v, k1v = accel(t, y, v);
      const k2y = v + 0.5 * dt * k1v, k2v = accel(t + 0.5 * dt, y + 0.5 * dt * k1y, k2y);
      const k3y = v + 0.5 * dt * k2v, k3v = accel(t + 0.5 * dt, y + 0.5 * dt * k2y, k3y);
      const k4y = v + dt * k3v, k4v = accel(t + dt, y + dt * k3y, k4y);
      ny = y + (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      nv = v + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    } else if (method === 'ec') {
      nv = v + accel(t, y, v) * dt;
      ny = y + nv * dt;
    } else {
      const a = accel(t, y, v);
      ny = y + v * dt;
      nv = v + a * dt;
    }
    if (!Number.isFinite(ny)) break;

    // Detect upward zero-crossing with linear interpolation
    if (prevY < 0 && ny >= 0) {
      const frac = -prevY / (ny - prevY);
      upCrossings.push(t + frac * dt);
    }
    // Detect local maxima (v crosses from + to -)
    if (prevV > 0 && nv <= 0) {
      const frac = prevV / (prevV - nv);
      peaks.push(t + frac * dt);
    }

    y = ny; v = nv; prevY = y; prevV = v;
    if (y > yMax) yMax = y;
    if (y < yMin) yMin = y;
    if (Math.abs(v) > vMax) vMax = Math.abs(v);
    if ((i + 1) % sampleEvery === 0) pts.push([(i + 1) * dt, y]);
  }

  let T_est = NaN;
  if (upCrossings.length >= 2) T_est = upCrossings[upCrossings.length - 1] - upCrossings[upCrossings.length - 2];
  else if (peaks.length >= 2) T_est = peaks[peaks.length - 1] - peaks[peaks.length - 2];
  else if (peaks.length === 1 && num('odeV0') === 0) T_est = peaks[0];

  const items = [
    ['Exact Simulated Period $T$', isNum(T_est) ? `${fmt(T_est, 5)} s` : 'No full cycle in $t_{\\text{end}}$', true],
    ['Frequency $f = 1/T$', isNum(T_est) ? `${fmt(1 / T_est, 4)} Hz` : '—'],
    ['$y_{\\min}$ / $y_{\\max}$', `${fmt(yMin, 4)} / ${fmt(yMax, 4)}`],
    ['Max $|v|$', fmt(vMax, 4)],
    ['Final $y(t_{\\text{end}})$', fmt(y, 5)]
  ];
  setOut('odeOut', resGrid(items), 'ok');
  drawPlot('odeCanvas', [{ name: 'y(t)', pts }], { xlabel: 'Time t (s)', ylabel: 'y(t) [rad or m]' });
}
function presetOdeQ4() {
  $('odeExpr').value = '-(3*g/(2*1.00)) * sin(y)';
  $('odeDeg').value = '45';
  $('odeY0').value = (45 * Math.PI / 180).toFixed(10);
  $('odeV0').value = '0';
  $('odeTend').value = '6';
  $('odeDt').value = '0.001';
  $('odeMethod').value = 'rk4';
  runOde1D();
}
function presetOdeSimple() {
  $('odeExpr').value = '-(g/1.00) * sin(y)';
  $('odeDeg').value = '30';
  $('odeY0').value = (30 * Math.PI / 180).toFixed(10);
  $('odeV0').value = '0'; $('odeTend').value = '8'; $('odeDt').value = '0.001';
  runOde1D();
}
function presetOdeDriven() {
  $('odeExpr').value = '(-25*y - 0.5*v + 5*sin(4.8*t)) / 1.0';
  $('odeDeg').value = ''; $('odeY0').value = '0'; $('odeV0').value = '0';
  $('odeTend').value = '20'; $('odeDt').value = '0.005';
  runOde1D();
}

function calcOscillator() {
  const m = num('oscM'), k = num('oscK'), b = num('oscB') || 0, F0 = num('oscF0') || 0, wd = num('oscWd') || 0;
  if (!isNum(m) || !isNum(k) || m <= 0 || k <= 0 || b < 0 || F0 < 0 || wd < 0) {
    setOut('oscOut', 'Enter positive m, k and non-negative b, F₀, ω_d.', 'err');
    return;
  }
  const w0 = Math.sqrt(k / m), T0 = 2 * Math.PI / w0, bCrit = 2 * Math.sqrt(k * m);
  const zeta = b / bCrit;
  const regime = b === 0 ? 'Undamped' : zeta < 1 ? 'Underdamped' : Math.abs(zeta - 1) < 1e-6 ? 'Critically damped' : 'Overdamped';
  const denom = Math.hypot(k - m * wd * wd, b * wd);
  const amp = denom > 0 ? F0 / denom : Infinity;
  const phiDeg = Math.atan2(b * wd, k - m * wd * wd) * 180 / Math.PI;
  const items = [
    ['Natural $\\omega_0$ / $f_0$ / $T_0$', `${fmt(w0, 4)} rad/s | ${fmt(w0 / (2 * Math.PI), 4)} Hz | ${fmt(T0, 4)} s`, true],
    ['Damping Ratio $\\zeta$ (Regime)', `${fmt(zeta, 4)} (${regime})`],
    ['Critical Damping $b_c$ / $Q$-Factor', `${fmt(bCrit, 4)} kg/s | Q = ${b > 0 ? fmt(Math.sqrt(k * m) / b, 4) : '∞'}`]
  ];
  if (zeta > 0 && zeta < 1) {
    const wDamp = w0 * Math.sqrt(1 - zeta * zeta);
    items.push(['Damped $\\omega_{\\text{damped}}$ / $T_{\\text{damped}}$', `${fmt(wDamp, 4)} rad/s | ${fmt(2 * Math.PI / wDamp, 4)} s`]);
  }
  if (zeta < Math.SQRT1_2) {
    const wRes = w0 * Math.sqrt(1 - 2 * zeta * zeta);
    items.push(['Amplitude Resonance $\\omega_{\\text{res}}$', `${fmt(wRes, 4)} rad/s`]);
  }
  items.push(['Steady-State Amp $A(\\omega_d)$ & Phase $\\phi$', `${fmt(amp, 4)} m | φ = ${fmt(phiDeg, 3)}°`, true]);
  setOut('oscOut', resGrid(items), 'ok');
}

function calcPhysPend() {
  const g = PHYS.g;
  let I = num('ppI'), m = num('ppM'), d = num('ppD'), T0 = num('ppT');
  const angDeg = num('ppAng');
  const blanks = [I, m, d, T0].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('ppOut', 'Leave EXACTLY ONE of (I, m, d, T₀) blank to solve.', 'err');
    return;
  }
  if ((isNum(I) && I <= 0) || (isNum(m) && m <= 0) || (isNum(d) && d <= 0) || (isNum(T0) && T0 <= 0)) {
    setOut('ppOut', 'All entered pendulum quantities (I, m, d, T₀) must be strictly positive.', 'err');
    return;
  }
  const c2 = 4 * Math.PI * Math.PI;
  const solvedI = !isNum(I), solvedM = !isNum(m), solvedD = !isNum(d), solvedT = !isNum(T0);
  if (solvedT) T0 = 2 * Math.PI * Math.sqrt(I / (m * g * d));
  else if (solvedI) I = (T0 * T0 * m * g * d) / c2;
  else if (solvedM) m = (c2 * I) / (T0 * T0 * g * d);
  else if (solvedD) d = (c2 * I) / (T0 * T0 * m * g);

  const Leff = I / (m * d);
  const w0 = 2 * Math.PI / T0;
  const items = [
    ['Small-Angle Period $T_0$ (uses $g$=' + fmt(g, 4) + ')', `${fmt(T0, 5)} s (ω₀ = ${fmt(w0, 4)} rad/s)`, solvedT],
    ['Moment of Inertia $I$', `${fmt(I, 5)} kg·m²`, solvedI],
    ['Mass $m$ / Pivot–CM dist $d$', `${fmt(m, 5)} kg | d = ${fmt(d, 5)} m`, solvedM || solvedD],
    ['Equivalent Simple Length $L_{\\text{eff}} = I/(md)$', `${fmt(Leff, 5)} m`]
  ];
  if (isNum(angDeg) && Math.abs(angDeg) > 0 && Math.abs(angDeg) < 180) {
    const th = Math.abs(angDeg) * Math.PI / 180;
    // Exact elliptic integral K(sin(th/2)) via AGM (exact for any angle < 180°)
    let a = 1, b = Math.cos(th / 2);
    for (let k = 0; k < 12; k++) { const na = 0.5 * (a + b), nb = Math.sqrt(a * b); a = na; b = nb; }
    const Texact = T0 / a;
    const pct = (Texact / T0 - 1) * 100;
    items.push([`Exact Large-Angle $T(\\theta_0 = ${fmt(angDeg, 3)}^\\circ)$`, `${fmt(Texact, 5)} s (+${fmt(pct, 3)}% vs small-angle)`, true]);
  }
  setOut('ppOut', resGrid(items), 'ok');
}
function presetPpRod() {
  $('ppI').value = (1 / 3).toFixed(8); $('ppM').value = '1'; $('ppD').value = '0.5'; $('ppT').value = ''; $('ppAng').value = '45';
  calcPhysPend();
}
function presetPpSimple() {
  $('ppI').value = '1'; $('ppM').value = '1'; $('ppD').value = '1'; $('ppT').value = ''; $('ppAng').value = '30';
  calcPhysPend();
}
function presetPpDisk() {
  $('ppI').value = (1.5 * 1 * 0.25).toFixed(6); $('ppM').value = '1'; $('ppD').value = '0.5'; $('ppT').value = ''; $('ppAng').value = '15';
  calcPhysPend();
}

function runDragProj() {
  const v0 = num('dpV0'), ang = num('dpAng'), y0 = num('dpY0'), m = num('dpM'), D = num('dpD'), vw = num('dpWind') || 0, g = PHYS.g;
  const rad = ang * Math.PI / 180;
  let x = 0, y = y0, vx = v0 * Math.cos(rad), vy = v0 * Math.sin(rad), t = 0, dt = 0.005;
  const ptsDrag = [[x, y]];
  let yMax = y;
  while (y >= 0 && t < 120) {
    const vrx = vx - vw, vry = vy, vr = Math.hypot(vrx, vry);
    const ax = -(D / m) * vr * vrx, ay = -g - (D / m) * vr * vry;
    vx += ax * dt; vy += ay * dt; x += vx * dt; y += vy * dt; t += dt;
    if (y > yMax) yMax = y;
    if (Math.round(t / dt) % 4 === 0) ptsDrag.push([x, Math.max(0, y)]);
  }
  // Vacuum comparison
  const tVac = (v0 * Math.sin(rad) + Math.sqrt((v0 * Math.sin(rad)) ** 2 + 2 * g * y0)) / g;
  const ptsVac = [];
  for (let i = 0; i <= 50; i++) {
    const ti = tVac * i / 50;
    ptsVac.push([v0 * Math.cos(rad) * ti, y0 + v0 * Math.sin(rad) * ti - 0.5 * g * ti * ti]);
  }
  setOut('dpOut', resGrid([
    ['Range w/ Drag (vs Vacuum)', `${fmt(x)} m (vac: ${fmt(v0 * Math.cos(rad) * tVac)} m)`, true],
    ['Flight Time w/ Drag', `${fmt(t)} s (vac: ${fmt(tVac)} s)`],
    ['Max Height w/ Drag', `${fmt(yMax)} m`],
    ['Impact Speed w/ Drag', `${fmt(Math.hypot(vx, vy))} m/s`]
  ]), 'ok');
  drawPlot('dpCanvas', [
    { name: 'With Drag & Wind', pts: ptsDrag },
    { name: 'Vacuum (no drag)', pts: ptsVac, dashed: true }
  ], { xlabel: 'x (m)', ylabel: 'y (m)' });
}

