// ---------- MODULE 11: MAGNETISM, RHR, VELOCITY SELECTOR, BIOT-SAVART, LENZ & FARADAY ----------
function vecName(v) {
  const [x, y, z] = v;
  const m = Math.hypot(x, y, z);
  if (m < 1e-12) return 'ZERO (parallel vectors → no cross product!)';
  const dirs = [];
  if (Math.abs(x) > 1e-9) dirs.push(x > 0 ? '+x (Right →)' : '−x (Left ←)');
  if (Math.abs(y) > 1e-9) dirs.push(y > 0 ? '+y (Up ↑)' : '−y (Down ↓)');
  if (Math.abs(z) > 1e-9) dirs.push(z > 0 ? '+z (Out of screen ⊙)' : '−z (Into screen ⊗)');
  return dirs.join(' + ');
}

function calcRHR() {
  const mode = $('rhrMode').value, s = num('rhrS');
  const A = $('rhrA').value.split(',').map(Number);
  const B = $('rhrB').value.split(',').map(Number);
  const cx = A[1] * B[2] - A[2] * B[1];
  const cy = A[2] * B[0] - A[0] * B[2];
  const cz = A[0] * B[1] - A[1] * B[0];
  const mult = (mode === 'lorentz' || mode === 'wire') ? s : 1;
  const R = [mult * cx, mult * cy, mult * cz];
  const flipNote = (mode === 'lorentz' && s < 0) ? 'YES — negative charge (electron) REVERSED A × B!' : 'No sign flip (positive scalar).';
  setOut('rhrOut', resGrid([
    ['Raw Cross Product $\\vec{A} \\times \\vec{B}$', `${vecName([cx, cy, cz])}  (${cx}, ${cy}, ${cz})`],
    ['Sign Flip Applied?', flipNote],
    ['FINAL Force / Torque Direction', `${vecName(R)}  (${fmt(R[0], 3)}, ${fmt(R[1], 3)}, ${fmt(R[2], 3)})`, true]
  ]), 'ok');
}
function presetQ21() {
  $('rhrMode').value = 'lorentz'; $('rhrS').value = '-1';
  $('rhrA').value = '0,1,0'; $('rhrB').value = '0,0,1';
  calcRHR();
}
function presetQ25() {
  $('rhrMode').value = 'lorentz'; $('rhrS').value = '-1';
  $('rhrA').value = '0,1,0'; $('rhrB').value = '0,0,-1';
  calcRHR();
}

function applyVsPart() {
  const p = $('vsPart').value;
  if (p === 'proton') { $('vsQ').value = '1.602176634e-19'; $('vsM').value = '1.67e-27'; }
  else if (p === 'electron') { $('vsQ').value = '1.602176634e-19'; $('vsM').value = '9.1093837e-31'; }
}
function calcVelSelector() {
  const q = num('vsQ'), m = num('vsM'), dV = num('vsDV'), sig = num('vsSig'), Edir = num('vsE'), Bin = num('vsB');
  const v = Math.sqrt(2 * q * dV / m);
  const E = isNum(Edir) ? Edir : sig / PHYS.eps0;
  const Bsel = E / v;
  const Bcyc = isNum(Bin) ? Bin : Bsel;
  const r = m * v / (q * Bcyc);
  const T = 2 * Math.PI * m / (q * Bcyc);
  setOut('vsOut', resGrid([
    ['Speed from $\\Delta V$: $v = \\sqrt{\\frac{2q\\Delta V}{m}}$', `${fmt(v, 5)} m/s`, true],
    ['Electric Field $E$ (between $\\pm\\sigma$ plates)', `${fmt(E, 5)} V/m`],
    ['Required $B = E/v$ (Straight Line!)', `${fmt(Bsel, 5)} T`, true],
    ['Cyclotron Radius $r = \\frac{mv}{qB}$', `${fmt(r, 4)} m`],
    ['Cyclotron Period $T = \\frac{2\\pi m}{qB}$', `${fmt(T, 4)} s (f = ${fmt(1 / T, 4)} Hz)`]
  ]), 'ok');
}
function presetQ23() {
  $('vsPart').value = 'proton'; $('vsQ').value = '1.602176634e-19'; $('vsM').value = '1.67e-27';
  $('vsDV').value = '200'; $('vsSig').value = '1.00e-6'; $('vsE').value = ''; $('vsB').value = '';
  calcVelSelector();
}

