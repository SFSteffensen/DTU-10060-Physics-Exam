// ---------- MODULE 03: FORCES ----------
function calcIncline() {
  const m = num('incM'), ang = num('incAng'), mus = num('incMus'), muk = num('incMuk'), FappIn = num('incF'), targetA = num('incTargetA'), g = PHYS.g;
  if (!isNum(m) || m <= 0 || !isNum(ang)) { setOut('incOut', 'Enter positive mass m and angle θ.', 'err'); return; }
  const rad = ang * Math.PI / 180;
  const N = m * g * Math.cos(rad);
  const Fg_par = m * g * Math.sin(rad); // downhill magnitude

  // Inverse mode: Target acceleration a (+ uphill) is provided
  if (isNum(targetA)) {
    const dir = $('incDir') ? $('incDir').value : 'down';
    const fricSign = dir === 'down' ? 1 : -1; // friction acts uphill (+1) if sliding downhill, downhill (-1) if sliding uphill
    if (!isNum(FappIn) && isNum(muk)) {
      const fk = muk * N;
      const Freq = m * targetA + Fg_par - fricSign * fk;
      setOut('incOut', resGrid([
        ['Required Applied/Drag Force $F_{\\text{up}}$ (+ uphill)', `${fmt(Freq, 5)} N`, true],
        ['Normal Force $N$ / Kinetic Friction $f_k$', `N = ${fmt(N, 4)} N | f_k = ${fmt(fk, 4)} N`],
        ['Gravity along slope $mg\\sin\\theta$', `${fmt(Fg_par, 4)} N`],
        ['Motion & Target $a$', `Sliding ${dir}hill at a = ${fmt(targetA, 4)} m/s² (+ uphill)`]
      ]), 'ok');
      return;
    }
    if (!isNum(muk) && isNum(FappIn)) {
      if (N <= 0) { setOut('incOut', 'Normal force N must be > 0 to solve for μ_k.', 'err'); return; }
      const fk = fricSign * (m * targetA + Fg_par - FappIn);
      const solvedMu = fk / N;
      if (solvedMu < 0) { setOut('incOut', `Solved μ_k = ${fmt(solvedMu, 4)} < 0 — check motion direction or sign of a/F.`, 'err'); return; }
      setOut('incOut', resGrid([
        ['Required Kinetic Friction $\\mu_k$', `${fmt(solvedMu, 5)} (f_k = ${fmt(fk, 4)} N)`, true],
        ['Normal Force $N$ / $mg\\sin\\theta$', `N = ${fmt(N, 4)} N | mg·sinθ = ${fmt(Fg_par, 4)} N`]
      ]), 'ok');
      return;
    }
    setOut('incOut', 'In inverse mode (Target a set), leave EITHER F_up OR μ_k blank to solve for it.', 'err');
    return;
  }

  const Fapp = isNum(FappIn) ? FappIn : 0;
  const fsMax = (mus || 0) * N, fk = (muk || 0) * N;
  const FnetNoFric = Fapp - Fg_par; // positive = uphill
  let status, a;
  if (Math.abs(FnetNoFric) <= fsMax) {
    status = `STAYS AT REST (static f_s = ${fmt(-FnetNoFric)} N ≤ ${fmt(fsMax)} N)`;
    a = 0;
  } else if (FnetNoFric > 0) {
    a = (FnetNoFric - fk) / m;
    status = `SLIDES UPHILL (a = +${fmt(a)} m/s²)`;
  } else {
    a = (FnetNoFric + fk) / m;
    status = `SLIDES DOWNHILL (a = ${fmt(a)} m/s²)`;
  }
  setOut('incOut', resGrid([
    ['Normal Force $N$', `${fmt(N)} N`],
    ['Gravity along slope $mg\\sin\\theta$', `${fmt(Fg_par)} N`],
    ['Max Static $f_{s,\\max}$ / Kinetic $f_k$', `${fmt(fsMax)} / ${fmt(fk)} N`],
    ['State & Acceleration (+ uphill)', status, true],
    ['Critical slip angle $\\arctan(\\mu_s)$', `${fmt(Math.atan(mus || 0) * 180 / Math.PI)}°`]
  ]), 'ok');
}
function presetTrain25Q8() {
  $('incM').value = '100'; $('incAng').value = '21.3'; $('incMus').value = '0.100'; $('incMuk').value = '0.100';
  $('incF').value = ''; $('incTargetA').value = '0'; $('incDir').value = 'down';
  calcIncline();
}

