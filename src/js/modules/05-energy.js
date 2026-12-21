// ---------- MODULE 05: WORK, ENERGY, COLLISIONS & LENNARD-JONES ----------
function calcEnergy() {
  const m = num('enM'), g = PHYS.g;
  const vU = $('enVu') ? parseFloat($('enVu').value) : 1;
  const cSpec = num('enC');
  let k = num('enK'), v1 = isNum(num('enV1')) ? num('enV1') * vU : NaN, y1 = num('enY1'), x1 = num('enX1');
  let v2 = isNum(num('enV2')) ? num('enV2') * vU : NaN, y2 = num('enY2'), x2 = num('enX2'), W = num('enW');
  let I = $('enI') ? num('enI') : 0, w1 = $('enW1') ? num('enW1') : 0, w2 = $('enW2') ? num('enW2') : 0;
  const Fd = $('enFd') ? num('enFd') : NaN, dist = $('enDist') ? num('enDist') : NaN;
  const hasDrag = isNum(Fd) && isNum(dist);
  if (hasDrag && (Fd < 0 || dist < 0)) { setOut('enOut', 'Drag force F_d and distance d must be ≥ 0.', 'err'); return; }
  if (!isNum(m) || m <= 0) { setOut('enOut', 'Mass m must be > 0.', 'err'); return; }
  if (isNum(I) && I < 0) { setOut('enOut', 'Moment of inertia I must be ≥ 0.', 'err'); return; }

  const Wdrag = hasDrag ? -Fd * dist : 0;
  const vars = hasDrag ? [k, v1, y1, x1, v2, y2, x2, I, w1, w2] : [k, v1, y1, x1, v2, y2, x2, W, I, w1, w2];
  const blanks = vars.filter(v => !isNum(v)).length;

  // Direct constant-drag warming check (e.g. Training 2025 Q13): all state vars filled, F_d & d given
  if (hasDrag && blanks === 0) {
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    const items = [
      ['Drag/Friction Work $W_{\\text{nc}} = -F_d d$', `${fmt(Wdrag, 5)} J (${fmt(Wdrag / 1e3, 4)} kJ)`, true],
      ['Thermal Energy $Q = |W_{\\text{nc}}| = F_d d$', `${fmt(-Wdrag, 5)} J (${fmt(-Wdrag / 1e3, 4)} kJ)`, true],
      ['Mechanical Energy $E_1 \\to E_2$', `${fmt(E1, 5)} J → ${fmt(E2, 5)} J`]
    ];
    if (isNum(cSpec) && cSpec > 0) {
      items.push(['Temperature Rise $\\Delta T = |W_{\\text{nc}}|/(mc)$', `${fmt(-Wdrag / (m * cSpec), 5)} K (°C)`, true]);
    }
    setOut('enOut', resGrid(items), 'ok');
    return;
  }

  if (blanks !== 1) {
    setOut('enOut', hasDrag
      ? 'With F_d & d set (W_nc = −F_d·d), leave 0 or 1 of (k, v₁, y₁, x₁, v₂, y₂, x₂, I, ω₁, ω₂) blank.'
      : 'Leave EXACTLY ONE of (k, v₁, y₁, x₁, v₂, y₂, x₂, W_other, I, ω₁, ω₂) blank to solve.', 'err');
    return;
  }

  const Wuse = hasDrag ? Wdrag : W;
  let solvedLbl = '', solvedVal = '';
  if (!isNum(v2)) {
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    const K2 = E1 + Wuse - (0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2);
    if (K2 < 0) {
      if (hasDrag) {
        const items = [
          ['Drag/Friction Work $W_{\\text{nc}} = -F_d d$', `${fmt(Wdrag, 5)} J (${fmt(Wdrag / 1e3, 4)} kJ)`, true],
          ['Thermal Energy $Q = |W_{\\text{nc}}| = F_d d$', `${fmt(-Wdrag, 5)} J (${fmt(-Wdrag / 1e3, 4)} kJ)`, true],
          ['Note ($v_2$ unsolved)', `F_d·d (${fmt(-Wdrag, 4)} J) > E₁ (${fmt(E1, 4)} J), so K₂ < 0`]
        ];
        if (isNum(cSpec) && cSpec > 0) {
          items.push(['Temperature Rise $\\Delta T = |W_{\\text{nc}}|/(mc)$', `${fmt(-Wdrag / (m * cSpec), 5)} K (°C)`, true]);
        }
        setOut('enOut', resGrid(items), 'warn');
        return;
      }
      setOut('enOut', `Impossible! Final K₂,trans = ${fmt(K2)} J < 0 (not enough energy to reach state 2).`, 'err');
      return;
    }
    v2 = Math.sqrt(2 * K2 / m);
    solvedLbl = 'Final Speed $v_2$'; solvedVal = `${fmt(v2, 5)} m/s (${fmt(v2 * 3.6, 4)} km/h)`;
  } else if (!isNum(v1)) {
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    const K1 = E2 - Wuse - (0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1);
    if (K1 < 0) { setOut('enOut', `Impossible! Required K₁,trans = ${fmt(K1)} J < 0.`, 'err'); return; }
    v1 = Math.sqrt(2 * K1 / m);
    solvedLbl = 'Initial Speed $v_1$'; solvedVal = `${fmt(v1, 5)} m/s (${fmt(v1 * 3.6, 4)} km/h)`;
  } else if (!hasDrag && !isNum(W)) {
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    W = E2 - E1;
    solvedLbl = 'Non-Conservative Work $W_{\\text{other}} = E_2 - E_1$'; solvedVal = `${fmt(W, 5)} J (${fmt(W / 1e3, 4)} kJ)`;
  } else if (!isNum(y2)) {
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    y2 = (E1 + Wuse - 0.5 * m * v2 * v2 - 0.5 * I * w2 * w2 - 0.5 * k * x2 * x2) / (m * g);
    solvedLbl = 'Final Height $y_2$'; solvedVal = `${fmt(y2, 5)} m`;
  } else if (!isNum(y1)) {
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    y1 = (E2 - Wuse - 0.5 * m * v1 * v1 - 0.5 * I * w1 * w1 - 0.5 * k * x1 * x1) / (m * g);
    solvedLbl = 'Initial Height $y_1$'; solvedVal = `${fmt(y1, 5)} m`;
  } else if (!isNum(x2)) {
    if (k <= 0) { setOut('enOut', 'Spring constant k must be > 0 to solve for x₂.', 'err'); return; }
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    const Us2 = E1 + Wuse - 0.5 * m * v2 * v2 - 0.5 * I * w2 * w2 - m * g * y2;
    if (Us2 < 0) { setOut('enOut', `Impossible! Final spring energy U_s2 = ${fmt(Us2)} J < 0.`, 'err'); return; }
    x2 = Math.sqrt(2 * Us2 / k);
    solvedLbl = 'Final Spring Stretch $|x_2|$'; solvedVal = `${fmt(x2, 5)} m`;
  } else if (!isNum(x1)) {
    if (k <= 0) { setOut('enOut', 'Spring constant k must be > 0 to solve for x₁.', 'err'); return; }
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    const Us1 = E2 - Wuse - 0.5 * m * v1 * v1 - 0.5 * I * w1 * w1 - m * g * y1;
    if (Us1 < 0) { setOut('enOut', `Impossible! Initial spring energy U_s1 = ${fmt(Us1)} J < 0.`, 'err'); return; }
    x1 = Math.sqrt(2 * Us1 / k);
    solvedLbl = 'Initial Spring Stretch $|x_1|$'; solvedVal = `${fmt(x1, 5)} m`;
  } else if (!isNum(k)) {
    const dx2 = 0.5 * (x2 * x2 - x1 * x1);
    if (Math.abs(dx2) < 1e-12) { setOut('enOut', 'Cannot solve for k when |x₁| = |x₂|.', 'err'); return; }
    k = (0.5 * m * (v1 * v1 - v2 * v2) + 0.5 * I * (w1 * w1 - w2 * w2) + m * g * (y1 - y2) + Wuse) / dx2;
    if (k < 0) { setOut('enOut', `Solved k = ${fmt(k, 4)} N/m < 0 — check energies/signs.`, 'err'); return; }
    solvedLbl = 'Spring Constant $k$'; solvedVal = `${fmt(k, 5)} N/m`;
  } else if (!isNum(w2)) {
    if (I <= 0) { setOut('enOut', 'Moment of inertia I must be > 0 to solve for ω₂.', 'err'); return; }
    const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
    const Kr2 = E1 + Wuse - (0.5 * m * v2 * v2 + m * g * y2 + 0.5 * k * x2 * x2);
    if (Kr2 < 0) { setOut('enOut', `Impossible! Final rotational K₂,rot = ${fmt(Kr2)} J < 0.`, 'err'); return; }
    w2 = Math.sqrt(2 * Kr2 / I);
    solvedLbl = 'Final Angular Speed $|\\omega_2|$'; solvedVal = `${fmt(w2, 5)} rad/s`;
  } else if (!isNum(w1)) {
    if (I <= 0) { setOut('enOut', 'Moment of inertia I must be > 0 to solve for ω₁.', 'err'); return; }
    const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
    const Kr1 = E2 - Wuse - (0.5 * m * v1 * v1 + m * g * y1 + 0.5 * k * x1 * x1);
    if (Kr1 < 0) { setOut('enOut', `Impossible! Required initial K₁,rot = ${fmt(Kr1)} J < 0.`, 'err'); return; }
    w1 = Math.sqrt(2 * Kr1 / I);
    solvedLbl = 'Initial Angular Speed $|\\omega_1|$'; solvedVal = `${fmt(w1, 5)} rad/s`;
  } else if (!isNum(I)) {
    const dw2 = 0.5 * (w2 * w2 - w1 * w1);
    if (Math.abs(dw2) < 1e-12) { setOut('enOut', 'Cannot solve for I when |ω₁| = |ω₂|.', 'err'); return; }
    I = (0.5 * m * (v1 * v1 - v2 * v2) + m * g * (y1 - y2) + 0.5 * k * (x1 * x1 - x2 * x2) + Wuse) / dw2;
    if (I < 0) { setOut('enOut', `Solved I = ${fmt(I, 4)} kg·m² < 0 — check energies/signs.`, 'err'); return; }
    solvedLbl = 'Moment of Inertia $I$'; solvedVal = `${fmt(I, 5)} kg·m²`;
  }

  const E1 = 0.5 * m * v1 * v1 + 0.5 * I * w1 * w1 + m * g * y1 + 0.5 * k * x1 * x1;
  const E2 = 0.5 * m * v2 * v2 + 0.5 * I * w2 * w2 + m * g * y2 + 0.5 * k * x2 * x2;
  const Wfinal = hasDrag ? Wdrag : W;
  const items = [
    [solvedLbl, solvedVal, true],
    ['Mechanical Energy $E_1 \\to E_2$', `${fmt(E1, 5)} J → ${fmt(E2, 5)} J`],
    ['Thermal Energy Generated ($-W_{\\text{nc}}$)', `${fmt(-Wfinal, 5)} J (${fmt(-Wfinal / 1e3, 4)} kJ)`]
  ];
  if (I > 0 && (w1 !== 0 || w2 !== 0)) {
    items.push(['Rotational KE $\\frac{1}{2}I\\omega_1^2 \\to \\frac{1}{2}I\\omega_2^2$', `${fmt(0.5 * I * w1 * w1, 4)} J → ${fmt(0.5 * I * w2 * w2, 4)} J`]);
  }
  if (hasDrag && isNum(W) && W !== 0) items.push(['Note', 'Used $W_{\\text{nc}} = -F_d d$ (ignored $W_{\\text{other}}$ field).']);
  if (isNum(cSpec) && cSpec > 0 && Wfinal < 0) {
    items.push(['Temperature Rise $\\Delta T = |W_{\\text{nc}}|/(mc)$', `${fmt(-Wfinal / (m * cSpec), 5)} K (°C)`, true]);
  }
  setOut('enOut', resGrid(items), 'ok');
}
// Training 2025 Q7 curves: l = 20 m, k = 100 N/m, mg = 500 N, plotted until the lowest point x = 40 m
function showBungeePlot() {
  $('bungeeBox').style.display = '';
  const xs = Array.from({ length: 81 }, (_, i) => i / 2);
  const Ug = x => 0.5 * (20 - x), Uel = x => 0.05 * Math.max(0, x - 20) ** 2;   // kJ
  drawPlot('bungeeCanvas', [
    { name: '(i) gravitational PE', pts: xs.map(x => [x, Ug(x)]) },
    { name: '(ii) elastic PE', pts: xs.map(x => [x, Uel(x)]) },
    { name: '(iii) kinetic', pts: xs.map(x => [x, 10 - Ug(x) - Uel(x)]) },
    { name: '(iv) total', pts: xs.map(x => [x, 10]) }
  ], { xlabel: 'fallen distance x (m)', ylabel: 'energy (kJ)' });
}