function calcBField() {
  const t = $('bfType').value, I1 = num('bfI1'), I2 = num('bfI2'), R = num('bfR'), y = num('bfY'), N = num('bfN') || 1, chi = num('bfChi') || 0;
  const mu = (1 + chi) * PHYS.mu0;
  if (t === 'wire') {
    const B = mu * I1 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([['$B$ (Straight Wire)', `${fmt(B, 5)} T`, true]]), 'ok');
  } else if (t === 'parallel') {
    const Fpl = PHYS.mu0 * I1 * I2 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([
      ['Force per Length $F/\\ell$', `${fmt(Fpl, 5)} N/m`, true],
      ['Direction', 'Same current direction → ATTRACT; Opposite → REPEL']
    ]), 'ok');
  } else if (t === 'loop') {
    const B = mu * N * I1 * R * R / (2 * Math.pow(R * R + y * y, 1.5));
    const B0 = mu * N * I1 / (2 * R);
    setOut('bfOut', resGrid([
      [`$B$ on axis at $y =$ ${y} m`, `${fmt(B, 5)} T`, true],
      ['$B$ at center ($y = 0$)', `${fmt(B0, 5)} T`]
    ]), 'ok');
  } else if (t === 'solenoid') {
    const B = mu * (N / y) * I1;
    const mat = chi > 10 ? 'Ferromagnetic' : chi > 0 ? 'Paramagnetic' : chi < 0 ? 'Diamagnetic' : 'Vacuum / Air';
    setOut('bfOut', resGrid([
      ['Solenoid $B = (1+\\chi)\\mu_0 \\frac{N}{L} I$', `${fmt(B, 5)} T`, true],
      ['Material Type', `${mat} (μ_r = ${fmt(1 + chi, 4)})`]
    ]), 'ok');
  } else if (t === 'toroid') {
    const B = mu * N * I1 / (2 * Math.PI * R);
    setOut('bfOut', resGrid([['Toroid $B = \\frac{\\mu NI}{2\\pi r}$', `${fmt(B, 5)} T`, true]]), 'ok');
  } else if (t === 'concentric') {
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
  calcBField();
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
  // Convention: +z = out of screen (⊙). If dB/dt > 0, change points OUT (+z) -> induced B opposes -> INTO (-z) -> CLOCKWISE!
  // If dB/dt < 0, change points IN (-z) -> induced B opposes -> OUT (+z) -> ANTI-CLOCKWISE!
  const bInd = chg === 'pos' ? 'INTO screen (⊗, −z)' : 'OUT of screen (⊙, +z)';
  const curDir = chg === 'pos' ? 'CLOCKWISE (↻)' : 'ANTI-CLOCKWISE / CCW (↺)';
  setOut('lenzOut', resGrid([
    ['Induced $B_{\\text{ind}}$ (opposes $dB/dt$!)', bInd],
    ['Induced Current Direction', curDir, true],
    ['Key Insight (Q26!)', 'Lenz depends ONLY on the sign of $dB/dt$, NOT on the sign of $B$ itself! (Even at $B = 0$, if $dB/dt \\neq 0$, current is NON-ZERO!)']
  ]), 'ok');
}