function calcPulley() {
  const type = $('pulType').value, m1 = num('pulM1'), m2 = num('pulM2'), p3 = num('pulMu') || 0, g = PHYS.g;
  if ($('pulElevOpts')) $('pulElevOpts').style.display = type === 'elevator' ? '' : 'none';
  if (type === 'table') {
    const fk = p3 * m1 * g;
    const a_away = -(m2 * g + fk) / (m1 + m2);
    const a_toward = -(m2 * g - fk) / (m1 + m2);
    const T_toward = m2 * (g + a_toward); // wait a_toward is negative (toward left pulley = down for m2)
    const T_down = m2 * (g - Math.abs(a_toward));
    setOut('pulOut', resGrid([
      ['Moving AWAY from pulley ($t \\lt t_{\\text{stop}}$)', `a = ${fmt(a_away)} m/s² (friction + tension same dir!)`, true],
      ['Moving TOWARD pulley ($t \\gt t_{\\text{stop}}$)', m2 * g > fk ? `a = ${fmt(a_toward)} m/s² (smaller |a|!)` : 'Stops (m₂g ≤ μ_k m₁g)', true],
      ['Tension $T$ (moving toward pulley)', `${fmt(T_down)} N`],
      ['Frictionless table ($\\mu_k = 0$)', `a = ${fmt(m2 * g / (m1 + m2))} m/s²`]
    ]), 'ok');
  } else if (type === 'atwood') {
    const a = (m2 - m1) * g / (m1 + m2);
    const T = 2 * m1 * m2 * g / (m1 + m2);
    setOut('pulOut', resGrid([
      ['Acceleration $a$ (+ toward $m_2$)', `${fmt(a)} m/s²`, true],
      ['String Tension $T$', `${fmt(T)} N`, true]
    ]), 'ok');
  } else {
    // Sign of a (+ = up) from direction of travel and speeding up / slowing down:
    // speeding up ⇒ a along v; slowing down ⇒ a opposite v.
    const dir = $('pulElevDir').value, sense = $('pulElevSense').value;
    const aMag = Math.abs(p3);
    const vSign = dir === 'up' ? 1 : -1;
    const a = sense === 'const' ? 0 : (sense === 'speed' ? vSign : -vSign) * aMag;
    if (!isNum(m1) || !isNum(m2) || m1 < 0 || m2 < 0) { setOut('pulOut', 'Enter non-negative masses M_cab and m_person.', 'err'); return; }
    const T1 = (m1 + m2) * (g + a), T2 = (m1 + 2 * m2) * (g + a), N = m2 * (g + a);
    const aDir = a > 0 ? 'upward' : a < 0 ? 'downward' : 'zero';
    const rows = [
      ['Acceleration $a$ (+ up)', `${fmt(a)} m/s² (${aDir}${p3 < 0 ? '; |a| used' : ''})`],
      ['Cable tension $T = (M+m)(g+a)$', `${fmt(T1)} N`, true],
      ['Normal force on person $N = m(g+a)$', `${fmt(N)} N (scale reads ${fmt(N / g, 4)} kg)`],
      ['Tension w/ 2 people $T_2$', `${fmt(T2)} N`],
      ['Difference $T_2 - T_1 = m(g+a)$ (Q6!)', `${fmt(T2 - T1)} N`],
      ['$g$ used', `${fmt(g, 6)} m/s²`]
    ];
    if (g + a < 0) rows.unshift(['⚠ Non-physical', 'Downward a > g: the cable would have to push (slack cable ⇒ free fall).']);
    setOut('pulOut', resGrid(rows), g + a < 0 ? 'err' : 'ok');
  }
}
function presetElevatorSlowUp() {
  // 400 kg cab + 100 kg person, moving up but slowing at 2 m/s², g = 10 m/s²
  $('globalG').value = 'custom'; $('globalGCustom').value = '10';
  $('pulType').value = 'elevator';
  $('pulM1').value = '400'; $('pulM2').value = '100'; $('pulMu').value = '2';
  $('pulElevDir').value = 'up'; $('pulElevSense').value = 'slow';
  updateGravity();   // refreshes badge + all g-dependent solvers (incl. calcPulley)
}

