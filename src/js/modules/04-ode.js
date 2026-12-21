// ---------- MODULE 04: ODE SOLVER (RK4 / EULER-CROMER / EULER) & OSCILLATIONS ----------
function runOde1D() {
  const expr = $('odeExpr').value.trim();
  let y = num('odeY0'), v = num('odeV0'), tend = num('odeTend'), dt = num('odeDt');
  const method = $('odeMethod').value;
  if (![y, v, tend, dt].every(isNum) || dt <= 0 || tend <= 0) { setOut('odeOut', 'Check numeric parameters.', 'err'); return; }
  const nReq = Math.ceil(tend / dt - 1e-9);
  const steps = Math.min(nReq, 200000);
  if (nReq > steps) dt = tend / steps;
  const accel = (t, yv, vv) => evalMath(expr, { t, y: yv, v: vv });

  try { const test = accel(0, y, v); if (!isNum(test)) throw new Error('Non-numeric acceleration'); }
  catch (e) { setOut('odeOut', `ODE expression error: ${e.message}`, 'err'); return; }

  const pts = [[0, y]];
  const sampleEvery = Math.max(1, Math.floor(steps / 400));
  let yMax = y, yMin = y, vMax = Math.abs(v);
  const upCrossings = [], peaks = [], troughs = [];
  let prevY = y, prevV = v, divergedAt = NaN;
  // Starting at rest is an extremum: a maximum if the body is first pushed down, a minimum if up
  const a0 = accel(0, y, v);
  if (v === 0 && a0 !== 0) (a0 < 0 ? peaks : troughs).push(0);
  if (y === 0 && v > 0) upCrossings.push(0);

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const h = i === steps - 1 ? tend - t : dt;   // the last step lands exactly on t_end
    let ny, nv;
    if (method === 'rk4') {
      const k1y = v, k1v = accel(t, y, v);
      const k2y = v + 0.5 * h * k1v, k2v = accel(t + 0.5 * h, y + 0.5 * h * k1y, k2y);
      const k3y = v + 0.5 * h * k2v, k3v = accel(t + 0.5 * h, y + 0.5 * h * k2y, k3y);
      const k4y = v + h * k3v, k4v = accel(t + h, y + h * k3y, k4y);
      ny = y + (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      nv = v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    } else if (method === 'ec') {
      nv = v + accel(t, y, v) * h;
      ny = y + nv * h;
    } else {
      const a = accel(t, y, v);
      ny = y + v * h;
      nv = v + a * h;
    }
    if (!Number.isFinite(ny)) { divergedAt = t; break; }

    // Detect upward zero-crossing with linear interpolation
    if (prevY < 0 && ny >= 0) {
      const frac = -prevY / (ny - prevY);
      upCrossings.push(t + frac * h);
    }
    // Detect local maxima (v crosses from + to -) and minima (- to +)
    if (prevV > 0 && nv <= 0) peaks.push(t + h * prevV / (prevV - nv));
    if (prevV < 0 && nv >= 0) troughs.push(t + h * prevV / (prevV - nv));

    y = ny; v = nv; prevY = y; prevV = v;
    if (y > yMax) yMax = y;
    if (y < yMin) yMin = y;
    if (Math.abs(v) > vMax) vMax = Math.abs(v);
    if ((i + 1) % sampleEvery === 0 || i === steps - 1) pts.push([t + h, y]);
  }

  // A period is the time between two events of the same kind
  const gap = ev => ev.length >= 2 ? ev[ev.length - 1] - ev[ev.length - 2] : NaN;
  const moves = yMax - yMin > 1e-9 * Math.max(1, Math.abs(yMax));
  const T_est = moves ? [upCrossings, peaks, troughs].map(gap).find(isNum) ?? NaN : NaN;

  const items = [
    ['Exact Simulated Period $T$', isNum(T_est) ? `${fmt(T_est, 5)} s` : 'No full cycle in $t_{\\text{end}}$ (increase it to get a period)', true],
    ['Frequency $f = 1/T$', isNum(T_est) ? `${fmt(1 / T_est, 4)} Hz` : '—'],
    ['$y_{\\min}$ / $y_{\\max}$', `${fmt(yMin, 4)} / ${fmt(yMax, 4)}`],
    ['Max $|v|$', fmt(vMax, 4)],
    ['Final $y(t_{\\text{end}})$', fmt(y, 5)]
  ];
  const notes = [];
  if (nReq > steps) notes.push(`Step enlarged to dt = ${fmt(dt)} s: at most ${steps} steps are computed.`);
  if (isNum(divergedAt)) notes.push(`The solution diverged at t = ${fmt(divergedAt)} s; the values above stop there, not at t_end.`);
  // In expressions e and c are physical constants
  const bare = name => new RegExp(`(^|[^A-Za-z0-9_.])${name}(?![A-Za-z0-9_])`).test(expr);
  if (bare('e')) notes.push('e is the elementary charge (1.602e-19 C), not Euler\'s number: write exp(-t).');
  if (bare('c')) notes.push('c is the speed of light (2.998e8 m/s): use a number for a damping constant.');
  if (notes.length) items.push(['⚠ Note', notes.join('<br>'), true]);
  setOut('odeOut', resGrid(items), notes.length ? 'warn' : 'ok');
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
  const v0 = num('dpV0'), ang = num('dpAng'), y0 = num('dpY0');
  const yfRaw = $('dpYf')?.value?.trim();
  const yf = (yfRaw === '' || yfRaw == null) ? 0 : Number(yfRaw);
  const m = num('dpM'), D = num('dpD'), vw = num('dpWind') || 0, g = PHYS.g;
  if (![v0, ang, y0, yf, m, D, vw].every(isNum) || m <= 0 || D < 0 || v0 < 0) {
    setOut('dpOut', 'Enter valid numeric parameters (m > 0, D ≥ 0, v₀ ≥ 0).', 'err');
    return;
  }

  const rad = ang * Math.PI / 180;
  const kDrag = D / m;
  const deriv = (vx, vy) => {
    const vrx = vx - vw, vry = vy, vr = Math.hypot(vrx, vry);
    return [vx, vy, -kDrag * vr * vrx, -g - kDrag * vr * vry];
  };
  const rk4Step = (x, y, vx, vy, h) => {
    const k1 = deriv(vx, vy);
    const k2 = deriv(vx + 0.5 * h * k1[2], vy + 0.5 * h * k1[3]);
    const k3 = deriv(vx + 0.5 * h * k2[2], vy + 0.5 * h * k2[3]);
    const k4 = deriv(vx + h * k3[2], vy + h * k3[3]);
    return [
      x + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      y + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      vx + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
      vy + (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])
    ];
  };

  let x = 0, y = y0, vx = v0 * Math.cos(rad), vy = v0 * Math.sin(rad), t = 0;
  const maxTime = 120, maxSteps = 1000000, vTerm = kDrag > 0 ? Math.sqrt(g / kDrag) : 0;
  // Step well below the drag time scale m/(D v), otherwise RK4 blows up for strong drag
  const stepFor = (vx, vy) => Math.min(0.005, 0.1 / (kDrag * Math.max(Math.hypot(vx - vw, vy), vTerm)) || 0.005);
  const ptsDrag = [[x, y]];
  let apex = { x, y, t }, apexFound = vy <= 0;
  let landed = false, aboveYf = y0 > yf;
  let xLand = x, yLand = y, vxLand = vx, vyLand = vy, tLand = t;
  let nextSample = 0.02;

  // Handle degenerate launch exactly at or below landing height with non-positive vy
  if (y0 <= yf && vy <= 0) {
    landed = (y0 === yf);
  } else {
    for (let i = 1; i <= maxSteps && t < maxTime - 1e-9; i++) {
      const dt = stepFor(vx, vy);
      const [nx, ny, nvx, nvy] = rk4Step(x, y, vx, vy, dt);
      if (![nx, ny, nvx, nvy].every(Number.isFinite)) break;

      if (!apexFound && vy > 0 && nvy <= 0) {
        const fracA = vy / (vy - nvy);
        const [ax, ay] = rk4Step(x, y, vx, vy, fracA * dt);
        apex = { x: ax, y: ay, t: t + fracA * dt };
        apexFound = true;
      }

      if (ny > yf) aboveYf = true;

      if (aboveYf && y >= yf && ny <= yf && nvy <= 0) {
        const frac = (y !== ny) ? (y - yf) / (y - ny) : 0;
        tLand = t + frac * dt;
        xLand = x + frac * (nx - x);
        yLand = yf;
        vxLand = vx + frac * (nvx - vx);
        vyLand = vy + frac * (nvy - vy);
        ptsDrag.push([xLand, yLand]);
        landed = true;
        break;
      }

      x = nx; y = ny; vx = nvx; vy = nvy; t += dt;
      if (t >= nextSample - 1e-9) { ptsDrag.push([x, y]); nextSample += 0.02; }
    }
  }
  if (!landed && ptsDrag[ptsDrag.length - 1][0] !== x) ptsDrag.push([x, y]);

  // Vacuum comparison to landing height yf
  const vx0 = v0 * Math.cos(rad), vy0 = v0 * Math.sin(rad);
  const discVac = vy0 * vy0 + 2 * g * (y0 - yf);
  const vacReaches = discVac >= 0 && (vy0 + Math.sqrt(discVac)) >= 0;
  let tVac = NaN, rangeVac = NaN;
  const ptsVac = [];
  if (vacReaches) {
    tVac = (vy0 + Math.sqrt(discVac)) / g;
    rangeVac = vx0 * tVac;
    for (let i = 0; i <= 50; i++) {
      const ti = tVac * i / 50;
      ptsVac.push([vx0 * ti, y0 + vy0 * ti - 0.5 * g * ti * ti]);
    }
  }

  const speedLand = Math.hypot(vxLand, vyLand);
  const angLand = Math.atan2(vyLand, vxLand) * 180 / Math.PI;
  const items = landed ? [
    ['Range w/ Drag (vs Vacuum)', `${fmt(xLand, 5)} m${vacReaches ? ` (vac: ${fmt(rangeVac, 5)} m)` : ' (vac: never reaches y_f)'}`, true],
    ['Flight Time w/ Drag', `${fmt(tLand, 5)} s${vacReaches ? ` (vac: ${fmt(tVac, 5)} s)` : ''}`],
    ['Apex (x, y, t)', `(${fmt(apex.x, 4)}, ${fmt(apex.y, 4)}) m at t = ${fmt(apex.t, 4)} s`, true],
    ['Impact Speed & Angle', `${fmt(speedLand, 5)} m/s at ${fmt(angLand, 3)}°`]
  ] : [
    ['Status', `Did not reach y_f = ${fmt(yf, 4)} m within ${fmt(Math.min(t, maxTime), 4)} s (max y = ${fmt(apex.y, 4)} m)`, true],
    ['Apex (x, y, t)', `(${fmt(apex.x, 4)}, ${fmt(apex.y, 4)}) m at t = ${fmt(apex.t, 4)} s`],
    ['Vacuum Check', vacReaches ? `Reaches y_f in ${fmt(tVac, 4)} s` : `Also cannot reach y_f = ${fmt(yf, 4)} m`]
  ];

  setOut('dpOut', resGrid(items), landed ? 'ok' : 'warn');
  const series = [{ name: 'RK4 Drag & Wind', pts: ptsDrag }];
  if (ptsVac.length) series.push({ name: 'Vacuum (no drag)', pts: ptsVac, dashed: true });
  drawPlot('dpCanvas', series, { xlabel: 'x (m)', ylabel: 'y (m)' });
}

