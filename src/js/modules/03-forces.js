// ---------- MODULE 03: FORCES ----------
function calcIncline() {
  const m = num('incM'), ang = num('incAng'), mus = num('incMus'), muk = num('incMuk'), FappIn = num('incF'), targetA = num('incTargetA'), g = PHYS.g;
  const fMode = $('incFMode')?.value || 'parallel';
  const speed = num('incV');
  const powerRows = Fpar => isNum(speed) && speed >= 0
    ? [['Power of $F$ at speed $v$: $P = |F\\cos\\phi|\\,v$', `${fmt(Math.abs(Fpar) * speed, 4)} W`, true]] : [];
  if ($('incPhiField')) $('incPhiField').style.display = fMode === 'custom' ? '' : 'none';
  if (!isNum(m) || m <= 0 || !isNum(ang) || ang <= -90 || ang >= 90) { setOut('incOut', 'Enter positive mass m and angle θ ∈ (−90°, 90°).', 'err'); return; }
  if ((isNum(mus) && mus < 0) || (isNum(muk) && muk < 0)) { setOut('incOut', 'Friction coefficients μ_s, μ_k must be ≥ 0.', 'err'); return; }
  const rad = ang * Math.PI / 180;
  // Angle φ measured above the incline surface toward the outward normal (+φ lifts off slope; horizontal push uphill ⇒ φ = −θ)
  let phiDeg = 0;
  if (fMode === 'horiz') phiDeg = -ang;
  else if (fMode === 'custom') {
    const phiIn = num('incPhi');
    if (!isNum(phiIn)) { setOut('incOut', 'Enter custom angle φ (degrees relative to slope).', 'err'); return; }
    phiDeg = phiIn;
  }
  const phi = phiDeg * Math.PI / 180;
  const cosP = Math.cos(phi), sinP = Math.sin(phi);
  const Fg_par = m * g * Math.sin(rad); // downhill magnitude (+ if θ > 0)
  const N0 = m * g * Math.cos(rad);
  const phiNote = fMode === 'parallel' ? 'parallel to slope (φ = 0°)' : fMode === 'horiz' ? `horizontal (φ = −θ = ${fmt(phiDeg, 4)}°)` : `custom φ = ${fmt(phiDeg, 4)}° above slope`;

  // Inverse mode: Target acceleration a (+ uphill) is provided
  if (isNum(targetA)) {
    const dir = $('incDir') ? $('incDir').value : 'down';
    const fricSign = dir === 'down' ? 1 : -1; // friction acts uphill (+1) if sliding downhill, downhill (-1) if sliding uphill
    if (!isNum(FappIn) && isNum(muk)) {
      const denom = cosP - fricSign * muk * sinP;
      if (Math.abs(denom) < 1e-12) { setOut('incOut', 'Denominator cosφ ∓ μ_k sinφ ≈ 0 — cannot achieve this motion with a finite force at this angle.', 'err'); return; }
      const Freq = (m * targetA + Fg_par - fricSign * muk * N0) / denom;
      const N = N0 - Freq * sinP;
      if (N < 0) { setOut('incOut', `Solved F = ${fmt(Freq, 5)} N gives N = ${fmt(N, 4)} N < 0 — block lifts off the incline!`, 'err'); return; }
      const fk = muk * N;
      setOut('incOut', resGrid([
        ['Required Force $F$', `${fmt(Freq, 5)} N (${phiNote})`, true],
        ['$F_\\parallel = F\\cos\\phi$ / $F_\\perp = F\\sin\\phi$', `${fmt(Freq * cosP, 4)} N / ${fmt(Freq * sinP, 4)} N`],
        ['Normal Force $N$ / Kinetic Friction $f_k$', `N = ${fmt(N, 4)} N | f_k = ${fmt(fk, 4)} N`],
        ['Gravity along slope $mg\\sin\\theta$', `${fmt(Fg_par, 4)} N`],
        ['Motion & Target $a$', `Sliding ${dir}hill at a = ${fmt(targetA, 4)} m/s² (+ uphill)`]
      ].concat(powerRows(Freq * cosP))), 'ok');
      return;
    }
    if (!isNum(muk) && isNum(FappIn)) {
      const N = N0 - FappIn * sinP;
      if (N <= 0) { setOut('incOut', `Normal force N = ${fmt(N, 4)} N ≤ 0 (block lifts off) — cannot solve for μ_k.`, 'err'); return; }
      const fk = fricSign * (m * targetA + Fg_par - FappIn * cosP);
      const solvedMu = fk / N;
      if (solvedMu < 0) { setOut('incOut', `Solved μ_k = ${fmt(solvedMu, 4)} < 0 — check motion direction or sign of a/F.`, 'err'); return; }
      setOut('incOut', resGrid([
        ['Required Kinetic Friction $\\mu_k$', `${fmt(solvedMu, 5)} (f_k = ${fmt(fk, 4)} N)`, true],
        ['Normal Force $N$ / $mg\\sin\\theta$', `N = ${fmt(N, 4)} N | mg·sinθ = ${fmt(Fg_par, 4)} N`],
        ['Force Components ($\\phi$)', `F_∥ = ${fmt(FappIn * cosP, 4)} N | F_⊥ = ${fmt(FappIn * sinP, 4)} N (${phiNote})`]
      ].concat(powerRows(FappIn * cosP))), 'ok');
      return;
    }
    setOut('incOut', 'In inverse mode (Target a set), leave EITHER F OR μ_k blank to solve for it.', 'err');
    return;
  }

  const Fapp = isNum(FappIn) ? FappIn : 0;
  const Fpar = Fapp * cosP, Fperp = Fapp * sinP;
  const N = N0 - Fperp;
  if (N < 0) {
    const ax = (Fpar - Fg_par) / m, ay = -N / m;
    setOut('incOut', resGrid([
      ['⚠ LIFTOFF ($N \\lt 0$)', `F_⊥ = ${fmt(Fperp, 4)} N > mg cosθ = ${fmt(N0, 4)} N — block leaves surface!`, true],
      ['No-surface accel $(a_\\parallel, a_\\perp)$', `(${fmt(ax, 4)}, ${fmt(ay, 4)}) m/s²`]
    ]), 'err');
    return;
  }
  // μ_k > μ_s is impossible. If one of the two is still the example value (only the other was entered,
  // e.g. by the question search), drop the example and say so; if both were entered, it is an error.
  let muS = mus, muK = muk, dropped = '';
  if (isNum(mus) && isNum(muk) && muk > mus * 1.01) {
    const isExample = id => $(id).value === $(id).defaultValue;
    if (isExample('incMus') && !isExample('incMuk')) { muS = NaN; dropped = `μ_s = ${fmt(mus)} is the example value and is below your μ_k: it is not used. Enter your own μ_s if the problem gives one.`; }
    else if (isExample('incMuk') && !isExample('incMus')) { muK = NaN; dropped = `μ_k = ${fmt(muk)} is the example value and is above your μ_s: it is not used. Enter your own μ_k if the problem gives one.`; }
    else { setOut('incOut', `μ_k = ${fmt(muk)} exceeds μ_s = ${fmt(mus)}: kinetic friction cannot exceed static friction. Correct or clear one of μ_s, μ_k.`, 'err'); return; }
  }
  // At rest friction is at least μ_k, also when μ_s is left blank
  const musEff = Math.max(muS || 0, muK || 0);
  const fsMax = musEff * N, fk = (muK || 0) * N;
  const FnetNoFric = Fpar - Fg_par; // positive = uphill
  let status, a;
  if (Math.abs(FnetNoFric) <= fsMax) {
    status = `STAYS AT REST (static f_s = ${fmt(-FnetNoFric)} N ≤ ${fmt(fsMax)} N)`;
    a = 0;
  } else if (!isNum(muK) && musEff > 0) {
    setOut('incOut', `The block slides (|F_∥ − mg sinθ| = ${fmt(Math.abs(FnetNoFric))} N > μ_s N = ${fmt(fsMax)} N): enter μ_k to get the acceleration.`, 'err'); return;
  } else if (FnetNoFric > 0) {
    a = (FnetNoFric - fk) / m;
    status = `SLIDES UPHILL (a = +${fmt(a)} m/s²)`;
  } else {
    a = (FnetNoFric + fk) / m;
    status = `SLIDES DOWNHILL (a = ${fmt(a)} m/s²)`;
  }
  // Largest mass the same F can still move uphill / forward: F(cosφ + μ sinφ) = Mg(sinθ + μ cosθ)
  const maxRows = [];
  const Mmax = mu => Fapp * (cosP + mu * sinP) / (g * (Math.sin(rad) + mu * Math.cos(rad)));
  const both = mu => `M ≤ ${fmt(Mmax(mu), 4)} kg → ${Math.max(0, Math.floor(Mmax(mu) / m + 1e-9))} boxes of ${fmt(m, 4)} kg`;
  const usable = mu => isNum(mu) && mu > 0 && Math.sin(rad) + mu * Math.cos(rad) > 0 && Mmax(mu) > 0;
  if (Fapp > 0) {
    if (usable(muK)) maxRows.push(['Largest load $F$ keeps moving (up / forward, $\\mu_k$)', both(muK), true]);
    if (usable(muS) && muS !== muK) maxRows.push(['Largest load $F$ can start from rest ($\\mu_s$)', both(muS)]);
  }
  setOut('incOut', resGrid([
    ['Normal Force $N = mg\\cos\\theta - F\\sin\\phi$', `${fmt(N)} N (${phiNote})`],
    ['Gravity along slope $mg\\sin\\theta$', `${fmt(Fg_par)} N`],
    ['Applied $F_\\parallel$ / $F_\\perp$', `${fmt(Fpar)} N / ${fmt(Fperp)} N`],
    ['Max Static $f_{s,\\max}$ / Kinetic $f_k$', `${fmt(fsMax)} / ${fmt(fk)} N`],
    ['State & Acceleration (+ uphill)', status, true],
    ['Critical slip angle $\\arctan(\\mu_s)$', `${fmt(Math.atan(musEff) * 180 / Math.PI)}°`]
  ].concat(powerRows(Fpar), maxRows, dropped ? [['⚠ Note', dropped, true]] : !isNum(mus) && muk > 0 ? [['Note', '$\\mu_s$ is blank: it is taken as $\\mu_k$ (at least) for the rest test']] : [])), dropped ? 'warn' : 'ok');
}
function presetTrain25Q8() {
  $('incM').value = '100'; $('incAng').value = '21.3'; $('incMus').value = '0.100'; $('incMuk').value = '0.100';
  $('incF').value = ''; $('incV').value = ''; $('incFMode').value = 'parallel'; $('incTargetA').value = '0'; $('incDir').value = 'down';
  calcIncline();
}

