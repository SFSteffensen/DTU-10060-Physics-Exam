// ---------- MODULE 11: MAGNETISM, RHR, VELOCITY SELECTOR, BIOT-SAVART, LENZ & FARADAY ----------
function vecName(v) {
  const [x, y, z] = v;
  const m = Math.hypot(x, y, z);
  if (m < 1e-12) return 'ZERO (parallel vectors → no cross product!)';
  const dirs = [];
  if (Math.abs(x) > 1e-9) dirs.push(x > 0 ? '+x (Right →)' : '−x (Left ←)');
  if (Math.abs(y) > 1e-9) dirs.push(y > 0 ? '+y (Up ↑)' : '−y (Down ↓)');
  if (Math.abs(z) > 1e-9) dirs.push(z > 0 ? '+z (Out of page ⊙)' : '−z (Into page ⊗)');
  return dirs.join(' + ');
}

function parseVec3(str) {
  const p = (str || '').split(/[,\s]+/).filter(Boolean).map(Number);
  return (p.length >= 3 && p.slice(0, 3).every(isNum)) ? [p[0], p[1], p[2]] : null;
}

function syncRhrVecFromSel(which) {
  const sel = $(which === 'A' ? 'rhrA' : 'rhrB');
  const inp = $(which === 'A' ? 'rhrAvec' : 'rhrBvec');
  if (!sel || !inp || sel.value === 'custom') return;
  inp.value = sel.value.split(',').join(', ');
  calcRHR();
}

function onRhrModeChange() {
  const mode = $('rhrMode').value;
  if ($('rhrLblA')) { $('rhrLblA').innerHTML = mode === 'inverse' ? 'Velocity $\\vec{v}$' : 'Vector $\\vec{A}$ ($v, l, \\mu, r$)'; renderMath($('rhrLblA')); }
  if ($('rhrLblB')) { $('rhrLblB').innerHTML = mode === 'inverse' ? 'Force $\\vec{F}$' : 'Vector $\\vec{B}$ ($B$ or $F$)'; renderMath($('rhrLblB')); }
  calcRHR();
}

function calcRHR() {
  const mode = $('rhrMode').value, s = num('rhrS');
  const selA = $('rhrA').value, selB = $('rhrB').value;
  const A = selA === 'custom' ? parseVec3($('rhrAvec')?.value) : selA.split(',').map(Number);
  const B = selB === 'custom' ? parseVec3($('rhrBvec')?.value) : selB.split(',').map(Number);
  if (!A || !B) {
    setOut('rhrOut', 'Enter valid 3D vectors (Ax, Ay, Az) and (Bx, By, Bz).', 'err');
    return;
  }
  const magA = Math.hypot(...A), magB = Math.hypot(...B);
  if (mode === 'inverse') {
    if (!isNum(s) || s === 0) { setOut('rhrOut', 'Enter non-zero signed charge q (e.g. +1 or −1).', 'err'); return; }
    if (magA < 1e-12 || magB < 1e-12) { setOut('rhrOut', 'Both v and F must be non-zero vectors.', 'err'); return; }
    const dotVF = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
    if (Math.abs(dotVF) / (magA * magB) > 1e-3) {
      setOut('rhrOut', `Impossible magnetic force: v · F = ${fmt(dotVF, 4)} ≠ 0. A pure magnetic force F = q(v × B) is ALWAYS perpendicular to v!`, 'err');
      return;
    }
    // u = F / q = v x B  =>  B_perp = (u x v) / |v|^2
    const u = [B[0] / s, B[1] / s, B[2] / s];
    const uxv = [
      u[1] * A[2] - u[2] * A[1],
      u[2] * A[0] - u[0] * A[2],
      u[0] * A[1] - u[1] * A[0]
    ];
    const v2 = magA * magA;
    const Bperp = [uxv[0] / v2, uxv[1] / v2, uxv[2] / v2];
    setOut('rhrOut', resGrid([
      [`Input $\\vec{v}$ & $\\vec{F}$ ($q =$ ${s})`, `v=(${A.map(x => fmt(x, 3)).join(', ')}) | F=(${B.map(x => fmt(x, 3)).join(', ')})`],
      ['Deduced $\\vec{B}_{\\perp}$ Direction', `${vecName(Bperp)}  (${Bperp.map(x => fmt(x, 4)).join(', ')})`, true],
      ['Note', 'Any parallel component B∥ along v gives zero force (v × B∥ = 0).']
    ]), 'ok');
    return;
  }

  if ((mode === 'lorentz' || mode === 'wire') && !isNum(s)) {
    setOut('rhrOut', mode === 'lorentz' ? 'Enter the signed charge q (e.g. +1, or −1 for an electron): its sign decides the force direction.' : 'Enter the signed current I (e.g. +1 or −1): its sign decides the force direction.', 'err');
    return;
  }
  const cx = A[1] * B[2] - A[2] * B[1];
  const cy = A[2] * B[0] - A[0] * B[2];
  const cz = A[0] * B[1] - A[1] * B[0];
  const cmag = Math.hypot(cx, cy, cz);
  const mult = (mode === 'lorentz' || mode === 'wire') ? s : 1;
  const R = [mult * cx, mult * cy, mult * cz];
  const flipNote = (mode === 'lorentz' && s < 0) ? 'YES — negative charge (electron) REVERSED A × B!' : (mode === 'wire' && s < 0) ? 'YES — negative current reversed l × B!' : 'No sign flip (positive scalar).';
  setOut('rhrOut', resGrid([
    ['Raw Cross Product $\\vec{A} \\times \\vec{B}$', `${vecName([cx, cy, cz])}  (${fmt(cx, 4)}, ${fmt(cy, 4)}, ${fmt(cz, 4)}) | mag = ${fmt(cmag, 4)}`],
    ['Sign Flip Applied?', flipNote],
    ['FINAL Force / Torque Direction', `${vecName(R)}  (${fmt(R[0], 4)}, ${fmt(R[1], 4)}, ${fmt(R[2], 4)})`, true]
  ]), 'ok');
}
function presetQ21() {
  $('rhrMode').value = 'lorentz'; $('rhrS').value = '-1';
  $('rhrA').value = '0,1,0'; $('rhrB').value = '0,0,1';
  if ($('rhrAvec')) $('rhrAvec').value = '0, 1, 0';
  if ($('rhrBvec')) $('rhrBvec').value = '0, 0, 1';
  onRhrModeChange();
}
function presetQ25() {
  $('rhrMode').value = 'lorentz'; $('rhrS').value = '-1';
  $('rhrA').value = '0,1,0'; $('rhrB').value = '0,0,-1';
  if ($('rhrAvec')) $('rhrAvec').value = '0, 1, 0';
  if ($('rhrBvec')) $('rhrBvec').value = '0, 0, -1';
  onRhrModeChange();
}
function presetRhrInv() {
  $('rhrMode').value = 'inverse'; $('rhrS').value = '-1';
  $('rhrA').value = '0,1,0'; $('rhrB').value = '-1,0,0';
  if ($('rhrAvec')) $('rhrAvec').value = '0, 1, 0';
  if ($('rhrBvec')) $('rhrBvec').value = '-1, 0, 0';
  onRhrModeChange();
}