function calcDrag() {
  const mode = $('drgMode') ? $('drgMode').value : 'quad';
  const m = num('drgM'), ang = num('drgAng'), v = num('drgV') || 0, g = PHYS.g;
  if (!isNum(m) || m <= 0 || !isNum(ang)) { setOut('drgOut', 'Enter positive mass m and slope angle θ.', 'err'); return; }
  const Fdrive = m * g * Math.sin(ang * Math.PI / 180);
  if (mode === 'stokes') {
    const eta = num('drgEta'), r = num('drgRad');
    if (!isNum(eta) || !isNum(r) || eta <= 0 || r <= 0) { setOut('drgOut', 'Enter positive viscosity η and sphere radius r.', 'err'); return; }
    const ks = 6 * Math.PI * eta * r;
    const Fs = ks * v;
    const vt = Fdrive / ks;
    const tau = m / ks;
    setOut('drgOut', resGrid([
      ['Stokes Coefficient $k = 6\\pi\\eta r$', `${fmt(ks, 5)} kg/s`],
      [`Stokes Drag Force at $v = ${v}$ m/s`, `${fmt(Fs, 5)} N`],
      ['Terminal Speed $v_t = \\frac{mg\\sin\\theta}{6\\pi\\eta r}$', `${fmt(vt, 5)} m/s (${fmt(vt * 3.6, 4)} km/h)`, true],
      ['Net Accel at $v$ / Time Const $\\tau = m/k$', `${fmt((Fdrive - Fs) / m, 4)} m/s² | τ = ${fmt(tau, 4)} s`]
    ]), 'ok');
    return;
  }
  const rho = num('drgRho'), Cd = num('drgCd'), A = num('drgA');
  const D = 0.5 * rho * Cd * A;
  if (!isNum(D) || D <= 0 || Fdrive < 0) { setOut('drgOut', 'Enter positive ρ, C_D, A and θ ∈ [0°, 180°].', 'err'); return; }
  const Fd = D * v * v;
  const vt = Math.sqrt(Fdrive / D);
  setOut('drgOut', resGrid([
    ['Drag Coefficient $D = \\frac{1}{2}\\rho C_D A$', `${fmt(D)} kg/m`],
    [`Drag Force at $v = ${v}$ m/s`, `${fmt(Fd)} N`],
    ['Terminal Speed $v_t$', `${fmt(vt)} m/s (${fmt(vt * 3.6)} km/h)`, true],
    ['Net Accel at $v$', `${fmt((Fdrive - Fd) / m)} m/s²`]
  ]), 'ok');
}

function calcBanked() {
  const R = num('bnkR'), angIn = num('bnkAng'), vRaw = num('bnkV'), vU = parseFloat($('bnkVu').value), mu = num('bnkMu') || 0, g = PHYS.g;
  if (!isNum(R) || R <= 0 || mu < 0) { setOut('bnkOut', 'Enter positive turn radius R and μ_s ≥ 0.', 'err'); return; }
  const vIn = isNum(vRaw) ? vRaw * vU : NaN;
  let ang = angIn;
  if (!isNum(ang) && isNum(vIn) && vIn > 0) {
    ang = Math.atan((vIn * vIn) / (R * g)) * 180 / Math.PI;
  }
  if (!isNum(ang) || ang < 0 || ang >= 90) { setOut('bnkOut', 'Enter bank angle θ ∈ [0°, 90°) OR leave θ blank and enter speed v.', 'err'); return; }
  const rad = ang * Math.PI / 180;
  const s = Math.sin(rad), c = Math.cos(rad);
  const vIdeal = Math.sqrt(R * g * Math.tan(rad));
  const items = [
    ['Bank Angle $\\theta$ (ideal for $v_{\\text{ideal}}$)', `${fmt(ang, 4)}°`, !isNum(angIn)],
    ['Ideal (No-Friction) Speed $v_{\\text{ideal}}$', `${fmt(vIdeal, 5)} m/s (${fmt(vIdeal * 3.6, 4)} km/h)`, !isNum(vRaw)]
  ];
  if (mu > 0) {
    const denMax = c - mu * s;
    const vMaxStr = denMax <= 0 ? '∞ (no upper slip limit — μ_s·tanθ ≥ 1)' : `${fmt(Math.sqrt(R * g * (s + mu * c) / denMax), 5)} m/s (${fmt(Math.sqrt(R * g * (s + mu * c) / denMax) * 3.6, 4)} km/h)`;
    const numMin = s - mu * c;
    const vMinStr = numMin <= 0 ? '0 m/s (holds at rest on bank)' : `${fmt(Math.sqrt(R * g * numMin / (c + mu * s)), 5)} m/s (${fmt(Math.sqrt(R * g * numMin / (c + mu * s)) * 3.6, 4)} km/h)`;
    items.push(['Max Safe Speed $v_{\\max}$ (with $\\mu_s$)', vMaxStr, true]);
    items.push(['Min Safe Speed $v_{\\min}$ (with $\\mu_s$)', vMinStr, true]);
  }
  if (isNum(vIn) && vIn >= 0) {
    items.push(['At Entered $v$: Ideal Bank Angle', `${fmt(Math.atan((vIn * vIn) / (R * g)) * 180 / Math.PI, 4)}°`]);
  }
  setOut('bnkOut', resGrid(items), 'ok');
}