function calcPulley() {
  const type = $('pulType').value, m1 = num('pulM1'), m2 = num('pulM2'), p3 = num('pulMu') || 0, g = PHYS.g;
  if ($('pulElevOpts')) $('pulElevOpts').style.display = type === 'elevator' ? '' : 'none';
  if ($('pulTableOpts')) $('pulTableOpts').style.display = type === 'table' ? '' : 'none';
  if (type === 'table') {
    if (!isNum(m1) || !isNum(m2) || m1 <= 0 || m2 <= 0) { setOut('pulOut', 'Enter positive masses m₁ and m₂.', 'err'); return; }
    if (p3 < 0) { setOut('pulOut', 'Friction μ_k must be ≥ 0.', 'err'); return; }
    const musIn = num('pulMus');
    const mus = isNum(musIn) ? musIn : p3;
    if (mus < 0) { setOut('pulOut', 'Static friction μ_s must be ≥ 0.', 'err'); return; }
    if (p3 > mus * 1.01) { setOut('pulOut', `μ_k = ${fmt(p3)} exceeds μ_s = ${fmt(mus)}: kinetic friction cannot exceed static friction. Correct or clear μ_s.`, 'err'); return; }
    const v0 = num('pulV0');
    const fsMax = mus * m1 * g, fk = p3 * m1 * g;
    const holds = m2 * g <= Math.max(fsMax, fk);
    const a_away = -(m2 * g + fk) / (m1 + m2);
    const a_toward = -(m2 * g - fk) / (m1 + m2);
    const T_away = m2 * (g + a_away); // same as m1*|a_away| - fk
    const T_toward = m2 * (g + a_toward);
    const rows = [
      ['Static Hold Check (from rest)', holds ? `HOLDS AT REST (m₂g = ${fmt(m2 * g)} ≤ μ_s m₁g = ${fmt(fsMax)} N, T = ${fmt(m2 * g)} N)` : `SLIDES TOWARD PULLEY (m₂g = ${fmt(m2 * g)} > μ_s m₁g = ${fmt(fsMax)} N)`, true],
      [holds ? 'Only if set moving AWAY from pulley (initial velocity)' : 'Moving AWAY from pulley ($t \\lt t_{\\text{stop}}$)', `a = ${fmt(a_away)} m/s² (friction + tension same dir!)`, !holds],
      ['Tension $T$ (moving AWAY)', T_away >= 0 ? `${fmt(T_away)} N` : `${fmt(T_away)} N ⚠ slack string (μ_k > 1!)`],
      [holds ? 'Only if set moving TOWARD the pulley (initial velocity)' : 'Moving TOWARD pulley ($t \\gt t_{\\text{stop}}$)', m2 * g > fk ? `a = ${fmt(a_toward)} m/s² (smaller |a|!)` : m2 * g < fk ? `a = +${fmt(a_toward)} m/s² (slows to a stop, m₂g < μ_k m₁g)` : 'a = 0 (constant speed, m₂g = μ_k m₁g)', !holds],
      ['Tension $T$ (moving TOWARD)', `${fmt(T_toward)} N`],
      ['Frictionless table ($\\mu_k = 0$)', `a = ${fmt(m2 * g / (m1 + m2))} m/s²`]
    ];
    if (isNum(v0) && v0 > 0) {
      const tStop = v0 / Math.abs(a_away);
      const dStop = (v0 * v0) / (2 * Math.abs(a_away));
      rows.push(['Stop time / distance ($v_0$ away)', `t_stop = ${fmt(tStop, 4)} s | d_stop = ${fmt(dStop, 4)} m`, true]);
      if (holds) {
        rows.push(['After stopping', 'STAYS AT REST permanently ($m_2 g \\le \\mu_s m_1 g$)']);
      } else if (m2 * g > fk) {
        const tBack = Math.sqrt(2 * dStop / Math.abs(a_toward));
        rows.push(['Reversal return time', `t_back = ${fmt(tBack, 4)} s (total = ${fmt(tStop + tBack, 4)} s)`]);
      }
    }
    setOut('pulOut', resGrid(rows), 'ok');
  } else if (type === 'atwood') {
    if (!isNum(m1) || !isNum(m2) || m1 <= 0 || m2 <= 0) { setOut('pulOut', 'Enter positive masses m₁ and m₂.', 'err'); return; }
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
    const scale = num('pulScale');
    const fromScale = isNum(scale);
    if (fromScale && scale < 0) { setOut('pulOut', 'A scale reading cannot be negative.', 'err'); return; }
    if (fromScale && !(m2 > 0)) { setOut('pulOut', 'A scale reading needs a person mass m > 0.', 'err'); return; }
    const a = fromScale ? scale / m2 - g : sense === 'const' ? 0 : (sense === 'speed' ? vSign : -vSign) * aMag;
    if (!isNum(m1) || !isNum(m2) || m1 < 0 || m2 < 0) { setOut('pulOut', 'Enter non-negative masses M_cab and m_person.', 'err'); return; }
    const T1 = (m1 + m2) * (g + a), T2 = (m1 + 2 * m2) * (g + a), N = m2 * (g + a);
    const aDir = a > 0 ? 'upward' : a < 0 ? 'downward' : 'zero';
    // Symbolic answers (|a| = a): exam questions often give only letters M, m, a
    const ga = !fromScale && sense === 'const' ? 'g' : (a >= 0 ? '(g+a)' : '(g-a)');
    const rows = [
      ['Symbolic ($a = |a|$, ' + (fromScale ? 'from scale reading' : sense === 'const' ? 'constant speed' : `${dir === 'up' ? 'up' : 'down'} & ${sense === 'speed' ? 'speeding up' : 'slowing down'}`) + ')',
        `$T_1 = (M+m)${ga}$<br>$T_2 = (M+2m)${ga}$<br>$T_2 - T_1 = m${ga}$<br>$N = m${ga}$`, true],
      ['Acceleration $a$ (+ up)', `${fmt(a)} m/s² (${aDir}${!fromScale && p3 < 0 ? '; |a| used' : ''})`],
      ['Cable tension $T = (M+m)(g+a)$', `${fmt(T1)} N`, true],
      ['Normal force on person $N = m(g+a)$', `${fmt(N)} N (scale reads ${fmt(N / g, 4)} kg)`],
      ['Tension w/ 2 people $T_2$', `${fmt(T2)} N`],
      ['Difference $T_2 - T_1 = m(g+a)$ (Q6!)', `${fmt(T2 - T1)} N`],
      ['$g$ used', `${fmt(g, 6)} m/s²`]
    ];
    if (fromScale) rows.splice(1, 0, ['From scale: $a = N/m - g$', Math.abs(a) < 0.005 * g
      ? `${fmt(a, 3)} m/s² ≈ 0: at rest or constant velocity`
      : `${a > 0 ? '+' : ''}${fmt(a, 3)} m/s²: ${a > 0 ? 'speeding up going up, or slowing down going down' : 'slowing down going up, or speeding up going down'}`, true]);
    if (g + a < 0) rows.unshift(['⚠ Non-physical', 'Downward a > g: the cable would have to push (slack cable ⇒ free fall).']);
    setOut('pulOut', resGrid(rows), g + a < 0 ? 'err' : 'ok');
  }
}
function presetElevatorSlowUp() {
  // 400 kg cab + 100 kg person, moving up but slowing at 2 m/s², g = 10 m/s²
  $('globalG').value = 'custom'; $('globalGCustom').value = '10';
  $('pulType').value = 'elevator';
  $('pulM1').value = '400'; $('pulM2').value = '100'; $('pulMu').value = '2'; $('pulScale').value = '';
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
    if (Fdrive < 0) { setOut('drgOut', 'Enter θ ∈ [0°, 180°].', 'err'); return; }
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
  const m2 = num('drgM2'), vt1 = isNum(num('drgVt1')) ? num('drgVt1') : vt;
  const scaled = m2 > 0 && vt1 > 0
    ? [['Same $\\rho C_D A$, new mass $m_2$: $v_{t2} = v_{t1}\\sqrt{m_2/m}$', `${fmt(vt1 * Math.sqrt(m2 / m))} m/s (from ${fmt(vt1)} m/s at ${fmt(m)} kg)`, true]] : [];
  if (scaled.length && Math.abs(vt1 / vt - 1) > 0.01) scaled.push(['Note', 'The entered $v_{t1}$ differs from the $v_t$ above: the $m_2$ row uses your $v_{t1}$, the other rows use $\\rho$, $C_D$ and $A$']);
  setOut('drgOut', resGrid([
    ['Drag Coefficient $D = \\frac{1}{2}\\rho C_D A$', `${fmt(D)} kg/m`],
    [`Drag Force at $v = ${v}$ m/s`, `${fmt(Fd)} N`],
    ['Terminal Speed $v_t$', `${fmt(vt)} m/s (${fmt(vt * 3.6)} km/h)`, true],
    ['Net Accel at $v$', `${fmt((Fdrive - Fd) / m)} m/s²`]
  ].concat(scaled)), 'ok');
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
  let ang = num('conAng');
  const L = num('conL'), m = num('conM'), mu = num('conMu'), g = PHYS.g;
  if (![L, m].every(isNum) || L <= 0 || m <= 0) { setOut('conOut', 'Enter positive length/radius L and mass m.', 'err'); return; }
  const Tin = num('conT'), vIn = num('conV');
  let solved = '';
  if (!isNum(ang)) {
    if (isNum(Tin)) {
      if (Tin <= m * g) { setOut('conOut', `Tension must exceed mg = ${fmt(m * g)} N.`, 'err'); return; }
      ang = Math.acos(m * g / Tin) * 180 / Math.PI;
      solved = '$\\cos\\theta = mg/T$';
    } else if (vIn > 0) {
      // v² = gL sin²θ / cosθ, a quadratic in cosθ
      const v2 = vIn * vIn;
      ang = Math.acos((Math.sqrt(v2 * v2 + 4 * g * g * L * L) - v2) / (2 * g * L)) * 180 / Math.PI;
      solved = '$v^2 = gL\\sin^2\\theta/\\cos\\theta$';
    } else { setOut('conOut', 'Enter θ, or leave it blank and give T or v.', 'err'); return; }
  }
  if (ang <= 0 || ang >= 90) { setOut('conOut', 'Conical angle θ must be strictly between 0° and 90° (cosθ ≠ 0, R > 0).', 'err'); return; }
  if (!isNum(mu) || mu < 0) { setOut('conOut', 'Static friction μ_s must be ≥ 0.', 'err'); return; }
  const rad = ang * Math.PI / 180;
  const c = Math.cos(rad);
  const R = L * Math.sin(rad);
  const T = m * g / c;
  const omega = Math.sqrt(g / (L * c));
  const v = omega * R;
  const period = 2 * Math.PI / omega;
  const rotorStr = mu > 0 ? `${fmt(Math.sqrt(g * L / mu))} m/s` : '∞ (cannot hold without friction, μ_s = 0)';
  const extra = [];
  if (solved) extra.push(['Solved angle $\\theta$ from ' + solved, `${fmt(ang, 4)}°`, true]);
  if (solved && isNum(Tin) && vIn > 0 && Math.abs(v - vIn) / vIn > 0.02) extra.push(['Note', `T gives v = ${fmt(v, 3)} m/s, not the entered ${fmt(vIn, 3)} m/s (T was used)`]);
  if (!solved && (isNum(Tin) || isNum(vIn))) extra.push(['Note', '$\\theta$ is filled in, so the entered $T$ / $v$ are ignored (blank $\\theta$ to solve it)']);
  setOut('conOut', resGrid(extra.concat([
    ['Conical Orbit Radius $R = L\\sin\\theta$', `${fmt(R)} m`],
    ['String Tension $T = mg/\\cos\\theta$', `${fmt(T)} N`],
    ['Angular Speed $\\omega$ / Period', `${fmt(omega)} rad/s | ${fmt(period)} s`, true],
    ['Tangential Speed $v$', `${fmt(v)} m/s`],
    ['Rotor Wall $v_{\\min} = \\sqrt{gR/\\mu_s}$', rotorStr, true]
  ])), 'ok');
}