function applyVsPart() {
  const p = $('vsPart').value;
  if (p === 'proton') { $('vsQ').value = '1.602176634e-19'; $('vsM').value = '1.67e-27'; }
  else if (p === 'electron') { $('vsQ').value = '1.602176634e-19'; $('vsM').value = '9.1093837e-31'; }
}
function calcVelSelector() {
  const q = num('vsQ'), m = num('vsM'), dV = num('vsDV'), sig = num('vsSig'), Edir = num('vsE'), Bin = num('vsB');
  const Rmax = $('vsRmax') ? num('vsRmax') : NaN;
  const arcDeg = $('vsArc') && isNum(num('vsArc')) ? num('vsArc') : 180;
  if (![q, m, dV].every(isNum) || q <= 0 || m <= 0 || dV < 0) {
    setOut('vsOut', 'Enter positive |q|, m and ΔV ≥ 0.', 'err');
    return;
  }
  const v = Math.sqrt(2 * q * dV / m);
  if (v >= PHYS.c) {
    const gamma = 1 + q * dV / (m * PHYS.c * PHYS.c);
    setOut('vsOut', `The classical $v = \\sqrt{2q\\Delta V/m} =$ ${fmt(v, 4)} m/s exceeds the speed of light. Relativistically $v =$ ${fmt(PHYS.c * Math.sqrt(1 - 1 / (gamma * gamma)), 4)} m/s; this card's $B$, $r$ and $T$ formulas are classical and do not apply.`, 'err');
    return;
  }
  const E = isNum(Edir) ? Edir : (isNum(sig) ? sig / PHYS.eps0 : NaN);
  const Bsel = (isNum(E) && v > 0) ? E / v : NaN;
  const Bcyc = isNum(Bin) ? Bin : Bsel;
  if (!isNum(Bcyc) || Bcyc <= 0) {
    setOut('vsOut', 'Need positive B (directly or via E/v from σ/ε₀ or direct E).', 'err');
    return;
  }
  const wc = (q * Bcyc) / m;
  const r = m * v / (q * Bcyc);
  const T = 2 * Math.PI / wc;
  const tArc = (arcDeg * Math.PI / 180) / wc;
  const items = [
    ['Speed from $\\Delta V$: $v = \\sqrt{\\frac{2q\\Delta V}{m}}$', `${fmt(v, 5)} m/s`, true],
    ['Electric Field $E$ (between $\\pm\\sigma$ plates)', isNum(E) ? `${fmt(E, 5)} V/m` : '—'],
    ['Required $B = E/v$ (Straight Line!)', isNum(Bsel) ? `${fmt(Bsel, 5)} T` : '—', true],
    ['Cyclotron Radius $r = \\frac{mv}{|q|B}$', `${fmt(r, 4)} m (${fmt(r * 100, 4)} cm)`],
    ['$\\omega_c = |q|B/m$ & Period $T$', `ω_c = ${fmt(wc, 4)} rad/s | T = ${fmt(T, 4)} s (f = ${fmt(1 / T, 4)} Hz)`],
    [`Arc Transit Time $t$ (${fmt(arcDeg, 3)}°)`, `${fmt(tArc, 5)} s  [t = θm/(|q|B)]`, true]
  ];
  let fast = v;
  if (isNum(Rmax) && Rmax > 0) {
    let vMax = (q * Bcyc * Rmax) / m;
    let Kmax = 0.5 * m * vMax * vMax;
    let rel = '';
    fast = Math.max(fast, vMax);
    if (vMax >= PHYS.c) {
      // p = |q|BR holds relativistically; v and K follow from p
      const x = vMax / PHYS.c, gamma = Math.hypot(1, x);
      vMax = PHYS.c * x / gamma;
      Kmax = (gamma - 1) * m * PHYS.c * PHYS.c;
      rel = ' — relativistic ($p = |q|BR$)';
    }
    items.push([rel ? 'Cyclotron $v_{\\max}$' + rel : 'Cyclotron $v_{\\max} = |q|BR/m$', `${fmt(vMax, 5)} m/s (${fmt(vMax / PHYS.c * 100, 3)}% c)`, true]);
    items.push(['Max Kinetic Energy $K_{\\max}$' + rel, `${fmt(Kmax, 4)} J (${fmt(Kmax / (PHYS.e * 1e6), 4)} MeV)`]);
  }
  const warn = fast > 0.1 * PHYS.c ? '<div class="callout trap" style="margin:8px 0 0"><strong>Warning:</strong> the classical speed exceeds $0.1c$, so the classical values here ($v$, $r$, $T$, $K$) are only approximate or wrong. Use relativistic formulas.</div>' : '';
  setOut('vsOut', resGrid(items) + warn, warn ? 'warn' : 'ok');
}
function presetQ23() {
  $('vsPart').value = 'proton'; $('vsQ').value = '1.602176634e-19'; $('vsM').value = '1.67e-27';
  $('vsDV').value = '200'; $('vsSig').value = '1.00e-6'; $('vsE').value = ''; $('vsB').value = '';
  if ($('vsRmax')) $('vsRmax').value = '';
  if ($('vsArc')) $('vsArc').value = '180';
  calcVelSelector();
}

function onBfTypeChange() {
  const t = $('bfType').value;
  const set = (id, show) => { if ($(id)) $(id).style.display = show ? '' : 'none'; };
  set('bfXField', t === 'finite_solenoid' || t === 'coaxial2');
  set('bfR2Field', t === 'coaxial2');
  set('bfN2Field', t === 'coaxial2');
  set('bfL2Field', t === 'coaxial2');
  set('bfDsepField', t === 'coaxial2');
  if ($('bfLblY')) {
    if (t === 'finite_solenoid' || t === 'solenoid') $('bfLblY').innerHTML = 'Solenoid Length $L$ <span class="unit">m</span>';
    else if (t === 'coaxial2') $('bfLblY').innerHTML = 'Len $L_1$ (sol.) / Axis $y$ <span class="unit">m</span>';
    else if (t === 'concentric') $('bfLblY').innerHTML = 'Outer Radius $b$ <span class="unit">m</span>';
    else $('bfLblY').innerHTML = 'Axis $y$ / Length $L$ / $b_{\\text{out}}$ <span class="unit">m</span>';
    renderMath($('bfLblY'));
  }
  if ($('bfLblX')) {
    $('bfLblX').innerHTML = t === 'coaxial2' ? 'Coil #2 offset $y_2$ <span class="unit">m (for loops)</span>' : 'Axial offset $x$ from center <span class="unit">m</span>';
    renderMath($('bfLblX'));
  }
  calcBField();
}