function calcConical() {
  const L = num('conL'), ang = num('conAng'), m = num('conM'), mu = num('conMu'), g = PHYS.g;
  const rad = ang * Math.PI / 180;
  const R = L * Math.sin(rad);
  const T = m * g / Math.cos(rad);
  const omega = Math.sqrt(g / (L * Math.cos(rad)));
  const v = omega * R;
  const period = 2 * Math.PI / omega;
  const vRotorMin = Math.sqrt(g * L / mu);
  setOut('conOut', resGrid([
    ['Conical Orbit Radius $R = L\\sin\\theta$', `${fmt(R)} m`],
    ['String Tension $T = mg/\\cos\\theta$', `${fmt(T)} N`],
    ['Angular Speed $\\omega$ / Period', `${fmt(omega)} rad/s | ${fmt(period)} s`, true],
    ['Tangential Speed $v$', `${fmt(v)} m/s`],
    ['Rotor Wall $v_{\\min} = \\sqrt{gR/\\mu_s}$', `${fmt(vRotorMin)} m/s`, true]
  ]), 'ok');
}

function calcSpring() {
  const k1 = num('sprK1'), k2 = num('sprK2'), x1 = num('sprX1') || 0, x2 = num('sprX2') || 0;
  const F_twoEnd = k1 * (x1 + x2);
  const kPar = k1 + (isNum(k2) ? k2 : 0);
  const kSer = isNum(k2) && k2 > 0 ? (k1 * k2) / (k1 + k2) : k1;
  setOut('sprOut', resGrid([
    ['Two-End Stretch Force $k_1(\\Delta x_A + \\Delta x_B)$ (Q7!)', `${fmt(F_twoEnd)} N on BOTH ends`, true],
    ['Stored Energy $\\frac{1}{2}k_1(\\Delta x_A + \\Delta x_B)^2$', `${fmt(0.5 * k1 * (x1 + x2) ** 2)} J`],
    ['Parallel $k_{\\text{eq}} = k_1 + k_2$', `${fmt(kPar)} N/m`],
    ['Series $k_{\\text{eq}} = \\frac{k_1 k_2}{k_1 + k_2}$', `${fmt(kSer)} N/m`]
  ]), 'ok');
}