function calcSpring() {
  const k1 = num('sprK1'), k2 = num('sprK2'), x1 = num('sprX1') || 0, x2 = num('sprX2') || 0;
  const items = [];
  // Generic single-spring Hooke's law solver: F = k·Δx (solve any 1 blank)
  const sF = num('sprF'), sK = num('sprK'), sDx = num('sprDx'), sM = num('sprM');
  const sVals = [sF, sK, sDx];
  const sBlanks = sVals.filter(v => !isNum(v)).length;
  const hanging = sBlanks === 2 && isNum(sK) && sK > 0 && sM > 0;
  let unsolved = false;
  if (hanging) {
    const F = sM * PHYS.g, dx = F / sK;
    items.push(['Hanging Spring $\\Delta x = mg/k$', `${fmt(dx)} m (${fmt(dx * 100, 4)} cm)`, true]);
    items.push(['Spring Force $F = mg$', `${fmt(F)} N`]);
    items.push(['Elastic Energy $U_s = \\frac{1}{2}k(\\Delta x)^2$', `${fmt(0.5 * sK * dx * dx)} J`]);
  } else if (sBlanks === 0 && Math.abs(sF - sK * sDx) > 0.01 * Math.max(Math.abs(sF), Math.abs(sK * sDx))) {
    setOut('sprOut', `F = ${fmt(sF)} N contradicts k·Δx = ${fmt(sK * sDx)} N. Clear one of F, k, Δx.`, 'err'); return;
  } else if (sBlanks === 1) {
    let F = sF, k = sK, dx = sDx;
    if (!isNum(F)) {
      if (k < 0) { setOut('sprOut', 'Spring constant k must be ≥ 0.', 'err'); return; }
      F = k * dx;
      items.push(['Single Spring $|F| = k|\\Delta x|$', `${fmt(F)} N`, true]);
    } else if (!isNum(k)) {
      if (dx === 0) { setOut('sprOut', 'Δx must be non-zero to solve for k.', 'err'); return; }
      k = F / dx;
      if (k < 0) { setOut('sprOut', `Solved k = ${fmt(k)} N/m < 0 — F and Δx must have the same sign.`, 'err'); return; }
      items.push(['Single Spring $k = F/\\Delta x$', `${fmt(k)} N/m`, true]);
    } else {
      if (k <= 0) { setOut('sprOut', 'Spring constant k must be > 0 to solve for Δx.', 'err'); return; }
      dx = F / k;
      items.push(['Single Spring $\\Delta x = F/k$', `${fmt(dx)} m (${fmt(dx * 100, 4)} cm)`, true]);
    }
    items.push(['Elastic Energy $U_s = \\frac{1}{2}k(\\Delta x)^2$', `${fmt(0.5 * k * dx * dx)} J`]);
    if (isNum(sM) && sM > 0 && k > 0) {
      const yEq = sM * PHYS.g / k;
      items.push(['Vertical Eq. $y_{\\text{eq}} = mg/k$', `${fmt(yEq)} m (U_s = ${fmt(0.5 * k * yEq * yEq)} J)`]);
    }
  } else if (sBlanks === 0 && isNum(sM) && sM > 0 && sK > 0) {
    const yEq = sM * PHYS.g / sK;
    items.push(['Vertical Eq. $y_{\\text{eq}} = mg/k$', `${fmt(yEq)} m (U_s = ${fmt(0.5 * sK * yEq * yEq)} J)`, true]);
  } else if (sBlanks >= 2 && [sF, sK, sDx, sM].some(isNum)) {
    unsolved = true;
    items.push(['Single spring not solved', 'Give two of F, k, Δx, or k &gt; 0 and m &gt; 0 with F and Δx blank', true]);
  }
  if (isNum(k1) && k1 >= 0) {
    const F_twoEnd = k1 * (x1 + x2);
    const kPar = k1 + (isNum(k2) && k2 >= 0 ? k2 : 0);
    const kSer = isNum(k2) && k2 > 0 ? (k1 * k2) / (k1 + k2) : k1;
    items.push(['Two-End Stretch Force $k_1(\\Delta x_A + \\Delta x_B)$ (Q7!)', `${fmt(F_twoEnd)} N on BOTH ends`, sBlanks !== 1 && !hanging]);
    items.push(['Stored Energy $\\frac{1}{2}k_1(\\Delta x_A + \\Delta x_B)^2$', `${fmt(0.5 * k1 * (x1 + x2) ** 2)} J`]);
    items.push(['Parallel $k_{\\text{eq}} = k_1 + k_2$', `${fmt(kPar)} N/m`]);
    items.push(['Series $k_{\\text{eq}} = \\frac{k_1 k_2}{k_1 + k_2}$', `${fmt(kSer)} N/m`]);
  }
  if (!items.length) { setOut('sprOut', 'Leave 1 of (F, k, Δx) blank or enter k₁ ≥ 0.', 'err'); return; }
  setOut('sprOut', resGrid(items), unsolved ? 'warn' : 'ok');
}


