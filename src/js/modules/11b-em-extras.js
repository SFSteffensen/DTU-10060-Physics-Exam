// ---------- EM WEEK 1–6 EXTRA NUMERIC SOLVERS ----------
function calcEmW1() {
  const q1 = num('ew1Q1'), r1 = num('ew1R1'), r2 = num('ew1R2'), rmin = num('ew1Rmin'), mu = num('ew1MassU');
  const q2 = -q1 * (r2 / r1) ** 2;
  const v = isNum(rmin) && rmin > 0 ? Math.sqrt((PHYS.kC * PHYS.e * PHYS.e) / (mu * PHYS.u * rmin)) : NaN;
  setOut('ew1Out', resGrid([
    ['Balanced $q_2$ (zero $F$ on test $q$)', `${fmt(q2, 4)} nC (opposite sign if between, check layout)`, true],
    ['Head-on Speed $v$ (2 equal $+e$ ions)', isNum(v) ? `${fmt(v, 4)} m/s` : '—']
  ]), 'ok');
}
function calcHvdc() {
  const P = num('hvP') * 1e6, V = num('hvV') * 1e3, R = num('hvR');
  const I = P / V, Ploss = I * I * R, pct = (Ploss / P) * 100;
  setOut('hvOut', resGrid([['Current $I = P/V$', `${fmt(I, 4)} A`], ['Loss $P_{\\text{loss}} = I^2 R$', `${fmt(Ploss / 1e6, 4)} MW (${fmt(pct, 3)}%)`, true]]), 'ok');
}
function applyMetalPreset() {
  const m = { cu: [1, 8800, 0.0635], ag: [1, 10500, 0.108], al: [3, 2700, 0.0270] }[$('mnPreset').value];
  $('mnZ').value = m[0]; $('mnRho').value = m[1]; $('mnM').value = m[2]; calcMetalN();
}
function calcMetalN() {
  const Z = num('mnZ'), rho = num('mnRho'), M = num('mnM');
  const n = (Z * rho * PHYS.NA) / M;
  setOut('mnOut', resGrid([['Electron Density $n$', `${fmt(n, 4)} m⁻³`, true]]), 'ok');
}
function calcEmW3() {
  const part = $('ew3Part').value, mode = $('ew3Mode').value;
  const Kraw = num('ew3K'), L = num('ew3L'), r = num('ew3R');
  const m = part === 'proton' ? PHYS.mp : PHYS.me;
  const K = mode === 'ev' ? Kraw * PHYS.e : PHYS.e * Kraw * L;
  const v = Math.sqrt(2 * K / m), B = m * v / (PHYS.e * r);
  setOut('ew3Out', resGrid([['Speed $v$', `${fmt(v, 4)} m/s`], ['Required $B = \\frac{mv}{qr}$', `${fmt(B, 4)} T`, true]]), 'ok');
}
function calcEmW5() {
  const n = num('ew5N'), I = num('ew5I'), mu = num('ew5Mu');
  const Bsol = PHYS.mu0 * n * I, dE = 2 * mu * Bsol;
  const Bh = num('ew5B'), h = num('ew5H') * 1e-2, nc = num('ew5Nc');
  const VH = (I * Bh) / (nc * PHYS.e * h);
  setOut('ew5Out', resGrid([
    ['Solenoid $B$ / Dipole Flip $\\Delta E = 2\\mu B$', `${fmt(Bsol * 1e3, 3)} mT | ${fmt(dE, 4)} J`, true],
    ['Hall Voltage $V_H = \\frac{IB}{neh}$', `${fmt(VH, 4)} V (${fmt(VH * 1e6, 3)} µV)`]
  ]), 'ok');
}
function calcEmW6() {
  const R = num('ew6R'), r = num('ew6r'), I0 = num('ew6I0'), w = num('ew6W'), N = num('ew6N') || 1;
  const M = (N * PHYS.mu0 * Math.PI * r * r) / (2 * R);
  const emfMax = M * I0 * w;
  setOut('ew6Out', resGrid([['Mutual Inductance $M$', `${fmt(M, 4)} H`], ['Peak Induced $\\varepsilon_{\\max} = MI_0\\omega$', `${fmt(emfMax, 4)} V (${fmt(emfMax * 1e3, 3)} mV)`, true]]), 'ok');
}