function calcBField() {
  const t = $('bfType').value, I1 = num('bfI1'), I2 = num('bfI2'), R = num('bfR'), y = num('bfY'), N = num('bfN') || 1, chi = num('bfChi') || 0;
  const mu = (1 + chi) * PHYS.mu0;
  if (t === 'wire') {
    if (!isNum(I1) || !isNum(R) || R <= 0) { setOut('bfOut', 'Enter numeric I and strictly positive radius R > 0.', 'err'); return; }
    const B = mu * I1 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([['$B$ (Straight Wire: $\\mu I/(2\\pi R)$)', `${fmt(B, 5)} T`, true]]), 'ok');
  } else if (t === 'parallel') {
    if (!isNum(I1) || !isNum(I2) || !isNum(R) || R <= 0) { setOut('bfOut', 'Enter numeric I₁, I₂ and distance r > 0.', 'err'); return; }
    const Fpl = PHYS.mu0 * I1 * I2 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([
      ['Force per Length $F/\\ell$', `${fmt(Fpl, 5)} N/m`, true],
      ['Direction', 'Same current direction → ATTRACT; Opposite → REPEL']
    ]), 'ok');
  } else if (t === 'loop') {
    if (!isNum(I1) || !isNum(R) || !isNum(y) || R <= 0) { setOut('bfOut', 'Enter positive radius R > 0 and numeric I, y.', 'err'); return; }
    const B = mu * N * I1 * R * R / (2 * Math.pow(R * R + y * y, 1.5));
    const B0 = mu * N * I1 / (2 * R);
    setOut('bfOut', resGrid([
      [`$B$ on axis at $y =$ ${y} m`, `${fmt(B, 5)} T`, true],
      ['$B$ at center ($y = 0$)', `${fmt(B0, 5)} T`]
    ]), 'ok');
  } else if (t === 'solenoid') {
    if (!isNum(I1) || !isNum(y) || y <= 0) { setOut('bfOut', 'Enter positive solenoid length L > 0.', 'err'); return; }
    const B = mu * (N / y) * I1;
    const mat = chi > 10 ? 'Ferromagnetic' : chi > 0 ? 'Paramagnetic' : chi < 0 ? 'Diamagnetic' : 'Vacuum / Air';
    setOut('bfOut', resGrid([
      ['Solenoid $B = (1+\\chi)\\mu_0 \\frac{N}{L} I$', `${fmt(B, 5)} T`, true],
      ['Material Type', `${mat} (μ_r = ${fmt(1 + chi, 4)})`]
    ]), 'ok');
  } else if (t === 'finite_solenoid') {
    const x = $('bfX') && isNum(num('bfX')) ? num('bfX') : 0;
    if (!isNum(I1) || !isNum(R) || !isNum(y) || R <= 0 || y <= 0) {
      setOut('bfOut', 'Enter positive radius R > 0 and solenoid length L > 0.', 'err');
      return;
    }
    const d1 = y / 2 + x, d2 = y / 2 - x;
    const s1 = d1 / Math.hypot(d1, R);
    const s2 = d2 / Math.hypot(d2, R);
    const sinDiff = s1 + s2; // equivalent to sin(theta2) - sin(theta1) with signed angles
    const B = (mu * N * I1 / (2 * y)) * sinDiff;
    const Binf = mu * (N / y) * I1;
    setOut('bfOut', resGrid([
      [`Finite Solenoid $B$ ($x =$ ${fmt(x, 3)} m)`, `${fmt(B, 5)} T (${fmt(B / Binf * 100, 3)}% of infinite)`, true],
      ['Infinite Approx. $\\mu (N/L) I$', `${fmt(Binf, 5)} T`],
      ['Endpoint Angles ($\\sin\\theta_2, \\sin\\theta_1$)', `sinθ₂ = ${fmt(s1, 4)} | sinθ₁ = ${fmt(-s2, 4)} | Δ = ${fmt(sinDiff, 4)}`]
    ]), 'ok');
  } else if (t === 'coaxial2') {
    const kind = $('bfCoaxKind') ? $('bfCoaxKind').value : 'solenoids';
    const R2 = $('bfR2') ? num('bfR2') : R;
    const N2 = $('bfN2') ? num('bfN2') : N;
    const L2 = $('bfL2') ? num('bfL2') : 0;
    const y2 = $('bfX') && isNum(num('bfX')) ? num('bfX') : 0;
    if (![I1, I2, N, N2].every(isNum)) { setOut('bfOut', 'Enter valid I₁, I₂, N₁, N₂.', 'err'); return; }
    const loopB = (n, i, a, z) => mu * n * i * a * a / (2 * Math.pow(a * a + z * z, 1.5));
    let B1 = 0, B2 = 0, desc = '';
    if (kind === 'solenoids') {
      if (!(y > 0)) { setOut('bfOut', 'Enter the length L₁ > 0 of solenoid 1.', 'err'); return; }
      const L2eff = $('bfL2') && $('bfL2').value.trim() === '' ? y : L2;
      if (!(L2eff >= 0)) { setOut('bfOut', 'Enter L₂ > 0, L₂ = 0 for a loop, or leave it blank (same as L₁).', 'err'); return; }
      B1 = mu * (N / y) * I1;
      if (L2eff === 0) {
        if (!(R2 > 0)) { setOut('bfOut', 'L₂ = 0 is a loop: enter its radius R₂ > 0.', 'err'); return; }
        B2 = loopB(N2, I2, R2, y2);
        desc = `Solenoid 1 (n₁=${fmt(N / y, 4)} m⁻¹) + Loop 2 (R₂=${fmt(R2, 3)} m, ${fmt(y2, 3)} m from its centre)`;
      } else {
        B2 = mu * (N2 / L2eff) * I2;
        desc = `Solenoid 1 (n₁=${fmt(N / y, 4)} m⁻¹) + Solenoid 2 (n₂=${fmt(N2 / L2eff, 4)} m⁻¹)`;
      }
    } else {
      if (!(R > 0 && R2 > 0 && isNum(y))) { setOut('bfOut', 'Enter positive loop radii R₁, R₂ and the axis position y of the field point (0 = centre of loop 1).', 'err'); return; }
      B1 = loopB(N, I1, R, y);
      B2 = loopB(N2, I2, R2, y2);
      desc = `Loop 1 (y=${fmt(y, 3)} m) + Loop 2 (y=${fmt(y2, 3)} m)`;
    }
    const Bnet = B1 + B2;
    setOut('bfOut', resGrid([
      ['$B_1$ / $B_2$ (signed)', `${fmt(B1, 5)} T  /  ${fmt(B2, 5)} T`],
      ['Net $B_{\\text{net}} = B_1 + B_2$', `${fmt(Bnet, 5)} T  (|B_net| = ${fmt(Math.abs(Bnet), 5)} T)`, true],
      ['Sense / Config', `${Bnet === 0 ? 'CANCELLED (0)' : Bnet > 0 ? '+axis (same as +I₁)' : '−axis (opposite +I₁)'} • ${desc}`],
      ['Identical pair, opposite current senses, point midway', '$B_{\\text{mid}} \\propto I_1 - I_2$: the direction depends on $I_1$ vs $I_2$; zero only if $I_1 = I_2$']
    ]), 'ok');
  } else if (t === 'toroid') {
    if (!isNum(I1) || !isNum(R) || R <= 0) { setOut('bfOut', 'Enter positive toroid radius r > 0.', 'err'); return; }
    const B = mu * N * I1 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([['Toroid $B = \\frac{\\mu NI}{2\\pi r}$', `${fmt(B, 5)} T`, true]]), 'ok');
  } else if (t === 'concentric') {
    if (![I1, I2].every(isNum) || !(R > 0 && y > 0)) { setOut('bfOut', 'Enter the currents I₁, I₂ and positive radii a and b.', 'err'); return; }
    // Rep p.42-43: outer radius b=y, inner radius a=R, currents I1, I2
    const Bout = PHYS.mu0 * I1 / (2 * y);
    const muIn = Math.PI * R * R * I2;
    const W = 2 * muIn * Bout;
    setOut('bfOut', resGrid([
      ['Outer Loop $B$ at center', `${fmt(Bout, 5)} T`],
      ['Inner Dipole $\\mu = \\pi a^2 I_2$', `${fmt(muIn, 5)} A·m²`],
      ['Work to Flip 180°: $W = 2\\mu B$', `${fmt(W, 5)} J (${fmt(W * 1e9, 4)} nJ)`, true]
    ]), 'ok');
  }
}
function presetRep42() {
  $('bfType').value = 'concentric'; $('bfI1').value = '2'; $('bfI2').value = '5'; $('bfR').value = '0.01'; $('bfY').value = '2';
  onBfTypeChange();
}
function presetCoaxialQ22() {
  $('bfType').value = 'coaxial2';
  if ($('bfCoaxKind')) $('bfCoaxKind').value = 'solenoids';
  $('bfI1').value = '2.0'; $('bfI2').value = '-1.5';
  $('bfN').value = '500'; $('bfY').value = '0.50';
  if ($('bfN2')) $('bfN2').value = '300';
  if ($('bfL2')) $('bfL2').value = '0.50';
  $('bfChi').value = '0';
  onBfTypeChange();
}

