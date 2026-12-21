// ---------- EM WEEK 1–6 EXTRA NUMERIC SOLVERS ----------
function calcEmW1() {
  const q1 = num('ew1Q1'), r1 = num('ew1R1'), r2 = num('ew1R2'), rmin = num('ew1Rmin'), mu = num('ew1MassU');
  const layout = $('ew1Layout') ? $('ew1Layout').value : 'between';
  if (![q1, r1, r2].every(isNum) || r1 <= 0 || r2 < 0) {
    setOut('ew1Out', 'Enter numeric q₁, strictly positive r₁ > 0, and r₂ ≥ 0.', 'err');
    return;
  }
  const q2 = (layout === 'between' ? +1 : -1) * q1 * (r2 / r1) ** 2;
  const note = layout === 'between' ? 'same sign as q₁ (opposing forces cancel)' : 'opposite sign to q₁ (push & pull cancel)';
  let vTxt = 'enter r_min and ion mass for this';
  if (isNum(rmin) || isNum(mu)) {
    if (rmin <= 0 || !isNum(mu) || mu <= 0) {
      vTxt = 'invalid (need r_min > 0, mass > 0)';
    } else {
      vTxt = `${fmt(Math.sqrt((PHYS.kC * PHYS.e * PHYS.e) / (mu * PHYS.u * rmin)), 4)} m/s`;
    }
  }
  setOut('ew1Out', resGrid([
    ['Balanced $q_2$ (zero $F$ on test $q$)', `${fmt(q2, 4)} nC (${note})`, true],
    ['Head-on Speed $v$ (2 equal $+e$ ions)', vTxt]
  ]), 'ok');
}
function calcHvdc() {
  const P = num('hvP') * 1e6, V = num('hvV') * 1e3, R = num('hvR');
  if (!(P >= 0 && V > 0 && R >= 0)) { setOut('hvOut', 'Enter power P ≥ 0, voltage V > 0 and line resistance R ≥ 0.', 'err'); return; }
  const I = P / V, Ploss = I * I * R, pct = (Ploss / P) * 100;
  setOut('hvOut', resGrid([['Current $I = P/V$', `${fmt(I, 4)} A`], ['Loss $P_{\\text{loss}} = I^2 R$', `${fmt(Ploss / 1e6, 4)} MW (${fmt(pct, 3)}%)`, true]]), 'ok');
}
function applyMetalPreset() {
  const m = { cu: [1, 8800, 0.0635], ag: [1, 10500, 0.108], al: [3, 2700, 0.0270] }[$('mnPreset').value];
  $('mnZ').value = m[0]; $('mnRho').value = m[1]; $('mnM').value = m[2]; calcMetalN();
}
function calcMetalN() {
  const Z = num('mnZ'), rho = num('mnRho'), M = num('mnM');
  if (!(Z > 0 && rho > 0 && M > 0)) { setOut('mnOut', 'Enter positive valence Z, density ρ and molar mass M.', 'err'); return; }
  const n = (Z * rho * PHYS.NA) / M;
  setOut('mnOut', resGrid([['Electron Density $n$', `${fmt(n, 4)} m⁻³`, true]]), 'ok');
}
function calcEmW3() {
  const part = $('ew3Part').value, mode = $('ew3Mode').value;
  const Kraw = num('ew3K'), L = num('ew3L'), r = num('ew3R');
  const m = part === 'proton' ? PHYS.mp : PHYS.me;
  const K = mode === 'ev' ? Kraw * PHYS.e : PHYS.e * Kraw * L;
  if (!(K > 0 && r > 0 && (mode === 'ev' || L > 0))) {
    setOut('ew3Out', mode === 'ev' ? 'Enter kinetic energy K > 0 (eV) and radius r > 0.' : 'Enter field E > 0 (V/m), distance L > 0 and radius r > 0.', 'err');
    return;
  }
  const v = Math.sqrt(2 * K / m), B = m * v / (PHYS.e * r);
  const x = K / (m * PHYS.c * PHYS.c);
  if (x <= 0.005) {
    setOut('ew3Out', resGrid([['Speed $v$', `${fmt(v, 4)} m/s`], ['Required $B = \\frac{mv}{qr}$', `${fmt(B, 4)} T`, true]]), 'ok');
    return;
  }
  const p = m * PHYS.c * Math.sqrt(x * (x + 2)), vRel = PHYS.c * Math.sqrt(x * (x + 2)) / (1 + x);
  setOut('ew3Out', resGrid([
    ['Speed $v$ (relativistic)', `${fmt(vRel, 4)} m/s (${fmt(vRel / PHYS.c, 3)}c)`],
    ['Required $B = \\frac{p}{er}$ (relativistic, $pc = \\sqrt{K^2 + 2Kmc^2}$)', `${fmt(p / (PHYS.e * r), 4)} T`, true],
    ['Classical (not valid at this energy)', `v = ${fmt(v, 4)} m/s | B = ${fmt(B, 4)} T`]
  ]), 'ok');
}
function calcEmW5() {
  const n = num('ew5N'), I = num('ew5I'), mu = num('ew5Mu');
  const Bsol = PHYS.mu0 * n * I, dE = 2 * mu * Bsol;
  const Bh = num('ew5B'), h = num('ew5H') * 1e-2, nc = num('ew5Nc');
  const VH = (I * Bh) / (nc * PHYS.e * h);
  const flipOk = [n, I, mu].every(isNum), hallOk = [I, Bh].every(isNum) && h > 0 && nc > 0;
  setOut('ew5Out', resGrid([
    ['Solenoid $B$ / Dipole Flip $\\Delta E = 2\\mu B$', flipOk ? `${fmt(Bsol * 1e3, 3)} mT | ${fmt(dE, 4)} J` : 'enter n, I and dipole μ', true],
    ['Hall Voltage $V_H = \\frac{IB}{neh}$', hallOk ? `${fmt(VH, 4)} V (${fmt(VH * 1e6, 3)} µV)` : 'enter I, Hall B, thickness h > 0 and carrier density > 0']
  ]), flipOk || hallOk ? 'ok' : 'err');
}
function calcEmW6() {
  const R = num('ew6R'), r = num('ew6r'), I0 = num('ew6I0'), w = num('ew6W'), N = num('ew6N') || 1;
  if (!(R > 0 && r > 0 && isNum(I0) && isNum(w))) { setOut('ew6Out', 'Enter radii R > 0 and r > 0, peak current I₀ and ω.', 'err'); return; }
  const M = (N * PHYS.mu0 * Math.PI * r * r) / (2 * R);
  const emfMax = M * I0 * w;
  setOut('ew6Out', resGrid([['Mutual Inductance $M$', `${fmt(M, 4)} H`], ['Peak Induced $\\varepsilon_{\\max} = MI_0\\omega$', `${fmt(emfMax, 4)} V (${fmt(emfMax * 1e3, 3)} mV)`, true]]), 'ok');
}