// ---------- Stacked blocks with friction between them (June 2025 Q8) ----------
function calcStacked() {
  const which = $('stkWhich').value, F = num('stkF'), mt = num('stkMt'), mb = num('stkMb');
  const mus = num('stkMus'), muk = num('stkMuk'), muf = num('stkMuf') || 0, g = PHYS.g;
  if (![F, mt, mb, mus, muk].every(isNum)) { setOut('stkOut', 'Enter F, both masses and both friction coefficients.', 'err'); return; }
  if (mt <= 0 || mb <= 0) { setOut('stkOut', 'Masses must be > 0.', 'err'); return; }
  if (F < 0 || mus < 0 || muk < 0 || muf < 0) { setOut('stkOut', 'F and μ values must be ≥ 0 (F is the magnitude, pulling to the right).', 'err'); return; }
  const M = mt + mb, ffMax = muf * M * g;          // floor friction (treated as both static & kinetic)
  // F needed to make the blocks slip relative to each other
  const Fslip = which === 'top' ? mt * g * (mus - muf) * M / mb : M * g * (mus + muf);
  let at, ab, regime, fBetween;
  if (F <= ffMax && !(which === 'top' && F > mus * mt * g)) {
    at = ab = 0; regime = 'At rest (floor friction holds)'; fBetween = which === 'top' ? F : 0;
  } else if (F <= Fslip) {
    at = ab = (F - ffMax) / M; regime = 'Move together (static friction holds)';
    fBetween = which === 'top' ? F - mt * at : mt * at;
  } else {
    regime = 'Blocks SLIP relative to each other (kinetic friction μ_k)';
    fBetween = muk * mt * g;
    if (which === 'top') { at = (F - fBetween) / mt; ab = Math.max(0, (fBetween - ffMax) / mb); }
    else { at = muk * g; ab = (F - fBetween - ffMax) / mb; }
  }
  const acm = (mt * at + mb * ab) / M;
  setOut('stkOut', resGrid([
    ['Regime', regime, true],
    ['$a$ of centre of mass', `${fmt(acm)} m/s²`, true],
    ['$a_{\\text{top}}$ / $a_{\\text{bottom}}$', `${fmt(at)} / ${fmt(ab)} m/s²`],
    ['Friction between blocks', `${fmt(fBetween)} N (max static μ_s·m_top·g = ${fmt(mus * mt * g)} N)`],
    [`Max $F$ on ${which} block before slipping`, `${fmt(Fslip)} N`],
    ['Smooth floor shortcut', muf === 0 ? `a_cm = F/(m_top+m_bottom) = ${fmt(F / M)} m/s² always` : 'n/a (floor has friction)']
  ].concat(muk > mus ? [['Note', '$\\mu_k \\gt \\mu_s$ is unusual — check the coefficients']] : [])), 'ok');
}
function presetJune25Q8() {
  $('stkWhich').value = 'top'; $('stkF').value = '20'; $('stkMt').value = '1'; $('stkMb').value = '1';
  $('stkMus').value = '0.80'; $('stkMuk').value = '0.50'; $('stkMuf').value = '0';
  calcStacked();
}

// ---------- Two boxes on tables + movable pulley with hanging mass (Training 2025 Q9) ----------
// Rope: box M ─ fixed pulley ─ down under movable pulley (carrying m) ─ up ─ fixed pulley ─ box M.
// Symmetry ⇒ each box moves as far as m drops: a_box = a_m. Box: T − μMg = Ma. Mass: mg − 2T = ma.
function calcMovPulley() {
  const mode = $('mpMode').value, M = num('mpM'), m = num('mpm'), g = PHYS.g;
  if (!isNum(M) || !isNum(m) || M <= 0 || m <= 0) { setOut('mpOut', 'Enter box mass M and hanging mass m (> 0).', 'err'); return; }
  let mu, a, note = '';
  if (mode === 'a') {
    mu = num('mpMu');
    if (!isNum(mu) || mu < 0) { setOut('mpOut', 'Enter μ ≥ 0.', 'err'); return; }
    a = g * (m - 2 * mu * M) / (m + 2 * M);
    if (a < 0) { a = 0; note = 'mg ≤ 2μMg: friction can hold it — stays at rest (if released from rest).'; }
  } else {
    a = num('mpA');
    if (!isNum(a)) { setOut('mpOut', 'Enter the acceleration a of the hanging mass (0 for constant velocity).', 'err'); return; }
    mu = (m * g - (m + 2 * M) * a) / (2 * M * g);
    if (mu < 0) { setOut('mpOut', `That a would need μ = ${fmt(mu)} < 0 — a cannot exceed g·m/(m + 2M) = ${fmt(g * m / (m + 2 * M))} m/s².`, 'err'); return; }
  }
  // At rest, static friction only supplies what is needed: T = mg/2 (not μMg)
  const T = note ? m * g / 2 : M * (a + mu * g);
  const rows = [
    [mode === 'a' ? 'Acceleration $a$ (boxes & mass)' : 'Friction coefficient $\\mu$', mode === 'a' ? `${fmt(a)} m/s²` : fmt(mu, 4), true],
    ['Rope tension $T$', `${fmt(T)} N`],
    ['Formula', mode === 'a' ? '$a = \\frac{g(m - 2\\mu M)}{m + 2M}$' : '$\\mu = \\frac{mg - (m + 2M)a}{2Mg}$; $a=0 \\Rightarrow \\mu = \\frac{m}{2M}$'],
    ['Constraint', '$a_{\\text{box}} = a_{\\text{hanging}}$ (symmetric movable pulley)']
  ];
  if (note) rows.push(['Note', note]);
  setOut('mpOut', resGrid(rows), 'ok');
}
function presetTrain25Q9() {
  $('mpMode').value = 'mu'; $('mpM').value = '10'; $('mpm').value = '2'; $('mpA').value = '0';
  calcMovPulley();
}