function calcLenz() {
  const bDir = $('lenzB').value, chg = $('lenzChg').value;
  if (chg === 'zero') {
    setOut('lenzOut', resGrid([
      ['Induced EMF & Current', 'ZERO (I = 0) — because dB/dt = 0!', true],
      ['Why', 'Even if B is at its maximum, an extremum has slope dB/dt = 0 → no flux change → ε = 0.']
    ]), 'ok');
    return;
  }

  let effectivePos = true; // true => dBz/dt > 0 (+z = out of page ⊙)
  let caseTxt = '';
  if (chg === 'pos') { effectivePos = true; caseTxt = 'dB_z/dt > 0 (more ⊙ / less ⊗)'; }
  else if (chg === 'neg') { effectivePos = false; caseTxt = 'dB_z/dt < 0 (less ⊙ / more ⊗)'; }
  else if (chg === 'inc') {
    if (bDir === 'zero') { setOut('lenzOut', 'At B = 0, specify dB_z/dt > 0 or < 0 instead of |B| increasing/decreasing.', 'warn'); return; }
    effectivePos = (bDir === 'out');
    caseTxt = `B ${bDir === 'out' ? '⊙ OUT' : '⊗ INTO'}, |B| INCREASING`;
  } else if (chg === 'dec') {
    if (bDir === 'zero') { setOut('lenzOut', 'At B = 0, specify dB_z/dt > 0 or < 0 instead of |B| increasing/decreasing.', 'warn'); return; }
    effectivePos = (bDir === 'in');
    caseTxt = `B ${bDir === 'out' ? '⊙ OUT' : '⊗ INTO'}, |B| DECREASING`;
  }

  const bInd = effectivePos ? 'INTO page (⊗, −z)' : 'OUT of page (⊙, +z)';
  const curDir = effectivePos ? 'CLOCKWISE (↻)' : 'ANTI-CLOCKWISE / CCW (↺)';
  const activeKey = bDir === 'zero' ? '' : `${bDir}_${effectivePos === (bDir === 'out') ? 'inc' : 'dec'}`;
  const hi = k => k === activeKey ? ' style="font-weight:700;color:var(--accent)"' : '';

  const matrix = `<div class="tbl-wrap" style="margin-top:8px"><table class="data-tbl">
    <thead><tr><th>B Direction</th><th>|B| Increasing</th><th>|B| Decreasing</th></tr></thead>
    <tbody>
      <tr><td><strong>⊙ Out (+z)</strong></td><td${hi('out_inc')}>B_ind ⊗ → <strong>CW (↻)</strong></td><td${hi('out_dec')}>B_ind ⊙ → <strong>CCW (↺)</strong></td></tr>
      <tr><td><strong>⊗ Into (−z)</strong></td><td${hi('in_inc')}>B_ind ⊙ → <strong>CCW (↺)</strong></td><td${hi('in_dec')}>B_ind ⊗ → <strong>CW (↻)</strong></td></tr>
    </tbody>
  </table></div>`;

  setOut('lenzOut', resGrid([
    ['Active Case', caseTxt],
    ['Induced $B_{\\text{ind}}$ (opposes $\\Delta\\Phi$!)', bInd],
    ['Induced Current Direction', curDir, true],
    ['Key Insight (Q26!)', 'Lenz depends ONLY on the sign of $dB/dt$, NOT on the sign of $B$ itself! (Even at $B = 0$, if $dB/dt \\neq 0$, current is NON-ZERO!)']
  ]) + matrix, 'ok');
}

function onFarModeChange(skipReset) {
  const mode = $('farMode').value;
  const setLbl = (id, html) => { if ($(id)) { $(id).innerHTML = html; renderMath($(id)); } };
  const setShow = (id, show) => { if ($(id)) $(id).style.display = show ? '' : 'none'; };

  setShow('farThField', mode !== 'hall' && mode !== 'rod' && mode !== 'ac');
  setShow('farTField', mode === 'exp' || mode === 'sin');

  if (mode === 'lin') {
    setLbl('farLblB', '$B_0$ <span class="unit">T</span>');
    setLbl('farLblL', 'Square Side $a$ <span class="unit">m</span>');
    setLbl('farLblV', 'Rate $\\omega = (dB/dt)/B_0$ <span class="unit">s⁻¹</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$');
  } else if (mode === 'dbdt') {
    setLbl('farLblB', '$dB/dt$ <span class="unit">T/s (signed)</span>');
    setLbl('farLblL', 'Coil Area $A$ <span class="unit">m²</span>');
    setLbl('farLblV', 'Radius $r$ for $E_{\\text{ind}}$ <span class="unit">m (opt)</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$');
    if (!skipReset) { $('farB').value = '0.5'; $('farL').value = '0.02'; $('farV').value = '0.08'; $('farR').value = '2'; $('farExtra').value = '50'; $('farTh').value = '0'; }
  } else if (mode === 'sin') {
    setLbl('farLblB', 'Peak $B_0$ <span class="unit">T</span>');
    setLbl('farLblL', 'Coil Area $A$ <span class="unit">m²</span>');
    setLbl('farLblV', 'Angular Freq $\\omega$ <span class="unit">rad/s</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$');
    if (!skipReset) { $('farB').value = '0.5'; $('farL').value = '0.02'; $('farV').value = '100'; $('farR').value = '5'; $('farExtra').value = '20'; $('farTh').value = '0'; $('farT').value = '0'; }
  } else if (mode === 'exp') {
    setLbl('farLblB', 'Initial $B_0$ <span class="unit">T</span>');
    setLbl('farLblL', 'Loop Radius $r$ <span class="unit">m</span>');
    setLbl('farLblV', 'Decay Rate $\\alpha$ <span class="unit">s⁻¹</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$');
    if (!skipReset) { $('farB').value = '0.4'; $('farL').value = '0.05'; $('farV').value = '2.0'; $('farR').value = '1.0'; $('farExtra').value = '1'; $('farTh').value = '0'; $('farT').value = '0.5'; }
  } else if (mode === 'rail') {
    setLbl('farLblB', 'Magnetic Field $B$ <span class="unit">T</span>');
    setLbl('farLblL', 'Rail Length $\\ell$ <span class="unit">m</span>');
    setLbl('farLblV', 'Rail Speed $v$ <span class="unit">m/s</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$ (unused)');
  } else if (mode === 'rod') {
    setLbl('farLblB', 'Magnetic Field $B$ <span class="unit">T</span>');
    setLbl('farLblL', 'Rod Length $r$ <span class="unit">m</span>');
    setLbl('farLblV', 'Angular Speed $\\omega$ <span class="unit">rad/s</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$ (unused)');
  } else if (mode === 'ac') {
    setLbl('farLblB', 'Magnetic Field $B$ <span class="unit">T</span>');
    setLbl('farLblL', 'Coil Area $A$ <span class="unit">m²</span>');
    setLbl('farLblV', 'Angular Speed $\\omega$ <span class="unit">rad/s</span>');
    setLbl('farLblR', 'Resistance $R$ <span class="unit">Ω</span>');
    setLbl('farLblExtra', 'Turns $N$');
  } else if (mode === 'hall') {
    setLbl('farLblB', 'Magnetic Field $B$ <span class="unit">T</span>');
    setLbl('farLblL', 'Strip Width $\\ell$ <span class="unit">m</span>');
    setLbl('farLblV', 'Current $I$ <span class="unit">A</span>');
    setLbl('farLblR', 'Carrier Density $n$ <span class="unit">m⁻³</span>');
    setLbl('farLblExtra', 'Cross-Sec Area $A$ <span class="unit">m²</span>');
    if (!skipReset) { $('farB').value = '0.5'; $('farL').value = '0.01'; $('farV').value = '10'; $('farR').value = '8.5e28'; $('farExtra').value = '2e-5'; }
  }
  calcFaraday();
}