function presetTrain25Q6() {
  $('enM').value = '95.3'; $('enVu').value = '1'; $('enK').value = '0';
  $('enV1').value = '0'; $('enY1').value = '130'; $('enX1').value = '0';
  $('enV2').value = '28'; $('enY2').value = '0'; $('enX2').value = '0';
  if ($('enI')) { $('enI').value = '0'; $('enW1').value = '0'; $('enW2').value = '0'; $('enFd').value = ''; $('enDist').value = ''; }
  $('enW').value = ''; $('enC').value = '';
  calcEnergy();
}
function presetDec25Q8() {
  $('enM').value = '70'; $('enVu').value = '0.2777777778'; $('enK').value = '0';
  $('enV1').value = '45'; $('enY1').value = '0'; $('enX1').value = '0';
  $('enV2').value = '30'; $('enY2').value = '5'; $('enX2').value = '0';
  if ($('enI')) { $('enI').value = '0'; $('enW1').value = '0'; $('enW2').value = '0'; $('enFd').value = ''; $('enDist').value = ''; }
  $('enW').value = ''; $('enC').value = '';
  calcEnergy();
}

function calcCollision() {
  const u1 = parseFloat($('colV1u')?.value || '1'), u2 = parseFloat($('colV2u')?.value || '1');
  // Speeds are magnitudes; the direction selectors give the sign (+ = right).
  const d1 = parseFloat($('colV1d')?.value || '1'), d2 = parseFloat($('colV2d')?.value || '1');
  const m1 = num('colM1'), m2 = num('colM2'), e = num('colE');
  let v1 = num('colV1'), v2 = num('colV2');
  if (![m1, v1, m2, v2, e].every(isNum)) { setOut('colOut', 'Enter both masses, both initial velocities and e.', 'err'); return; }
  if (m1 <= 0 || m2 <= 0) { setOut('colOut', 'Masses must be > 0 kg.', 'err'); return; }
  if (v1 < 0 || v2 < 0) { setOut('colOut', 'Enter speeds as positive numbers and choose the direction with the → Right / ← Left selectors.', 'err'); return; }
  if (e < 0 || e > 1) { setOut('colOut', 'Restitution e must be between 0 (stick together) and 1 (elastic).', 'err'); return; }
  v1 *= u1 * d1; v2 *= u2 * d2;   // → signed m/s (+ = right)
  const pTot = m1 * v1 + m2 * v2;
  // floating-point leftovers (e.g. 4e-16 J in an elastic collision) print as 0
  const clean = (x, scale) => Math.abs(x) <= 1e-12 * scale ? 0 : x;
  const vMax = Math.max(Math.abs(v1), Math.abs(v2));
  const v1f = clean((m1 * v1 + m2 * v2 + m2 * e * (v2 - v1)) / (m1 + m2), vMax);
  const v2f = clean((m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / (m1 + m2), vMax);
  const Ki = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  const Kf = 0.5 * m1 * v1f * v1f + 0.5 * m2 * v2f * v2f;
  const dK = clean(Kf - Ki, Ki);
  const pctLost = Ki > 0 ? (-dK / Ki) * 100 : 0;
  const vel = v => `${fmt(v, 5)} m/s (${fmt(v * 3.6, 4)} km/h)${v > 0 ? ' → right' : v < 0 ? ' ← left' : ' at rest'}`;
  const J = x => Math.abs(x) >= 1e4 ? `${fmt(x / 1e3, 4)} kJ` : `${fmt(x, 4)} J`;
  const rows = e === 0
    ? [['Common final velocity $v$ (stuck together)', vel(v1f), true]]
    : [['Final velocity of $m_1$, $v_{1f}$', vel(v1f), true], ['Final velocity of $m_2$, $v_{2f}$', vel(v2f), true]];
  const sgn = v => `${v > 0 ? '+' : ''}${fmt(v, 5)}`;
  setOut('colOut', resGrid(rows.concat([
    ['Signed velocities used ($+$ = right)', `v₁ = ${sgn(v1)} m/s, v₂ = ${sgn(v2)} m/s`],
    ['Total momentum $p$ (conserved)', `${fmt(pTot, 5)} kg·m/s${pTot > 0 ? ' → right' : pTot < 0 ? ' ← left' : ''}`],
    ['Kinetic energy before → after', `${J(Ki)} → ${J(Kf)}`],
    ['$\\Delta K = K_f - K_i$', `${J(dK)} (${fmt(pctLost, 3)}% lost)`]
  ])), 'ok');
}
function presetColQ8() {
  $('colM1').value = '7500'; $('colV1').value = '10'; $('colV1u').value = '1'; $('colV1d').value = '1';
  $('colM2').value = '30000'; $('colV2').value = '0'; $('colV2u').value = '1'; $('colV2d').value = '1'; $('colE').value = '0';
  calcCollision();
}
function presetColCars() {
  // 1000 kg car at 10 m/s rear-ends a stopped 1000 kg car; they lock together ⇒ v = 5 m/s
  $('colM1').value = '1000'; $('colV1').value = '10'; $('colV1u').value = '1'; $('colV1d').value = '1';
  $('colM2').value = '1000'; $('colV2').value = '0'; $('colV2u').value = '1'; $('colV2d').value = '1'; $('colE').value = '0';
  calcCollision();
}
function presetColHeadOn() {
  // 2 kg ball → 3 m/s hits 1 kg ball ← 3 m/s head-on; they stick: p = 6 − 3 = 3 ⇒ v = 1 m/s → right
  $('colM1').value = '2'; $('colV1').value = '3'; $('colV1u').value = '1'; $('colV1d').value = '1';
  $('colM2').value = '1'; $('colV2').value = '3'; $('colV2u').value = '1'; $('colV2d').value = '-1'; $('colE').value = '0';
  calcCollision();
}

function calcDoubleBlock() {
  const m = num('blkM'), v = num('blkV'), M1 = num('blkM1'), M2 = num('blkM2');
  if (![m, v, M1, M2].every(isNum) || m <= 0 || M1 <= 0 || M2 <= 0) {
    setOut('blkOut', 'Enter positive masses m, M₁, M₂ and valid bullet speed v.', 'err'); return;
  }
  const v2 = (m / (M1 + M2 + m)) * v;
  const v1 = ((M2 + m) / (M1 + M2 + m)) * v;
  setOut('blkOut', resGrid([
    ['Bullet speed after $M_1$: $v_1$', `${fmt(v1)} m/s`, true],
    ['Common speed of $M_1$ & $(M_2+m)$: $v_2$', `${fmt(v2)} m/s`, true],
    ['Assumption', 'Frictionless surface; $M_1$ and $(M_2+m)$ reach equal final speed $v_2$']
  ]), 'ok');
}

function calcLJ() {
  const U0 = num('ljU0'), x0 = num('ljX0'), x = num('ljX');
  if (![U0, x0, x].every(isNum) || x <= 0 || x0 <= 0) { setOut('ljOut', 'Inputs must be positive.', 'err'); return; }
  const r = x0 / x;
  const U = 4 * U0 * (Math.pow(r, 12) - Math.pow(r, 6));
  // F = -dU/dx = 4U0 * [ 12*x0^12/x^13 - 6*x0^6/x^7 ]
  const F = 4 * U0 * (12 * Math.pow(r, 12) - 6 * Math.pow(r, 6)) / (x * 1e-9);
  const xEq = Math.pow(2, 1 / 6) * x0;
  const dir = F > 0 ? 'Repulsive (+x)' : F < 0 ? 'Attractive (−x)' : 'Equilibrium (F = 0)';
  setOut('ljOut', resGrid([
    ['Equilibrium $x_{\\text{eq}} = 2^{1/6} x_0$', `${fmt(xEq, 4)} nm (U_min = −U₀ = ${fmt(-U0, 3)} J)`, true],
    [`$U(${x}\\text{ nm})$`, `${fmt(U, 4)} J`],
    [`Force $F(${x}\\text{ nm})$`, `${fmt(F, 4)} N — ${dir}`, true]
  ]), 'ok');

  const pts = [];
  for (let i = 0; i <= 100; i++) {
    const xi = x0 * (0.94 + 1.56 * i / 100);
    const ri = x0 / xi;
    const ui = 4 * (Math.pow(ri, 12) - Math.pow(ri, 6));
    pts.push([xi, Math.min(ui, 3)]);
  }
  drawPlot('ljCanvas', [{ name: 'U(x) / U₀', pts }], { xlabel: 'Distance x (nm)', ylabel: 'U / U₀', ymin: -1.2, ymax: 3 });
}


// ---------- Pendulum / vertical circle launched with speed v₀ at the bottom (June 2025 Q10) ----------
// θ measured from straight down: 90° = string horizontal, 180° = top.
// v² = v₀² − 2gR(1 − cosθ);  T = m v²/R + m g cosθ  (string must stay taut: T ≥ 0)
function calcPendLaunch() {
  const m = num('plM'), R = num('plR'), v0 = num('plV0'), th = num('plTh'), g = PHYS.g;
  if (![m, R, v0, th].every(isNum) || m <= 0 || R <= 0 || v0 < 0) { setOut('plOut', 'Enter m > 0, R > 0, v₀ ≥ 0 and θ.', 'err'); return; }
  if (th < 0 || th > 180) { setOut('plOut', 'θ must be between 0° (bottom) and 180° (top).', 'err'); return; }
  let c = Math.cos(th * Math.PI / 180); if (Math.abs(c) < 1e-12) c = 0;   // exact 0 at 90°
  const v0sq = v0 * v0;
  // How far along the circle does the bob get while the string is taut?
  let reach = 180, why = 'completes the full circle (v₀ ≥ √(5gR))';
  if (v0sq <= 2 * g * R) { reach = Math.acos(1 - v0sq / (2 * g * R)) * 180 / Math.PI; why = 'swings up and stops (v = 0)'; }
  else if (v0sq < 5 * g * R) { reach = Math.acos((2 * g * R - v0sq) / (3 * g * R)) * 180 / Math.PI; why = 'string goes slack (T = 0) and the bob leaves the circle'; }
  const rows = [
    ['Highest angle on circle', `${fmt(reach, 4)}° — ${why}`],
    ['Min $v_0$ for full loop $\\sqrt{5gR}$', `${fmt(Math.sqrt(5 * g * R))} m/s`],
    ['Tension at bottom $T_0 = m(g + v_0^2/R)$', `${fmt(m * (g + v0sq / R))} N`]
  ];
  if (th > reach + 1e-9) {
    rows.unshift(['⚠ Not reached', `The bob never reaches θ = ${fmt(th, 4)}° on the circle.`]);
    setOut('plOut', resGrid(rows), 'err'); return;
  }
  const vsq = v0sq - 2 * g * R * (1 - c), T = m * vsq / R + m * g * c;
  setOut('plOut', resGrid([
    ['Height above bottom $h = R(1 - \\cos\\theta)$', `${fmt(R * (1 - c))} m`],
    ['Speed at $\\theta$', `${fmt(Math.sqrt(Math.max(0, vsq)))} m/s`],
    ['String tension at $\\theta$', `${fmt(T)} N`, true],
    ['$= m v^2/R + m g \\cos\\theta$', `${fmt(m * vsq / R)} + ${fmt(m * g * c)} N`]
  ].concat(rows)), 'ok');
}
function presetJune25Q10() {
  $('plM').value = '1.00'; $('plR').value = '1.00'; $('plV0').value = '10.0'; $('plTh').value = '90';
  calcPendLaunch();
}

// ---------- Two-Body Explosion / Decay / Spring Release (June 2025 Q11 & Q12) ----------
// Total momentum stays 0: m_A v_A = m_B v_B (opposite directions); released energy → kinetic energy.
function calcSpringRelease() {
  const muRaw = $('srMu')?.value || '1';
  const mScale = muRaw === 'u' ? PHYS.u : parseFloat(muRaw);
  const euRaw = $('srEu')?.value || '1';
  const eScale = euRaw === 'e' ? PHYS.e : (euRaw === 'MeV' ? 1e6 * PHYS.e : parseFloat(euRaw));
  const eUnitLbl = $('srEu')?.options[$('srEu').selectedIndex]?.text || 'J';

  const mARaw = num('srMA'), mBRaw = num('srMB'), mode = $('srMode').value;
  if (!isNum(mARaw) || !isNum(mBRaw) || mARaw <= 0 || mBRaw <= 0) { setOut('srOut', 'Enter both masses (> 0).', 'err'); return; }
  const mA = mARaw * mScale, mB = mBRaw * mScale;
  let vA, vB, E;
  if (mode === 'vB' || mode === 'vA') {
    const known = num('srV');
    if (!isNum(known) || known < 0) { setOut('srOut', 'Enter the known speed (≥ 0).', 'err'); return; }
    if (mode === 'vB') { vB = known; vA = mB * vB / mA; } else { vA = known; vB = mA * vA / mB; }
    E = 0.5 * mA * vA * vA + 0.5 * mB * vB * vB;
  } else {
    E = mode === 'E' ? num('srE') * eScale : 0.5 * num('srK') * num('srX') ** 2;
    if (!isNum(E) || E < 0) { setOut('srOut', mode === 'E' ? 'Enter the released energy E ≥ 0.' : 'Enter spring constant k and compression x.', 'err'); return; }
    // E = ½mA vA² + ½mB vB², mA vA = mB vB  ⇒  vA = √(2E·mB / (mA(mA + mB)))
    vA = Math.sqrt(2 * E * mB / (mA * (mA + mB))); vB = mA * vA / mB;
  }
  const KA = 0.5 * mA * vA * vA, KB = 0.5 * mB * vB * vB;
  const fracA = E > 0 ? KA / E : mB / (mA + mB);
  const fracB = E > 0 ? KB / E : mA / (mA + mB);
  const eDisp = x => euRaw === '1' ? `${fmt(x)} J` : `${fmt(x / eScale)} ${eUnitLbl} (${fmt(x)} J)`;
  setOut('srOut', resGrid([
    ['Speed of $A$ / Speed of $B$', `v_A = ${fmt(vA)} m/s | v_B = ${fmt(vB)} m/s (opposite)`, true],
    ['KE Split $K_A$ / $K_B$', `K_A = ${eDisp(KA)} | K_B = ${eDisp(KB)}`, true],
    ['Fractional Split $K_A/E$ & $K_B/E$', `${fmt(fracA, 4)} (${(fracA * 100).toFixed(2)}%) / ${fmt(fracB, 4)} (${(fracB * 100).toFixed(2)}%)`, true],
    ['Momentum $p_A = p_B$', `${fmt(mA * vA)} kg·m/s (total = 0)`],
    ['Mass ratio $m_B / m_A$ ($= K_A / K_B$)', fmt(mB / mA, 4)],
    ['Total Energy Released $E$', eDisp(E)]
  ]), 'ok');
}
function presetJune25Q11() {
  $('srMA').value = '2.00'; $('srMB').value = '6.00'; $('srMu').value = '1';
  $('srMode').value = 'vB'; $('srV').value = '1.00'; $('srEu').value = '1';
  calcSpringRelease();
}
function presetAlphaDecay() {
  $('srMA').value = '4'; $('srMB').value = '222'; $('srMu').value = 'u';
  $('srMode').value = 'E'; $('srE').value = '5'; $('srEu').value = 'MeV';
  calcSpringRelease();
}

// ---------- Ballistic Pendulum (L10 Slide 31) ----------
function calcBallisticPend() {
  const g = PHYS.g;
  let m = num('bpM'), M = num('bpMB'), vb = num('bpVb'), va = num('bpVa');
  let h = num('bpH'), th = num('bpTh'), L = num('bpL');
  if (isNum(m) && m <= 0) { setOut('bpOut', 'Bullet mass m must be > 0.', 'err'); return; }
  if (isNum(M) && M <= 0) { setOut('bpOut', 'Block mass M must be > 0.', 'err'); return; }
  if (isNum(vb) && vb < 0) { setOut('bpOut', 'Bullet speed v_b must be ≥ 0.', 'err'); return; }
  if (isNum(va) && va < 0) { setOut('bpOut', 'v_after must be ≥ 0.', 'err'); return; }
  if (isNum(h) && h < 0) { setOut('bpOut', 'Height h_max must be ≥ 0.', 'err'); return; }
  if (isNum(L) && L <= 0) { setOut('bpOut', 'String length L must be > 0.', 'err'); return; }
  if (isNum(th) && (th < 0 || th > 180)) { setOut('bpOut', 'Angle θ_max must be between 0° and 180°.', 'err'); return; }

  for (let iter = 0; iter < 5; iter++) {
    if (!isNum(h) && isNum(L) && isNum(th)) h = L * (1 - Math.cos(th * Math.PI / 180));
    if (!isNum(th) && isNum(h) && isNum(L)) {
      if (h > 2 * L) { setOut('bpOut', `h_max = ${fmt(h)} m > 2L = ${fmt(2 * L)} m — swings over the top!`, 'err'); return; }
      th = Math.acos(Math.max(-1, Math.min(1, 1 - h / L))) * 180 / Math.PI;
    }
    if (!isNum(L) && isNum(h) && isNum(th) && th > 0) {
      const denom = 1 - Math.cos(th * Math.PI / 180);
      if (denom > 1e-12) L = h / denom;
    }
    if (!isNum(va) && isNum(h)) va = Math.sqrt(2 * g * h);
    if (!isNum(h) && isNum(va)) h = (va * va) / (2 * g);
    if (!isNum(vb) && isNum(m) && isNum(M) && isNum(va)) vb = ((m + M) / m) * va;
    if (!isNum(va) && isNum(m) && isNum(M) && isNum(vb)) va = (m / (m + M)) * vb;
    if (!isNum(m) && isNum(M) && isNum(vb) && isNum(va)) {
      if (vb <= va) { setOut('bpOut', 'Need v_b > v_after to solve for bullet mass m.', 'err'); return; }
      m = (M * va) / (vb - va);
    }
    if (!isNum(M) && isNum(m) && isNum(vb) && isNum(va)) {
      if (va <= 0) { setOut('bpOut', 'Need v_after > 0 to solve for block mass M.', 'err'); return; }
      M = m * (vb / va - 1);
    }
  }
  if (![m, M, vb, va, h].every(isNum)) {
    setOut('bpOut', 'Insufficient inputs — provide enough knowns among (m, M, v_b, v_after, h_max, θ_max, L).', 'err');
    return;
  }
  const Ki = 0.5 * m * vb * vb, Ka = 0.5 * (m + M) * va * va;
  const lossPct = Ki > 0 ? ((Ki - Ka) / Ki) * 100 : 0;
  const rows = [
    ['Bullet Speed $v_b$', `${fmt(vb, 5)} m/s`, true],
    ['Combined Speed $v_{\\text{after}}$', `${fmt(va, 5)} m/s`, true],
    ['Max Height $h_{\\max}$', `${fmt(h, 5)} m (${fmt(h * 100, 4)} cm)`, true],
    ['Masses ($m_{\\text{bullet}}, M_{\\text{block}}$)', `m = ${fmt(m, 5)} kg | M = ${fmt(M, 5)} kg`],
    ['KE Lost in Impact', `${fmt(Ki - Ka, 4)} J (${fmt(lossPct, 3)}% lost; Ki=${fmt(Ki, 4)} → Kf=${fmt(Ka, 4)} J)`]
  ];
  if (isNum(th)) rows.push(['Max Swing Angle $\\theta_{\\max}$', `${fmt(th, 4)}°`]);
  if (isNum(L)) {
    rows.push(['Tension Right After Impact', `${fmt((m + M) * (g + va * va / L), 5)} N`]);
    if (h > 2 * L) rows.push(['Warning', '$h_{\\max} \\gt 2L$ — pendulum swings over the top!']);
  }
  setOut('bpOut', resGrid(rows), 'ok');
}
function presetBallistic() {
  $('bpM').value = '0.01'; $('bpMB').value = '2'; $('bpVb').value = '';
  $('bpVa').value = ''; $('bpH').value = '0.08'; $('bpTh').value = ''; $('bpL').value = '1.0';
  calcBallisticPend();
}

function calcImpulse2D() {
  const m = num('impM'), dt = num('impDt');
  const v1 = $('impV1').value.trim().split(/[\s,;]+/).filter(Boolean).map(Number);
  const v2 = $('impV2').value.trim().split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!isNum(m) || m <= 0 || !isNum(dt) || dt <= 0 || v1.length < 2 || v2.length < 2 || !v1.every(isNum) || !v2.every(isNum)) {
    setOut('impOut', 'Enter positive m, Δt and 2D vectors (vx, vy) for v₁ and v₂.', 'err');
    return;
  }
  const jx = m * (v2[0] - v1[0]), jy = m * (v2[1] - v1[1]);
  const jMag = Math.hypot(jx, jy);
  const fx = jx / dt, fy = jy / dt, fMag = jMag / dt;
  const ang = Math.atan2(jy, jx) * 180 / Math.PI;
  const p1 = m * Math.hypot(v1[0], v1[1]), p2 = m * Math.hypot(v2[0], v2[1]);
  const K1 = (p1 * p1) / (2 * m), K2 = (p2 * p2) / (2 * m);
  setOut('impOut', resGrid([
    ['Impulse $\\vec{J} = \\Delta\\vec{p} = (J_x, J_y)$', `(${fmt(jx, 4)}, ${fmt(jy, 4)}) N·s  (|J| = ${fmt(jMag, 5)} N·s)`, true],
    ['Average Force $\\vec{F}_{\\text{avg}} = \\vec{J}/\\Delta t$', `(${fmt(fx, 4)}, ${fmt(fy, 4)}) N  (|F| = ${fmt(fMag, 5)} N)`, true],
    ['Direction Angle of $\\vec{J}$ & $\\vec{F}_{\\text{avg}}$', `${fmt(ang, 3)}°`],
    ['$K = p^2/(2m)$: $K_1 \\to K_2$ ($\\Delta K$)', `${fmt(K1, 4)} → ${fmt(K2, 4)} J (ΔK = ${fmt(K2 - K1, 4)} J)`]
  ]), 'ok');
}