// ---------- Stacked blocks with friction (2 or 3 blocks — June 2025 Q8 & May 2024 Q8–Q10) ----------
function calcStacked() {
  const count = parseInt($('stkCount')?.value || '2', 10);
  const is3 = count === 3;
  if ($('stkMmField')) $('stkMmField').style.display = is3 ? '' : 'none';
  if ($('stkMus2Field')) $('stkMus2Field').style.display = is3 ? '' : 'none';
  if ($('stkMuk2Field')) $('stkMuk2Field').style.display = is3 ? '' : 'none';
  if ($('stkOptMid')) $('stkOptMid').style.display = is3 ? '' : 'none';
  if ($('stkOptTied')) $('stkOptTied').style.display = is3 ? 'none' : '';
  if ($('stkWhich').value === (is3 ? 'tied' : 'middle')) $('stkWhich').value = 'top';

  const which = $('stkWhich').value, F = num('stkF'), mt = num('stkMt'), mb = num('stkMb');
  const mus = num('stkMus'), muk = num('stkMuk'), muf = num('stkMuf') || 0, g = PHYS.g;
  if (![F, mt, mb, mus, muk].every(isNum)) { setOut('stkOut', 'Enter F, all masses, and friction coefficients.', 'err'); return; }
  if (mt <= 0 || mb <= 0) { setOut('stkOut', 'Masses must be > 0.', 'err'); return; }
  if (F < 0 || mus < 0 || muk < 0 || muf < 0) { setOut('stkOut', 'F and μ values must be ≥ 0 (F is the magnitude, pulling to the right).', 'err'); return; }

  if (which === 'tied') {
    // Bottom block pulled, top block held by a rope to the wall: both its faces rub against the pull
    const M = mt + mb, Fstart = (mus * mt + muf * M) * g, Fkeep = (muk * mt + muf * M) * g;
    const moving = F > Fstart;
    setOut('stkOut', resGrid([
      ['Regime', moving ? 'Bottom block slides, top block held by the rope' : 'Bottom block at rest', true],
      ['Force to start the bottom block $F = \\mu_{13} m_1 g + \\mu_{\\text{floor}} (m_1+m_3) g$', `${fmt(Fstart)} N`, true],
      ['Force to pull it at constant speed ($\\mu_k$ on top face)', `${fmt(Fkeep)} N`],
      ['Bottom block acceleration $a_3$', `${fmt(moving ? Math.max(0, (F - Fkeep) / mb) : 0)} m/s²`],
      ['Rope tension on top block', moving ? `${fmt(muk * mt * g)} N (= kinetic friction from the bottom block)` : `at most ${fmt(mus * mt * g)} N (static, not determined at rest)`]
    ]), 'ok');
    return;
  }

  if (!is3) {
    const M = mt + mb, ffMax = muf * M * g;
    const f12Max = mus * mt * g;
    const Fslip = which === 'top'
      ? (mus * mt > muf * M ? mt * g * (mus - muf) * M / mb : f12Max)
      : M * g * (mus + muf);
    let at, ab, regime, fBetween, fFloor;
    if (F <= ffMax && !(which === 'top' && F > f12Max)) {
      at = ab = 0; regime = 'At rest (floor friction holds)';
      fBetween = which === 'top' ? F : 0; fFloor = F;
    } else if (F <= Fslip) {
      at = ab = (F - ffMax) / M; regime = 'Move together (static friction holds)';
      fBetween = which === 'top' ? F - mt * at : mt * at; fFloor = ffMax;
    } else {
      regime = 'Blocks SLIP relative to each other (kinetic friction μ_k)';
      fBetween = muk * mt * g;
      if (which === 'top') {
        at = (F - fBetween) / mt;
        ab = fBetween > ffMax ? (fBetween - ffMax) / mb : 0;
        fFloor = ab > 0 ? ffMax : fBetween;
      } else {
        at = muk * g;
        ab = Math.max(0, (F - fBetween - ffMax) / mb);
        fFloor = ffMax;
      }
    }
    const acm = (mt * at + mb * ab) / M;
    const fbdTop = ['m₁g', 'N₁₃', ...(Math.abs(fBetween) > 1e-12 ? ['f₁₃'] : []), ...(which === 'top' && F > 0 ? ['F'] : [])];
    const fbdBot = ['m₃g', 'N₁₃', 'N_floor', ...(Math.abs(fBetween) > 1e-12 ? ['f₁₃'] : []), ...(muf > 0 ? ['f_floor'] : []), ...(which === 'bottom' && F > 0 ? ['F'] : [])];
    setOut('stkOut', resGrid([
      ['Regime', regime, true],
      ['$a$ of centre of mass', `${fmt(acm)} m/s²`, true],
      ['$a_1$ (top) / $a_3$ (bottom)', `${fmt(at)} / ${fmt(ab)} m/s²`],
      ['Friction $f_{13}$ between blocks', `${fmt(fBetween)} N (max static = ${fmt(f12Max)} N)`],
      [`Max $F$ on ${which} block before slipping`, `${fmt(Fslip)} N`],
      ['Smooth floor shortcut', muf === 0 ? `a_cm = F/(m₁+m₃) = ${fmt(F / M)} m/s² always` : `Floor f = ${fmt(fFloor)} N (max = ${fmt(ffMax)} N)`],
      ['FBD $m_1$ (top) force count', `${fbdTop.length} forces: ${fbdTop.join(', ')}`],
      ['FBD $m_3$ (bottom) force count', `${fbdBot.length} forces: ${fbdBot.join(', ')}`]
    ].concat(muk > mus ? [['Note', '$\\mu_k \\gt \\mu_s$ is unusual — check the coefficients']] : [])), 'ok');
    return;
  }

  // 3-block exact solver: m1 (top), m2 (middle), m3 (bottom)
  const mm = num('stkMm'), mus2 = num('stkMus2'), muk2 = num('stkMuk2');
  if (![mm, mus2, muk2].every(isNum) || mm <= 0 || mus2 < 0 || muk2 < 0) {
    setOut('stkOut', 'Enter positive m₂ and non-negative μ_s(2–3), μ_k(2–3).', 'err'); return;
  }
  const m1 = mt, m2 = mm, m3 = mb, M = m1 + m2 + m3;
  if (muk > mus || muk2 > mus2) {
    setOut('stkOut', 'For 3 blocks μ_k must not exceed μ_s on either interface: correct μ_s or μ_k.', 'err'); return;
  }
  const f12s = mus * m1 * g, f12k = muk * m1 * g;
  const f23s = mus2 * (m1 + m2) * g, f23k = muk2 * (m1 + m2) * g;
  const ffs = muf * M * g;

  // Accelerations for a force P with friction limits L12, L23 (static until that interface has broken away, then kinetic).
  // f12 = force on 1 from 2, f23 = on 2 from 3, ff = on 3 from the floor. s = direction of slip, 0 = stuck.
  const solve = (P, L12, L23) => {
    const F1 = which === 'top' ? P : 0, F2 = which === 'middle' ? P : 0, F3 = which === 'bottom' ? P : 0;
    const tol = 1e-9;
    for (const s12 of [0, 1, -1]) for (const s23 of [0, 1, -1]) for (const s3 of [0, 1, -1]) {
      const e1 = F1 - s12 * L12, e2 = F2 + s12 * L12 - s23 * L23, e3 = F3 + s23 * L23 - s3 * ffs;
      // Blocks joined by a stuck interface move as one; a stuck floor holds block 3's group
      let a1, a2, a3;
      if (!s12 && !s23) a1 = a2 = a3 = s3 ? (e1 + e2 + e3) / M : 0;
      else if (!s12) { a1 = a2 = (e1 + e2) / (m1 + m2); a3 = s3 ? e3 / m3 : 0; }
      else if (!s23) { a1 = e1 / m1; a2 = a3 = s3 ? (e2 + e3) / (m2 + m3) : 0; }
      else { a1 = e1 / m1; a2 = e2 / m2; a3 = s3 ? e3 / m3 : 0; }
      const f12 = s12 ? -s12 * L12 : m1 * a1 - F1;
      const f23 = s23 ? -s23 * L23 : m2 * a2 - F2 + f12;
      const ff = s3 ? -s3 * ffs : m3 * a3 - F3 + f23;
      if (s12 ? s12 * (a1 - a2) < -tol : Math.abs(f12) > L12 + tol) continue;
      if (s23 ? s23 * (a2 - a3) < -tol : Math.abs(f23) > L23 + tol) continue;
      if (s3 ? s3 * a3 < -tol : Math.abs(ff) > ffs + tol) continue;
      return { a1, a2, a3, f12, f23, ff };
    }
    return null;
  };
  const slip = (x, y) => Math.abs(x - y) > 1e-8;

  // Raise the force slowly from 0: the interface with the lower threshold breaks first and drops to kinetic
  // friction, then the other threshold is found with that kinetic value. Infinity = it never slips.
  const lim = [f12s, f23s], Fslip = [Infinity, Infinity];
  let from = 0;
  for (let n = 0; n < 2; n++) {
    const breaking = P => {
      const r = solve(P, lim[0], lim[1]);
      return r ? [Fslip[0] === Infinity && slip(r.a1, r.a2), Fslip[1] === Infinity && slip(r.a2, r.a3)] : [false, false];
    };
    const any = P => breaking(P).some(Boolean);
    let lo = from, hi = Math.max(from, 1);
    while (!any(hi) && hi < 1e12) hi *= 2;
    if (!any(hi)) break;
    if (any(lo)) hi = lo;
    else for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (any(mid)) hi = mid; else lo = mid; }
    breaking(hi * (1 + 1e-7) + 1e-7).forEach((broke, i) => {
      if (broke) { Fslip[i] = hi; lim[i] = i ? f23k : f12k; }
    });
    from = hi;
  }
  const [Fslip12, Fslip23] = Fslip;
  const sol = solve(F, F > Fslip12 * (1 + 1e-7) ? f12k : f12s, F > Fslip23 * (1 + 1e-7) ? f23k : f23s);
  if (!sol) { setOut('stkOut', 'Could not classify the stick/slip state for these values.', 'err'); return; }
  for (const key of ['a1', 'a2', 'a3', 'f12', 'f23', 'ff']) if (Math.abs(sol[key]) < 1e-8) sol[key] = 0;
  const s12 = slip(sol.a1, sol.a2), s23 = slip(sol.a2, sol.a3);
  sol.regime = s12 && s23 ? (sol.a3 === 0 ? 'Both interfaces SLIP (block 3 at rest)' : 'All 3 blocks SLIP relative to each other')
    : s12 ? `Block 1 slips on (2+3); (2+3) ${sol.a3 === 0 ? 'at rest' : 'move together'}`
    : s23 ? `(1+2) slip on block 3; ${sol.a3 === 0 ? 'block 3 at rest' : 'all moving'}`
    : sol.a3 === 0 ? 'All 3 blocks at rest (floor holds)' : 'All 3 move together (static friction holds both)';
  const acm = (m1 * sol.a1 + m2 * sol.a2 + m3 * sol.a3) / M;

  const fbd1 = ['m₁g', 'N₁₂', 'f₁₂', ...(which === 'top' && F > 0 ? ['F'] : [])];
  const fbd2 = ['m₂g', 'N₁₂', 'N₂₃', 'f₁₂', 'f₂₃', ...(which === 'middle' && F > 0 ? ['F'] : [])];
  const fbd3 = ['m₃g', 'N₂₃', 'N_floor', 'f₂₃', ...(muf > 0 ? ['f_floor'] : []), ...(which === 'bottom' && F > 0 ? ['F'] : [])];

  setOut('stkOut', resGrid([
    ['Regime', sol.regime, true],
    ['$a_{\\text{cm}}$ (system)', `${fmt(acm)} m/s²`, true],
    ['$a_1$ / $a_2$ / $a_3$', `${fmt(sol.a1)} / ${fmt(sol.a2)} / ${fmt(sol.a3)} m/s²`, true],
    ['$f_{12}$ (max static)', `${fmt(Math.abs(sol.f12))} N (max ${fmt(f12s)} N)`],
    ['$f_{23}$ (max static)', `${fmt(Math.abs(sol.f23))} N (max ${fmt(f23s)} N)`],
    ['Slip thresholds (1–2 / 2–3), $F$ raised slowly from 0', `${Number.isFinite(Fslip12) ? fmt(Fslip12) + ' N' : 'never'} / ${Number.isFinite(Fslip23) ? fmt(Fslip23) + ' N' : 'never'}`],
    ['FBD $m_1$ (top)', `${fbd1.length} forces: ${fbd1.join(', ')}`],
    ['FBD $m_2$ (middle)', `${fbd2.length} forces: ${fbd2.join(', ')}`],
    ['FBD $m_3$ (bottom)', `${fbd3.length} forces: ${fbd3.join(', ')}`]
  ]), 'ok');
}
function presetJune25Q8() {
  $('stkCount').value = '2'; $('stkWhich').value = 'top'; $('stkF').value = '20'; $('stkMt').value = '1'; $('stkMb').value = '1';
  $('stkMus').value = '0.80'; $('stkMuk').value = '0.50'; $('stkMuf').value = '0';
  calcStacked();
}
function presetStk3() {
  $('stkCount').value = '3'; $('stkWhich').value = 'middle'; $('stkF').value = '18';
  $('stkMt').value = '1'; $('stkMm').value = '2'; $('stkMb').value = '3';
  $('stkMus').value = '0.6'; $('stkMuk').value = '0.4';
  $('stkMus2').value = '0.35'; $('stkMuk2').value = '0.25'; $('stkMuf').value = '0';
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