function calcFaraday() {
  const mode = $('farMode').value, B = num('farB'), L = num('farL'), V = num('farV'), R = num('farR'), ex = num('farExtra');
  const thDeg = $('farTh') && isNum(num('farTh')) ? num('farTh') : 0;
  const cosT = Math.cos(thDeg * Math.PI / 180);
  const t = $('farT') && isNum(num('farT')) ? num('farT') : 0;
  const N = (isNum(ex) && ex > 0) ? ex : 1;

  if (mode === 'lin') {
    if (![B, L, V, R].every(isNum) || L <= 0 || R <= 0) { setOut('farOut', 'Enter positive a, R and numeric B₀, ω.', 'err'); return; }
    const A = L * L;
    const dBdt = B * V;
    const emf = Math.abs(N * A * cosT * dBdt);
    const I = emf / R;
    const P = emf * I;
    const Eind_sq = (emf / N) / (4 * L);
    const rEq = L / Math.sqrt(Math.PI);
    const Eind_circ = (emf / N) / (2 * Math.PI * rEq);
    setOut('farOut', resGrid([
      ['Flux Rate $|d\\Phi/dt| = a^2 B_0 \\omega |\\cos\\theta|$', `${fmt(A * Math.abs(cosT * dBdt), 5)} Wb/s (Area a² = ${fmt(A, 4)} m²)`],
      ['Induced EMF $|\\varepsilon| = N a^2 B_0 \\omega |\\cos\\theta|$', `${fmt(emf, 5)} V (${fmt(emf * 1e3, 4)} mV)`, true],
      ['Induced Current $I = \\varepsilon/R$', `${fmt(I, 5)} A (${fmt(I * 1e3, 4)} mA)`, true],
      ['Induced $E_{\\text{ind}}$ (square / equiv. circle)', `${fmt(Eind_sq, 5)} V/m  |  ${fmt(Eind_circ, 5)} V/m`],
      ['Power $P = \\varepsilon I$ & Scaling (Q23!)', `${fmt(P * 1e3, 4)} mW • 2a → 4ε & 4I | 2R → same ε, ½I`]
    ]), 'ok');
  } else if (mode === 'dbdt') {
    if (![B, L, R].every(isNum) || L <= 0 || R <= 0) { setOut('farOut', 'Enter positive A, R and numeric dB/dt.', 'err'); return; }
    const emfSigned = -N * L * cosT * B;
    const emf = Math.abs(emfSigned);
    const I = emf / R;
    const P = emf * I;
    const items = [
      ['Signed EMF $\\varepsilon = -NA\\cos\\theta\\,(dB/dt)$', `${fmt(emfSigned, 5)} V  (|ε| = ${fmt(emf, 5)} V)`, true],
      ['Induced Current $I = |\\varepsilon|/R$', `${fmt(I, 5)} A (${fmt(I * 1e3, 4)} mA)`, true],
      ['Dissipated Power $P = \\varepsilon I$', `${fmt(P, 5)} W`]
    ];
    if (isNum(V) && V > 0) {
      items.push(['Induced $E_{\\text{ind}} = \\frac{|\\varepsilon|}{2\\pi r N}$', `${fmt(emf / (2 * Math.PI * V * N), 5)} V/m`, true]);
    }
    setOut('farOut', resGrid(items), 'ok');
  } else if (mode === 'sin') {
    if (![B, L, V, R].every(isNum) || L <= 0 || R <= 0) { setOut('farOut', 'Enter positive A, R and numeric B₀, ω.', 'err'); return; }
    const emfMax = Math.abs(N * L * B * V * cosT);
    const Bt = B * Math.sin(V * t);
    const emfT = -N * L * B * V * cosT * Math.cos(V * t);
    const It = emfT / R;
    setOut('farOut', resGrid([
      ['Peak EMF $\\varepsilon_{\\max} = NAB_0\\omega|\\cos\\theta|$', `${fmt(emfMax, 5)} V (ε_rms = ${fmt(emfMax / Math.SQRT2, 5)} V)`, true],
      [`At $t =$ ${fmt(t, 4)} s: $B(t)$ / $\\varepsilon(t)$`, `B = ${fmt(Bt, 4)} T | ε = ${fmt(emfT, 5)} V`, true],
      ['Current $I(t)$ / $I_{\\max}$', `I(t) = ${fmt(It, 5)} A | I_max = ${fmt(emfMax / R, 5)} A`]
    ]), 'ok');
  } else if (mode === 'rail') {
    if (![B, L, V, R].every(isNum) || R <= 0) { setOut('farOut', 'Enter positive R and numeric B, l, v.', 'err'); return; }
    const emf = B * L * V * cosT, I = emf / R, Fm = B * I * L * cosT, P = emf * I;
    setOut('farOut', resGrid([
      ['Motional EMF $\\varepsilon = B\\ell v\\cos\\theta$', `${fmt(emf, 5)} V`, true],
      ['Induced Current $I = \\varepsilon/R$', `${fmt(I, 5)} A`, true],
      ['Braking Force $F_m = \\frac{B^2 \\ell^2 v \\cos^2\\theta}{R}$', `${fmt(Fm, 5)} N`],
      ['Dissipated Power $P = I^2 R$', `${fmt(P, 5)} W`]
    ]), 'ok');
  } else if (mode === 'rod') {
    if (![B, L, V, R].every(isNum) || R <= 0) { setOut('farOut', 'Enter positive R and numeric B, r, ω.', 'err'); return; }
    const emf = 0.5 * B * L * L * V, I = emf / R, tau = 0.5 * I * B * L * L, P = emf * I;
    setOut('farOut', resGrid([
      ['Rotating Rod EMF $\\varepsilon = \\frac{1}{2} B r^2 \\omega$', `${fmt(emf, 5)} V`, true],
      ['Current $I = \\frac{B r^2 \\omega}{2R}$', `${fmt(I, 5)} A`, true],
      ['Magnetic Torque $\\tau = \\frac{1}{2} I B r^2$', `${fmt(tau, 5)} N·m`],
      ['Power $P = \\frac{B^2 r^4 \\omega^2}{4R}$', `${fmt(P, 5)} W`]
    ]), 'ok');
  } else if (mode === 'exp') {
    if (![B, L, V, R].every(isNum) || L <= 0 || R <= 0) { setOut('farOut', 'Enter positive r, R and numeric B₀, α.', 'err'); return; }
    const A = Math.PI * L * L;
    const Bt = B * Math.exp(-V * t);
    const emf = Math.abs(N * A * B * V * cosT * Math.exp(-V * t));
    const I = emf / R;
    const Eind = emf / (2 * Math.PI * L * N);
    setOut('farOut', resGrid([
      [`$B(t =$ ${fmt(t, 4)} s$)$`, `${fmt(Bt, 4)} T`],
      ['Induced EMF $|\\varepsilon| = N\\alpha\\pi r^2 B(t)|\\cos\\theta|$', `${fmt(emf, 5)} V`, true],
      ['Current $I = \\varepsilon/R$', `${fmt(I, 5)} A`],
      ['Induced $E$-field $= \\frac{|\\varepsilon|}{2\\pi r N}$', `${fmt(Eind, 5)} V/m`, true]
    ]), 'ok');
  } else if (mode === 'ac') {
    if (![B, L, V, R].every(isNum) || R <= 0) { setOut('farOut', 'Enter positive R and numeric B, A, ω.', 'err'); return; }
    const emfMax = Math.abs(N * B * L * V), Imax = emfMax / R;
    setOut('farOut', resGrid([
      ['Peak AC EMF $\\varepsilon_{\\max} = NBA\\omega$', `${fmt(emfMax, 5)} V`, true],
      ['RMS EMF $\\varepsilon_{\\text{rms}} = \\frac{\\varepsilon_{\\max}}{\\sqrt{2}}$', `${fmt(emfMax / Math.SQRT2, 5)} V`],
      ['Peak Current $I_{\\max}$', `${fmt(Imax, 5)} A`],
      ...(thDeg !== 0 ? [['Angle $\\theta$ not used', 'The coil rotates, so $\\theta = \\omega t$ runs through all angles; the peak has no $\\cos\\theta$.']] : [])
    ]), 'ok');
  } else if (mode === 'hall') {
    if (![B, L, V, R].every(isNum) || R <= 0) { setOut('farOut', 'Enter positive carrier density n and numeric B, l, I.', 'err'); return; }
    if (!(ex > 0)) { setOut('farOut', 'Enter the cross-section area $A$ (m², positive) of the strip.', 'err'); return; }
    const A = ex;
    const VH = (V * B * L) / (R * PHYS.e * A);
    const vd = V / (R * PHYS.e * A);
    setOut('farOut', resGrid([
      ['Hall Voltage $V_H = \\frac{IB\\ell}{neA}$', `${fmt(VH, 5)} V (${fmt(VH * 1e6, 4)} µV)`, true],
      ['Drift Velocity $v_d = \\frac{I}{neA}$', `${fmt(vd, 4)} m/s`]
    ]), 'ok');
  }
}
function preset2025Q24() {
  $('farMode').value = 'lin'; $('farB').value = '0.21'; $('farL').value = '0.10';
  $('farV').value = '6.0'; $('farR').value = '0.035'; $('farExtra').value = '1';
  if ($('farTh')) $('farTh').value = '0';
  onFarModeChange(true);
}
function presetFarSin() {
  $('farMode').value = 'sin'; onFarModeChange(false);
}