function calcFaraday() {
  const mode = $('farMode').value, B = num('farB'), L = num('farL'), V = num('farV'), R = num('farR'), ex = num('farExtra') || 0;
  if (mode === 'lin') {
    // B(t) = B0 * (c + omega * t), square loop side a = L, dB/dt = B0 * omega (V), N = ex || 1
    const N = ex > 0 ? ex : 1;
    const A = L * L;
    const dBdt = B * V;
    const emf = Math.abs(N * A * dBdt);
    const I = emf / R;
    const P = emf * I;
    setOut('farOut', resGrid([
      ['Flux Rate $|d\\Phi/dt| = a^2 B_0 \\omega$', `${fmt(A * Math.abs(dBdt), 5)} Wb/s (Area a² = ${fmt(A, 4)} m²)`],
      ['Induced EMF $|\\varepsilon| = N a^2 B_0 \\omega$', `${fmt(emf, 5)} V (${fmt(emf * 1e3, 4)} mV)`, true],
      ['Induced Current $I = \\varepsilon/R$', `${fmt(I, 5)} A (${fmt(I * 1e3, 4)} mA)`, true],
      ['Power $P = \\varepsilon I$ & Scaling (Q23!)', `${fmt(P * 1e3, 4)} mW • 2a → 4ε & 4I | 2R → same ε, ½I`]
    ]), 'ok');
  } else if (mode === 'rail') {
    const emf = B * L * V, I = emf / R, Fm = B * I * L, P = emf * I;
    setOut('farOut', resGrid([
      ['Motional EMF $\\varepsilon = B\\ell v$', `${fmt(emf, 5)} V`, true],
      ['Induced Current $I = \\varepsilon/R$', `${fmt(I, 5)} A`, true],
      ['Braking Force $F_m = \\frac{B^2 \\ell^2 v}{R}$', `${fmt(Fm, 5)} N`],
      ['Dissipated Power $P = I^2 R$', `${fmt(P, 5)} W`]
    ]), 'ok');
  } else if (mode === 'rod') {
    const emf = 0.5 * B * L * L * V, I = emf / R, tau = 0.5 * I * B * L * L, P = emf * I;
    setOut('farOut', resGrid([
      ['Rotating Rod EMF $\\varepsilon = \\frac{1}{2} B r^2 \\omega$', `${fmt(emf, 5)} V`, true],
      ['Current $I = \\frac{B r^2 \\omega}{2R}$', `${fmt(I, 5)} A`, true],
      ['Magnetic Torque $\\tau = \\frac{1}{2} I B r^2$', `${fmt(tau, 5)} N·m`],
      ['Power $P = \\frac{B^2 r^4 \\omega^2}{4R}$', `${fmt(P, 5)} W`]
    ]), 'ok');
  } else if (mode === 'exp') {
    // B(t) = B0 * exp(-alpha * t), circular coil radius r=L, alpha=V, R=R, t=ex
    const A = Math.PI * L * L;
    const Bt = B * Math.exp(-V * ex);
    const emf = Math.abs(A * B * V * Math.exp(-V * ex));
    const I = emf / R;
    const Eind = emf / (2 * Math.PI * L);
    setOut('farOut', resGrid([
      [`$B(t =$ ${ex} s$)$`, `${fmt(Bt, 4)} T`],
      ['Induced EMF $|\\varepsilon| = \\alpha \\pi r^2 B(t)$', `${fmt(emf, 5)} V`, true],
      ['Current $I = \\varepsilon/R$', `${fmt(I, 5)} A`],
      ['Induced $E$-field $= \\frac{\\varepsilon}{2\\pi r}$', `${fmt(Eind, 5)} V/m`, true]
    ]), 'ok');
  } else if (mode === 'ac') {
    const N = ex || 1, emfMax = N * B * L * V, Imax = emfMax / R;
    setOut('farOut', resGrid([
      ['Peak AC EMF $\\varepsilon_{\\max} = NBA\\omega$', `${fmt(emfMax, 5)} V`, true],
      ['RMS EMF $\\varepsilon_{\\text{rms}} = \\frac{\\varepsilon_{\\max}}{\\sqrt{2}}$', `${fmt(emfMax / Math.SQRT2, 5)} V`],
      ['Peak Current $I_{\\max}$', `${fmt(Imax, 5)} A`]
    ]), 'ok');
  } else if (mode === 'hall') {
    // V_H = I*B*l / (n*e*A), where B=B, width l=L, I=V, n=R, A=ex
    const A = ex || 2e-5;
    const VH = (V * B * L) / (R * PHYS.e * A);
    const vd = V / (R * PHYS.e * A);
    setOut('farOut', resGrid([
      ['Hall Voltage $V_H = \\frac{IB\\ell}{neA}$', `${fmt(VH, 5)} V (${fmt(VH * 1e6, 4)} µV)`, true],
      ['Drift Velocity $v_d$', `${fmt(vd, 4)} m/s`]
    ]), 'ok');
  }
}
function preset2025Q24() {
  $('farMode').value = 'lin'; $('farB').value = '0.21'; $('farL').value = '0.10';
  $('farV').value = '6.0'; $('farR').value = '0.035'; $('farExtra').value = '1';
  calcFaraday();
}

function calcFourWires() {
  const I1 = num('sqW1'), I2 = num('sqW2'), I3 = num('sqW3');
  if (![I1, I2, I3].every(isNum)) { setOut('sqWOut', 'Enter signed currents for Wires #1, #2, and #3.', 'err'); return; }
  // +z = OUT of screen (⊙), -z = INTO screen (⊗) at square center:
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
  $('mfTh').value = '90'; $('mfF').value = '0.982';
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

function calcMultiWireB() {
  const lines = $('mwList').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const wires = [];
  for (const l of lines) {
    const p = l.split(/[,\s]+/).map(Number);
    if (p.length >= 3 && p.every(isNum)) wires.push({ I: p[0], x: p[1], y: p[2] });
  }
  const P = $('mwP').value.split(/[,\s]+/).map(Number);
  if (!wires.length || P.length < 2 || !isNum(P[0]) || !isNum(P[1])) {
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