function calcWorkPower() {
  const F = num('wpF'), ang = num('wpAng'), s = num('wpS'), t = num('wpT'), v = num('wpV');
  if (!isNum(F) || !isNum(ang)) { setOut('wpOut', 'Enter Force F and angle φ.', 'err'); return; }
  const c = Math.cos(ang * Math.PI / 180);
  const items = [];
  if (isNum(s)) {
    const W = F * s * c;
    items.push(['Work $W = Fs\\cos\\phi$', `${fmt(W, 5)} J (${fmt(W / 1e3, 4)} kJ)`, true]);
    if (isNum(t) && t > 0) items.push(['Average Power $P_{\\text{avg}} = W/t$', `${fmt(W / t, 5)} W (${fmt(W / (t * 1e3), 4)} kW)`, true]);
  }
  if (isNum(v)) {
    const Pinst = F * v * c;
    items.push(['Instantaneous Power $P = Fv\\cos\\phi$', `${fmt(Pinst, 5)} W (${fmt(Pinst / 1e3, 4)} kW)`, true]);
  }
  if (!items.length) { setOut('wpOut', 'Enter displacement s and/or speed v.', 'err'); return; }
  setOut('wpOut', resGrid(items), 'ok');
}

function calcGenPotWork() {
  const mode = $('pwMode').value;
  const expr = $('pwExpr').value.trim();
  const xq = num('pwXq'), x1 = num('pwX1'), x2 = num('pwX2');
  if (!expr || ![xq, x1, x2].every(isNum) || x2 <= x1) {
    setOut('pwOut', 'Enter valid expression f(x), query x_q, and interval x₁ < x₂.', 'err');
    return;
  }
  const f = x => evalMath(expr, { x });
  try { if (!isNum(f(xq))) throw new Error('Non-numeric'); }
  catch (e) { setOut('pwOut', `Expression error: ${e.message}`, 'err'); return; }

  const pts = [];
  const Nplot = 120;
  for (let i = 0; i <= Nplot; i++) {
    const xi = x1 + (x2 - x1) * i / Nplot;
    const yi = f(xi);
    if (isNum(yi) && Math.abs(yi) < 1e12) pts.push([xi, yi]);
  }

  if (mode === 'U') {
    const h = Math.max(Math.abs(xq) * 1e-5, 1e-6);
    const Uq = f(xq);
    const dU = (f(xq + h) - f(xq - h)) / (2 * h);
    const d2U = (f(xq + h) - 2 * Uq + f(xq - h)) / (h * h);
    const Fq = -dU;
    // Find equilibria dU/dx = 0 via sign change + bisection
    const eqs = [];
    const Ns = 200, dx = (x2 - x1) / Ns;
    const deriv = x => { const hh = Math.max(Math.abs(x) * 1e-5, 1e-6); return (f(x + hh) - f(x - hh)) / (2 * hh); };
    let prevX = x1, prevD = deriv(x1);
    for (let i = 1; i <= Ns; i++) {
      const cx = x1 + i * dx, cd = deriv(cx);
      if (isNum(prevD) && isNum(cd) && prevD * cd <= 0) {
        let lo = prevX, hi = cx, dlo = prevD;
        for (let k = 0; k < 25; k++) {
          const mid = 0.5 * (lo + hi), dm = deriv(mid);
          if (dlo * dm <= 0) hi = mid; else { lo = mid; dlo = dm; }
        }
        const xr = 0.5 * (lo + hi);
        if (!eqs.length || Math.abs(xr - eqs[eqs.length - 1].x) > 1e-3) {
          const hh = 1e-4;
          const curv = (f(xr + hh) - 2 * f(xr) + f(xr - hh)) / (hh * hh);
          eqs.push({ x: xr, type: curv > 1e-6 ? 'stable' : curv < -1e-6 ? 'unstable' : 'neutral' });
        }
      }
      prevX = cx; prevD = cd;
    }
    const eqTxt = eqs.length ? eqs.map(e => `x=${fmt(e.x, 4)} (${e.type})`).join(', ') : 'None in [x₁, x₂]';
    setOut('pwOut', resGrid([
      [`$U(x_q = ${xq})$`, `${fmt(Uq, 5)} J`],
      ['Force $F = -dU/dx$ at $x_q$', `${fmt(Fq, 5)} N`, true],
      ['Stiffness $k_{\\text{eff}} = d^2U/dx^2$', `${fmt(d2U, 4)} N/m (${d2U > 0 ? 'concave up' : d2U < 0 ? 'concave down' : 'inflection'})`],
      ['Equilibria ($dU/dx = 0$) in $[x_1, x_2]$', eqTxt, true]
    ]), 'ok');
    drawPlot('pwCanvas', [{ name: 'U(x) [J]', pts }], { xlabel: 'x (m)', ylabel: 'U(x) [J]' });
  } else {
    // Simpson's rule for W = ∫_{x1}^{x2} F(x) dx
    const Nint = 400, h = (x2 - x1) / Nint;
    let sum = f(x1) + f(x2);
    for (let i = 1; i < Nint; i++) sum += (i % 2 === 0 ? 2 : 4) * f(x1 + i * h);
    const W = (h / 3) * sum;
    setOut('pwOut', resGrid([
      [`Work $W = \\int F(x)\\,dx$ on $[${x1}, ${x2}]$`, `${fmt(W, 5)} J`, true],
      ['Potential Energy Change $\\Delta U = -W$', `${fmt(-W, 5)} J`, true],
      [`Force $F(x_q = ${xq})$`, `${fmt(f(xq), 5)} N`]
    ]), 'ok');
    drawPlot('pwCanvas', [{ name: 'F(x) [N]', pts, fillZero: true }], { xlabel: 'x (m)', ylabel: 'F(x) [N]' });
  }
}