function calcMagBalance() {
  // n = string segments holding the loop: the hanging mass sets the tension to mg, so they carry n·mg.
  let I = num('mbI'), m = num('mbM'), l = num('mbL'), B = num('mbB'), nS = num('mbN');
  const thDeg = num('mbTh'), N = isNum(num('mbTurns')) ? num('mbTurns') : 1;
  if (!isNum(thDeg)) { setOut('mbOut', 'Enter angle θ in degrees.', 'err'); return; }
  const sinT = Math.abs(Math.sin(thDeg * Math.PI / 180));
  if (sinT < 1e-12) { setOut('mbOut', 'sinθ = 0 gives zero magnetic force — cannot balance weight.', 'err'); return; }
  const blanks = [I, m, l, B, nS].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('mbOut', 'Leave EXACTLY ONE of (I, m, l, B, n) blank to solve.', 'err'); return; }
  if ([I, m, l, B, nS, N].filter(isNum).some(x => x <= 0)) { setOut('mbOut', 'All entered quantities must be strictly positive.', 'err'); return; }

  const g = PHYS.g;
  let solved = '';
  if (!isNum(I)) { I = (nS * m * g) / (N * l * B * sinT); solved = 'I'; }
  else if (!isNum(m)) { m = (N * I * l * B * sinT) / (nS * g); solved = 'm'; }
  else if (!isNum(l)) { l = (nS * m * g) / (N * I * B * sinT); solved = 'l'; }
  else if (!isNum(B)) { B = (nS * m * g) / (N * I * l * sinT); solved = 'B'; }
  else if (!isNum(nS)) { nS = (N * I * l * B * sinT) / (m * g); solved = 'nS'; }

  // symbolic answer with this n and N, as the exam options are written
  const k = x => x === 1 ? '' : fmt(x, 4);
  const sn = sinT < 1 - 1e-9 ? '\\sin\\theta' : '';
  const sym = {
    I: `I = \\dfrac{${k(nS)}mg}{${k(N)}Bl${sn}}`,
    m: `m = \\dfrac{${k(N)}IlB${sn}}{${k(nS)}g}`,
    l: `l = \\dfrac{${k(nS)}mg}{${k(N)}IB${sn}}`,
    B: `B = \\dfrac{${k(nS)}mg}{${k(N)}Il${sn}}`,
    nS: `n = \\dfrac{${k(N)}IlB${sn}}{mg}`
  }[solved];

  const Fmag = N * I * l * B * sinT;
  setOut('mbOut', resGrid([
    ['Symbolic', tex(sym), true],
    ['Current $I$', `${fmt(I, 5)} A`, solved === 'I'],
    [`Mass $m$ ($g =$ ${fmt(g, 5)} m/s²)`, `${fmt(m, 5)} kg (${fmt(m * 1e3, 4)} g)`, solved === 'm'],
    ['Wire Length $l$ / Field $B$', `l = ${fmt(l, 4)} m | B = ${fmt(B, 5)} T`, solved === 'l' || solved === 'B'],
    ['Segments $n$ / Force $F_{\\text{mag}} = NIlB\\sin\\theta$', `n = ${fmt(nS, 4)} | F_mag = ${fmt(Fmag, 5)} N`, solved === 'nS']
  ]) + '<div class="callout" style="margin:8px 0 0">The mass hangs on the string, so the tension is $mg$; $n$ segments hold the loop: $NIlB\\sin\\theta = n\\,mg$ (massless loop and pulleys).</div>', 'ok');
}
function presetMb2024Q24() {
  $('mbI').value = ''; $('mbM').value = '0.05'; $('mbL').value = '0.10';
  $('mbB').value = '0.40'; $('mbN').value = '2'; $('mbTurns').value = '1'; $('mbTh').value = '90';
  calcMagBalance();
}

function calcInhomLoop() {
  const w = num('ilW'), m = num('ilM'), Bt = num('ilBt'), Bb = num('ilBb'), I = num('ilI');
  const useG = $('ilGrav').value === '1';
  const vy = num('ilVy') || 0, R = num('ilR');
  if (![w, m, Bt, Bb, I].every(isNum) || w <= 0 || m <= 0) {
    setOut('ilOut', 'Enter positive loop width w > 0, mass m > 0, and numeric B_top, B_bot, I.', 'err');
    return;
  }
  const dB = Bt - Bb;
  // CCW loop (+I) in +z B(y): top current (-x) => (-x)x(+z) = +y; bottom (+x) => (+x)x(+z) = -y
  const Fmag = I * w * dB;
  const Fg = useG ? -m * PHYS.g : 0;
  const Fnet = Fmag + Fg;
  const ay = Fnet / m;
  const dirTxt = Math.abs(Fmag) < 1e-12 ? '0 (uniform B)' : (Fmag > 0 ? 'UP (+y)' : 'DOWN (−y)');
  const items = [
    ['$\\Delta B = B_{\\text{top}} - B_{\\text{bot}}$', `${fmt(dB, 5)} T`],
    ['Magnetic Force $F_{\\text{mag},y} = I w \\Delta B$', `${fmt(Fmag, 5)} N (${dirTxt})`, true],
    ['Weight $F_g$ & Net Force $F_{\\text{net},y}$', `F_g = ${fmt(Fg, 4)} N | F_net = ${fmt(Fnet, 5)} N`],
    ['Vertical Acceleration $a_y$', `${fmt(ay, 5)} m/s²`, Math.abs(vy) <= 1e-12]
  ];
  if (Math.abs(vy) > 1e-12) {
    // dPhi/dt = w * dB * vy (since dB/dy * h = dB)
    const dPhidt = w * dB * vy;
    const emf = -dPhidt;
    const dirInd = Math.abs(dPhidt) < 1e-12 ? 'ZERO' : (dPhidt > 0 ? 'CW (↻) — opposes increasing ⊙ flux' : 'CCW (↺) — opposes decreasing ⊙ flux');
    items.push(['Motional EMF $\\varepsilon = -w \\Delta B v_y$', `${fmt(emf, 5)} V (${dirInd})`, true]);
    if (isNum(R) && R > 0) {
      const Iind = Math.abs(emf) / R;
      const Fbrake = -w * w * dB * dB * vy / R;
      items.push(['Induced $I_{\\text{ind}}$ & Braking $F_{\\text{brake}}$', `I = ${fmt(Iind, 4)} A | F_brake = ${fmt(Fbrake, 5)} N`]);
      items[3][0] = 'Vertical Acceleration $a_y$ from the typed $I$ only (no $F_{\\text{brake}}$; correct if $I$ is the total current now)';
      items.push(['$a_y$ at this $v_y$ if $I$ is the driving current: total $I + I_{\\text{ind}}$, so $F_{\\text{brake}}$ is added', `${fmt((Fnet + Fbrake) / m, 5)} m/s²`, true]);
    } else if (dB !== 0) {
      items[3][0] = 'Vertical Acceleration $a_y$ from the typed $I$ only (enter $R$ to include the induced current\'s force)';
    }
  }
  setOut('ilOut', resGrid(items), 'ok');
}

function calcFourWires() {
  const I1 = num('sqW1'), I2 = num('sqW2'), I3 = num('sqW3');
  if (![I1, I2, I3].every(isNum)) { setOut('sqWOut', 'Enter signed currents for Wires #1, #2, and #3.', 'err'); return; }
  // +z = OUT of page (⊙), -z = INTO page (⊗) at square center:
  // Left wire (#1, +Up) -> INTO (-I1); Right wire (#2, +Up) -> OUT (+I2); Top wire (#3, +Right) -> INTO (-I3); Bottom wire (#4, +Right) -> OUT (+I4)
  const b1 = -I1, b2 = +I2, b3 = -I3;
  const sum123 = b1 + b2 + b3;
  const I4 = -sum123; // + means Right, - means Left
  const zLbl = x => Math.abs(x) < 1e-12 ? '0' : `${fmt(Math.abs(x), 4)} A ${x > 0 ? '⊙ OUT' : '⊗ INTO'}`;
  const dir4 = Math.abs(I4) < 1e-12 ? '0 A (already cancelled!)' : `${fmt(Math.abs(I4), 4)} A directed ${I4 > 0 ? 'RIGHT (→)' : 'LEFT (←)'}`;
  setOut('sqWOut', resGrid([
    ['Wire #1 (Left) / #2 (Right) / #3 (Top)', `${zLbl(b1)} | ${zLbl(b2)} | ${zLbl(b3)}`],
    ['Net $B$ from Wires #1–#3 ($\\propto \\sum I_z$)', zLbl(sum123)],
    ['Required Wire #4 (Bottom) for $B = 0$', dir4, true]
  ]), 'ok');
}
function preset2025Q20() {
  $('sqW1').value = '7'; $('sqW2').value = '13'; $('sqW3').value = '5';
  calcFourWires();
}

function calcLoopWire() {
  const I = num('lwI'), i = num('lwLoopI'), a = num('lwA'), h = num('lwH');
  if (![I, i, a, h].every(isNum) || a <= 0 || h <= 0) { setOut('lwOut', 'Enter positive a and h.', 'err'); return; }
  const Fnear = (PHYS.mu0 * I * i * a) / (2 * Math.PI * h);
  const Ffar = (PHYS.mu0 * I * i * a) / (2 * Math.PI * (h + a));
  const Fnet = Fnear - Ffar;
  setOut('lwOut', resGrid([
    ['Near-Side Force $F_{\\text{near}}$', `${fmt(Fnear, 5)} N (${fmt(Fnear * 1e6, 4)} µN)`],
    ['Far-Side Force $F_{\\text{far}}$', `${fmt(Ffar, 5)} N (${fmt(Ffar * 1e6, 4)} µN)`],
    ['Net Force $F_{\\text{net}} = F_{\\text{near}} - F_{\\text{far}}$', `${fmt(Fnet, 5)} N (${fmt(Fnet * 1e6, 4)} µN)`, true],
    ['Direction Rule', 'Near side parallel to wire I → ATTRACTED; antiparallel → REPELLED (side legs cancel!)']
  ]), 'ok');
}

function calcMagForceDipole() {
  const mode = $('mfMode').value;
  const thDeg = num('mfTh');
  let F = num('mfF'), A = num('mfA'), B_in = num('mfB'), Bfield = num('mfField'), extra = num('mfExtra');
  if (!isNum(thDeg)) { setOut('mfOut', 'Enter angle θ in degrees.', 'err'); return; }
  const th = thDeg * Math.PI / 180;
  const sinT = Math.sin(th), cosT = Math.cos(th);

  if (mode === 'charge' || mode === 'wire') {
    const blanks = [F, A, B_in, Bfield].filter(x => !isNum(x)).length;
    if (blanks !== 1) { setOut('mfOut', 'Leave EXACTLY ONE of (F, |q|/I, v/L, B) blank to solve.', 'err'); return; }
    if (!isNum(F)) {
      F = Math.abs(A) * B_in * Bfield * Math.abs(sinT);
    } else {
      if (Math.abs(sinT) < 1e-12) { setOut('mfOut', 'Cannot back-solve when sinθ = 0 (parallel vectors give F = 0).', 'err'); return; }
      if (!isNum(A)) A = F / (B_in * Bfield * Math.abs(sinT));
      else if (!isNum(B_in)) B_in = F / (Math.abs(A) * Bfield * Math.abs(sinT));
      else if (!isNum(Bfield)) Bfield = F / (Math.abs(A) * B_in * Math.abs(sinT));
    }
    const items = mode === 'charge' ? [
      ['Magnetic Force $|F_B| = |q|vB \\sin\\theta$', `${fmt(F, 5)} N`, !isNum(num('mfF'))],
      ['Charge $|q|$ / Speed $v$ / Field $B$', `|q|=${fmt(Math.abs(A), 4)} C | v=${fmt(B_in, 4)} m/s | B=${fmt(Bfield, 4)} T`, true]
    ] : [
      ['Wire Force $|F| = ILB \\sin\\theta$', `${fmt(F, 5)} N`, !isNum(num('mfF'))],
      ['Current $I$ / Length $L$ / Field $B$', `I=${fmt(A, 5)} A | L=${fmt(B_in, 4)} m | B=${fmt(Bfield, 4)} T`, true]
    ];
    if (mode === 'charge' && isNum(extra) && extra > 0 && Math.abs(A) > 0 && Bfield > 0) {
      const rHelix = extra * B_in * Math.abs(sinT) / (Math.abs(A) * Bfield);
      const Tcyc = 2 * Math.PI * extra / (Math.abs(A) * Bfield);
      items.push(['Helical / Cyclotron Radius $r = \\frac{mv \\sin\\theta}{|q|B}$', `${fmt(rHelix, 5)} m (${fmt(rHelix * 1e2, 4)} cm)`]);
      items.push(['Full Period $T$ / 90° Arc Time', `T = ${fmt(Tcyc, 4)} s | t_90° = ${fmt(Tcyc / 4, 4)} s`]);
    }
    setOut('mfOut', resGrid(items), 'ok');
    return;
  }

  // Dipole mode: mu = N*I*A, tau = mu*B*sin(th), U = -mu*B*cos(th)
  const N = (isNum(extra) && extra > 0) ? extra : 1;
  const blanks = [F, A, B_in, Bfield].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('mfOut', 'Leave EXACTLY ONE of (τ, I, Area A, B) blank to solve.', 'err'); return; }
  if (!isNum(F)) {
    F = N * A * B_in * Bfield * Math.abs(sinT);
  } else {
    if (Math.abs(sinT) < 1e-12) { setOut('mfOut', 'Cannot back-solve from τ when sinθ = 0.', 'err'); return; }
    if (!isNum(A)) A = F / (N * B_in * Bfield * Math.abs(sinT));
    else if (!isNum(B_in)) B_in = F / (N * A * Bfield * Math.abs(sinT));
    else if (!isNum(Bfield)) Bfield = F / (N * A * B_in * Math.abs(sinT));
  }
  const mu = N * A * B_in;
  const U = -mu * Bfield * cosT;
  setOut('mfOut', resGrid([
    ['Magnetic Dipole Moment $\\mu = NIA$', `${fmt(mu, 5)} A·m² (J/T)`, true],
    ['Torque $|\\tau| = \\mu B \\sin\\theta$', `${fmt(F, 5)} N·m`, !isNum(num('mfF'))],
    ['Potential Energy $U = -\\mu B \\cos\\theta$', `${fmt(U, 5)} J (180° flip W = ${fmt(2 * Math.abs(mu * Bfield), 5)} J)`, true],
    ['$I$ / Area $A$ / Field $B$ ($N=' + N + '$)', `I=${fmt(A, 4)} A | A=${fmt(B_in, 4)} m² | B=${fmt(Bfield, 4)} T`]
  ]), 'ok');
}
function onMfModeChange(skipReset) {
  const mode = $('mfMode').value;
  if ($('mfLblF')) {
    if (mode === 'charge') {
      $('mfLblF').innerHTML = 'Magnetic Force F <span class="unit">N</span>';
      $('mfLblA').innerHTML = 'Charge |q| <span class="unit">C</span>';
      $('mfLblB').innerHTML = 'Speed v <span class="unit">m/s</span>';
      $('mfLblExtra').innerHTML = 'Particle Mass m <span class="unit">kg (opt, for r &amp; T)</span>';
      if ($('mfExtraField')) $('mfExtraField').style.display = '';
      if (!skipReset) {
        $('mfF').value = ''; $('mfA').value = '1.602176634e-19'; $('mfB').value = '1e6'; $('mfField').value = '0.5'; $('mfExtra').value = '1.6726219e-27'; $('mfTh').value = '90';
      }
    } else if (mode === 'wire') {
      $('mfLblF').innerHTML = 'Wire Force F <span class="unit">N</span>';
      $('mfLblA').innerHTML = 'Current I <span class="unit">A</span>';
      $('mfLblB').innerHTML = 'Wire Length L <span class="unit">m</span>';
      if ($('mfExtraField')) $('mfExtraField').style.display = 'none';
      if (!skipReset) {
        $('mfF').value = ''; $('mfA').value = '5'; $('mfB').value = '0.20'; $('mfField').value = '0.5'; $('mfTh').value = '90';
      }
    } else {
      $('mfLblF').innerHTML = 'Torque τ <span class="unit">N·m</span>';
      $('mfLblA').innerHTML = 'Current I <span class="unit">A</span>';
      $('mfLblB').innerHTML = 'Loop Area A <span class="unit">m²</span>';
      $('mfLblExtra').innerHTML = 'Number of Turns N';
      if ($('mfExtraField')) $('mfExtraField').style.display = '';
      if (!skipReset) {
        $('mfF').value = ''; $('mfA').value = '2.0'; $('mfB').value = '0.01'; $('mfField').value = '0.4'; $('mfExtra').value = '1'; $('mfTh').value = '30';
      }
    }
  }
  calcMagForceDipole();
}
function presetMfWire() {
  $('mfMode').value = 'wire'; onMfModeChange(true);
  $('mfTh').value = '90'; $('mfF').value = String(+(0.1 * PHYS.g).toPrecision(6));
  $('mfA').value = ''; $('mfB').value = '0.20'; $('mfField').value = '0.5'; $('mfExtra').value = '1';
  calcMagForceDipole();
}
function presetMfDipole() {
  $('mfMode').value = 'dipole'; onMfModeChange(true);
  $('mfTh').value = '30'; $('mfF').value = '';
  $('mfA').value = '2.0'; $('mfB').value = '0.01'; $('mfField').value = '0.4'; $('mfExtra').value = '50';
  calcMagForceDipole();
}

function onHsModeChange(skipReset) {
  const mode = $('hsMode').value;
  if ($('hsLblY')) {
    if (mode === 'hall') {
      $('hsLblY').innerHTML = 'Hall Voltage V_H <span class="unit">V</span>';
      $('hsLbl1').innerHTML = 'Current I <span class="unit">A</span>';
      $('hsLbl2').innerHTML = 'Magnetic Field B <span class="unit">T</span>';
      $('hsLbl3').innerHTML = 'Carrier Density n <span class="unit">m⁻³</span>';
      $('hsLbl4').innerHTML = 'Slab Thickness t <span class="unit">m</span>';
      if (!skipReset) { $('hsY').value = ''; $('hs1').value = '10'; $('hs2').value = '0.5'; $('hs3').value = '8.5e28'; $('hs4').value = '1e-3'; }
    } else {
      $('hsLblY').innerHTML = 'Mass/Charge m/q <span class="unit">kg/C</span>';
      $('hsLbl1').innerHTML = 'Selector Field E <span class="unit">V/m</span>';
      $('hsLbl2').innerHTML = 'Selector B_sel <span class="unit">T</span>';
      $('hsLbl3').innerHTML = 'Analyzer Field B₀ <span class="unit">T</span>';
      $('hsLbl4').innerHTML = 'Orbit Radius R <span class="unit">m</span>';
      if (!skipReset) { $('hsY').value = ''; $('hs1').value = '5e4'; $('hs2').value = '0.2'; $('hs3').value = '0.5'; $('hs4').value = '0.12'; }
    }
  }
  calcHallSpec();
}

function calcHallSpec() {
  const mode = $('hsMode').value;
  let Y = num('hsY'), v1 = num('hs1'), v2 = num('hs2'), v3 = num('hs3'), v4 = num('hs4');
  const blanks = [Y, v1, v2, v3, v4].filter(x => !isNum(x)).length;
  if (blanks !== 1) { setOut('hsOut', 'Leave EXACTLY ONE of the 5 fields blank to solve.', 'err'); return; }
  if ([Y, v1, v2, v3, v4].filter(isNum).some(x => x <= 0)) {
    setOut('hsOut', 'All entered quantities must be strictly positive.', 'err');
    return;
  }

  if (mode === 'hall') {
    // V_H = I * B / (n * e * t)
    const e = PHYS.e;
    if (!isNum(Y)) Y = (v1 * v2) / (v3 * e * v4);
    else if (!isNum(v1)) v1 = (Y * v3 * e * v4) / v2;
    else if (!isNum(v2)) v2 = (Y * v3 * e * v4) / v1;
    else if (!isNum(v3)) v3 = (v1 * v2) / (Y * e * v4);
    else if (!isNum(v4)) v4 = (v1 * v2) / (Y * v3 * e);
    setOut('hsOut', resGrid([
      ['Hall Voltage $V_H$', `${fmt(Y, 5)} V (${fmt(Y * 1e6, 4)} µV)`, !isNum(num('hsY'))],
      ['Current $I$ / Field $B$', `I = ${fmt(v1, 5)} A | B = ${fmt(v2, 5)} T`, !isNum(num('hs1')) || !isNum(num('hs2'))],
      ['Carrier Density $n$ / Thickness $t$', `n = ${fmt(v3, 4)} m⁻³ | t = ${fmt(v4 * 1e3, 4)} mm`, !isNum(num('hs3')) || !isNum(num('hs4'))]
    ]), 'ok');
  } else {
    // Mass spec: m/q = B_sel * B0 * R / E  (Y=m/q, v1=E, v2=B_sel, v3=B0, v4=R)
    if (!isNum(Y)) Y = (v2 * v3 * v4) / v1;
    else if (!isNum(v1)) v1 = (v2 * v3 * v4) / Y;
    else if (!isNum(v2)) v2 = (Y * v1) / (v3 * v4);
    else if (!isNum(v3)) v3 = (Y * v1) / (v2 * v4);
    else if (!isNum(v4)) v4 = (Y * v1) / (v2 * v3);
    const vSel = v1 / v2;
    const mSingleE = Y * PHYS.e;
    const uKg = 1.6605390666e-27;
    setOut('hsOut', resGrid([
      ['Mass-to-Charge Ratio $m/q$', `${fmt(Y, 5)} kg/C`, !isNum(num('hsY'))],
      ['Mass if singly ionized ($q = +e$)', `${fmt(mSingleE, 5)} kg (${fmt(mSingleE / uKg, 4)} u)`, true],
      ['Selected Speed $v = E / B_{\\text{sel}}$', `${fmt(vSel, 5)} m/s`],
      ['$E$ / $B_{\\text{sel}}$ / $B_0$ / $R$', `E=${fmt(v1, 4)} V/m | B_sel=${fmt(v2, 4)} T | B₀=${fmt(v3, 4)} T | R=${fmt(v4, 4)} m`, !isNum(num('hs1')) || !isNum(num('hs2')) || !isNum(num('hs3')) || !isNum(num('hs4'))]
    ]), 'ok');
  }
}
function presetHsMass() {
  $('hsMode').value = 'mass'; onHsModeChange(true);
  $('hsY').value = '';
  $('hs1').value = '5e4'; $('hs2').value = '0.2'; $('hs3').value = '0.5'; $('hs4').value = '0.12';
  calcHallSpec();
}

// Exactly n numbers separated by commas or spaces, else null. A decimal comma gives one value too many.
function parseNumLine(line, n) {
  const t = String(line).trim().split(/\s*,\s*|\s+/);
  return t.length === n && t.every(x => x !== '' && isNum(Number(x))) ? t.map(Number) : null;
}
function badLineMsg(line, want) {
  const safe = String(line).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `Cannot read the line <code>${safe}</code>: need exactly ${want}. Write decimals with a point (0.05, not 0,05).`;
}

function calcMultiWireB() {
  const lines = $('mwList').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const wires = [];
  for (const l of lines) {
    const p = parseNumLine(l, 3);
    if (!p) { setOut('mwOut', badLineMsg(l, '3 values I, x, y'), 'err'); return; }
    wires.push({ I: p[0], x: p[1], y: p[2] });
  }
  const P = parseNumLine($('mwP').value, 2);
  if (!wires.length || !P) {
    setOut('mwOut', 'Enter at least 1 wire (I, x, y) and probe point P(x, y).', 'err');
    return;
  }
  let Bx = 0, By = 0;
  for (const w of wires) {
    const dx = P[0] - w.x, dy = P[1] - w.y;
    const r2 = dx * dx + dy * dy;
    if (r2 < 1e-18) { setOut('mwOut', 'Probe point P coincides with a wire!', 'err'); return; }
    // For I along +z (out of page), B = (mu0 I / 2pi r^2) * (-dy, dx)
    const fac = (PHYS.mu0 * w.I) / (2 * Math.PI * r2);
    Bx += fac * (-dy);
    By += fac * dx;
  }
  const Bmag = Math.hypot(Bx, By);
  const ang = Math.atan2(By, Bx) * 180 / Math.PI;
  setOut('mwOut', resGrid([
    ['Net $\\vec{B}(P)$ Vector $(B_x, B_y)$', `(${fmt(Bx, 5)}, ${fmt(By, 5)}) T`, true],
    ['Magnitude $|\\vec{B}_{\\text{net}}(P)|$', `${fmt(Bmag, 5)} T (${fmt(Bmag * 1e6, 4)} µT)`, true],
    ['Direction Angle (from $+x$)', `${fmt(ang, 3)}°`]
  ]), 'ok');
}

