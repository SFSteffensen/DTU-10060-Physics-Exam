// ---------- MODULE 06: ROTATION & FLYWHEELS ----------
let moiParts = [];
function partInertia(shape, M, r1, r2, d) {
  let icm = 0;
  if (shape === 'disk') icm = 0.5 * M * r1 * r1;
  else if (shape === 'hoop') icm = M * r1 * r1;
  else if (shape === 'annular') icm = 0.5 * M * (r1 * r1 + r2 * r2);
  else if (shape === 'rod_c') icm = (1 / 12) * M * r1 * r1;
  else if (shape === 'rod_e') icm = (1 / 3) * M * r1 * r1;
  else if (shape === 'sphere') icm = 0.4 * M * r1 * r1;
  else if (shape === 'shell') icm = (2 / 3) * M * r1 * r1;
  else if (shape === 'slab') icm = (1 / 12) * M * (r1 * r1 + r2 * r2);
  else if (shape === 'point') icm = 0;
  return icm + M * d * d;
}
function addMoiPart() {
  const shape = $('moiShape').value, M = num('moiM'), r1 = num('moiR1') || 0, r2 = num('moiR2') || 0, d = num('moiD') || 0;
  if (!isNum(M)) return;
  const I = partInertia(shape, M, r1, r2, d);
  moiParts.push({ shape, M, r1, r2, d, I });
  renderMoi();
}
function removeMoiPart(idx) { moiParts.splice(idx, 1); renderMoi(); }
function clearMoi() { moiParts = []; renderMoi(); }
function renderMoi() {
  const tb = document.querySelector('#moiTable tbody');
  tb.innerHTML = moiParts.map((p, i) =>
    `<tr class="mono"><td>${p.shape}</td><td>${fmt(p.M, 4)}</td><td>${fmt(p.r1, 3)}${p.r2 ? ',' + fmt(p.r2, 3) : ''}</td><td>${fmt(p.d, 3)}</td><td><strong>${fmt(p.I, 5)}</strong></td><td><button class="btn btn-sm btn-ghost" onclick="removeMoiPart(${i})">✕</button></td></tr>`
  ).join('');
  const Itot = moiParts.reduce((s, p) => s + p.I, 0);
  const Mtot = moiParts.reduce((s, p) => s + p.M, 0);
  setOut('moiOut', resGrid([
    ['Total Moment of Inertia $I$', `${fmt(Itot, 6)} kg·m²`, true],
    ['Net Mass $\\sum M$', `${fmt(Mtot, 5)} kg`]
  ]), 'ok');
}
function presetMoiHole() {
  // Repetition p.15: disk mass M=1, radius 6R=6, minus hole mass -1/36, radius R=1 at d=5 => 415/24 = 17.29167
  moiParts = [
    { shape: 'disk', M: 1, r1: 6, r2: 0, d: 0, I: partInertia('disk', 1, 6, 0, 0) },
    { shape: 'disk', M: -1 / 36, r1: 1, r2: 0, d: 5, I: partInertia('disk', -1 / 36, 1, 0, 5) }
  ];
  renderMoi();
}

function calcRolling() {
  const c = parseFloat($('rollC').value), ang = num('rollAng'), h = num('rollH'), M = num('rollM'), R = num('rollR'), g = PHYS.g;
  const rad = ang * Math.PI / 180;
  const a = g * Math.sin(rad) / (1 + c);
  const v = Math.sqrt(2 * g * h / (1 + c));
  const omega = v / R;
  const s = h / Math.sin(rad);
  const t = Math.sqrt(2 * s / a);
  const fMin = M * g * Math.sin(rad) * (c / (1 + c));
  const muMin = Math.tan(rad) * (c / (1 + c));
  setOut('rollOut', resGrid([
    ['Acceleration $a_{\\text{cm}}$', `${fmt(a)} m/s²`, true],
    ['Speed at bottom $v$', `${fmt(v)} m/s (ω = ${fmt(omega)} rad/s)`, true],
    ['Time to bottom $t$', `${fmt(t)} s (dist = ${fmt(s)} m)`],
    ['Min Static Friction $\\mu_s$', `${fmt(muMin, 4)} (f_s = ${fmt(fMin)} N)`],
    ['$K_{\\text{trans}}$ / $K_{\\text{rot}}$ split', `${(100 / (1 + c)).toFixed(1)}% / ${(100 * c / (1 + c)).toFixed(1)}%`]
  ]), 'ok');
}

function calcAngCons() {
  let I1 = num('angI1'), w1 = num('angW1'), I2 = num('angI2'), w2 = num('angW2');
  const blanks = [I1, w1, I2, w2].filter(x => !isNum(x)).length;
  if (blanks !== 1) {
    setOut('angConsOut', 'Leave EXACTLY ONE of (I₁, ω₁, I₂, ω₂) blank to solve.', 'err');
    return;
  }
  if ((isNum(I1) && I1 <= 0) || (isNum(I2) && I2 <= 0)) {
    setOut('angConsOut', 'Moments of inertia I₁ and I₂ must be > 0.', 'err');
    return;
  }
  const solvedI1 = !isNum(I1), solvedW1 = !isNum(w1), solvedI2 = !isNum(I2), solvedW2 = !isNum(w2);
  if (solvedW2) w2 = (I1 * w1) / I2;
  else if (solvedI2) {
    if (w2 === 0) { setOut('angConsOut', 'Final ω₂ must be non-zero to solve for I₂.', 'err'); return; }
    I2 = (I1 * w1) / w2;
  } else if (solvedW1) w1 = (I2 * w2) / I1;
  else if (solvedI1) {
    if (w1 === 0) { setOut('angConsOut', 'Initial ω₁ must be non-zero to solve for I₁.', 'err'); return; }
    I1 = (I2 * w2) / w1;
  }
  if (I1 <= 0 || I2 <= 0) { setOut('angConsOut', 'Solved inertia is non-positive — check signs of ω₁ and ω₂.', 'err'); return; }
  const L = I1 * w1;
  const K1 = 0.5 * I1 * w1 * w1, K2 = 0.5 * I2 * w2 * w2;
  const items = [
    ['Conserved $L = I_1\\omega_1 = I_2\\omega_2$', `${fmt(L, 5)} kg·m²/s`],
    ['Initial $(I_1, \\omega_1)$', `${fmt(I1, 5)} kg·m² | ${fmt(w1, 5)} rad/s`, solvedI1 || solvedW1],
    ['Final $(I_2, \\omega_2)$', `${fmt(I2, 5)} kg·m² | ${fmt(w2, 5)} rad/s`, solvedI2 || solvedW2],
    ['$\\Delta K_{\\text{rot}} = K_2 - K_1$', `${fmt(K2 - K1, 5)} J (${K2 > K1 ? 'internal work added!' : 'energy dissipated'})`]
  ];
  if (I2 > I1) {
    const Iadd = I2 - I1;
    items.push(['Added Inertia $I_{\\text{add}} = I_2 - I_1$', `${fmt(Iadd, 5)} kg·m² (ratio I_add/I₁ = ${fmt(Iadd / I1, 4)})`, solvedI2]);
  }
  setOut('angConsOut', resGrid(items), 'ok');
}
function presetTrain25Q12() {
  $('angI1').value = '1'; $('angW1').value = '1'; $('angI2').value = ''; $('angW2').value = '0.6';
  calcAngCons();
}

function calcAngParticles() {
  const lines = $('angParts').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const rows = [];
  for (const l of lines) {
    const p = l.split(/[,\s]+/);
    if (p.length < 8) continue;
    const lbl = p[0], m = +p[1], rx = +p[2], ry = +p[3], rz = +p[4], vx = +p[5], vy = +p[6], vz = +p[7];
    const Lx = m * (ry * vz - rz * vy), Ly = m * (rz * vx - rx * vz), Lz = m * (rx * vy - ry * vx);
    const Lmag = Math.hypot(Lx, Ly, Lz);
    rows.push({ lbl, Lx, Ly, Lz, Lmag });
  }
  const sorted = [...rows].sort((a, b) => a.Lmag - b.Lmag);
  const rankStr = sorted.map(r => `${r.lbl} (${fmt(r.Lmag, 4)})`).join('  <  ');
  let html = `<div class="callout ok" style="margin-top:0"><strong>Ranking:</strong> <span class="mono">${rankStr}</span></div>`;
  html += `<table class="data-tbl"><thead><tr><th>Particle</th><th>L = (Lx, Ly, Lz)</th><th>Magnitude |L|</th></tr></thead><tbody>`;
  rows.forEach(r => { html += `<tr class="mono"><td><strong>${r.lbl}</strong></td><td>(${fmt(r.Lx, 3)}, ${fmt(r.Ly, 3)}, ${fmt(r.Lz, 3)})</td><td><strong>${fmt(r.Lmag, 4)}</strong></td></tr>`; });
  html += '</tbody></table>';
  setOut('angPartsOut', html, 'ok');
}
function presetQ10() {
  $('angParts').value = 'A, 1, -1, 1, 0, 0, 1, 0\nB, 1, 1, 1, 0, 2, 0, 0\nC, 1, -1, -1, 0, -1.41421356, -1.41421356, 0\nD, 1, 1, -1, 0, 1.41421356, 1.41421356, 0';
  calcAngParticles();
}

function applyFwPreset() {
  const m = $('fwMat').value;
  if (m === 'steel') { $('fwRho').value = 7850; $('fwSig').value = 1000; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'carbon') { $('fwRho').value = 1600; $('fwSig').value = 3500; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'titanium') { $('fwRho').value = 4500; $('fwSig').value = 900; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'jet') { $('fwRho').value = 7850; $('fwSig').value = 500; $('fwR').value = 4.5; $('fwM').value = 775000; }
  calcFlywheel();
}
function calcFlywheel() {
  const rho = num('fwRho'), sigMPa = num('fwSig'), R = num('fwR'), m = num('fwM'), shape = $('fwShape').value;
  const sig = sigMPa * 1e6;
  const vRimMax = Math.sqrt(sig / rho);
  const wMax = vRimMax / R;
  const rpmMax = wMax * 60 / (2 * Math.PI);
  const K = shape === 'rim' ? 0.5 : 0.25;
  const eSpec = K * sig / rho; // J/kg
  const Etot = eSpec * m;
  setOut('fwOut', resGrid([
    ['Max Rim Speed $\\sqrt{\\sigma/\\rho}$', `${fmt(vRimMax)} m/s`],
    ['Max $\\omega_{\\max}$ / RPM', `${fmt(wMax)} rad/s (${fmt(rpmMax, 4)} rpm)`, true],
    ['Energy Density $E/m$', `${fmt(eSpec / 1e3)} kJ/kg (${fmt(eSpec / 3600)} Wh/kg)`, true],
    ['Total Stored Energy', `${fmt(Etot / 1e6)} MJ (${fmt(Etot / 3.6e6)} kWh)`]
  ]), 'ok');
}


// ---------- Hanging mass driving a massive pulley OR a rolling body on an incline ----------
// (Summer 2024 Q12, Training 2025 Q11). Shape factor c = I/(M r²).
//  pulley : a = m g / (m + cM)
//  incline: rope from hanging m over a light pulley to the axle of a body rolling on the incline:
//           a = g (m − M sinθ) / (m + M(1 + c))   (+ = hanging mass moves down)
function calcHangRot() {
  const mode = $('hrMode').value, m = num('hrm'), M = num('hrM'), r = num('hrR'), c = parseFloat($('hrC').value);
  const th = num('hrTh') || 0, d = num('hrD'), g = PHYS.g;
  if ($('hrThField')) $('hrThField').style.display = mode === 'incline' ? '' : 'none';
  if (![m, M, r, d].every(isNum) || m <= 0 || M < 0 || r <= 0 || d < 0) { setOut('hrOut', 'Enter m > 0, M ≥ 0, r > 0 and distance d ≥ 0.', 'err'); return; }
  const s = Math.sin(th * Math.PI / 180);
  const a = mode === 'pulley' ? m * g / (m + c * M) : g * (m - M * s) / (m + M * (1 + c));
  const v = Math.sqrt(2 * Math.abs(a) * d), w = v / r, T = m * (g - a);
  const rows = [
    ['Acceleration $a$', `${fmt(a)} m/s²${a < 0 ? ' (hanging mass moves UP — body rolls down)' : ''}`, true],
    [`Speed after $d = ${fmt(d)}\\text{ m}$ (from rest)`, `${fmt(v)} m/s`, true],
    [mode === 'pulley' ? 'Pulley $\\omega$ after $d$' : 'Rolling body $\\omega$ after $d$', `${fmt(w)} rad/s`],
    ['Rope tension $T = m(g - a)$', `${fmt(T)} N`],
    ['Formula', mode === 'pulley' ? '$a = \\frac{mg}{m + cM}$' : '$a = \\frac{g(m - M\\sin\\theta)}{m + M(1 + c)}$ — independent of $r$'],
    ['$\\omega$ vs distance $y$', '$\\omega = \\sqrt{2ay}/r \\propto \\sqrt{y}$ — concave-down, steep at $y = 0$ (Summer 2024 Q12 ⇒ C)']
  ];
  setOut('hrOut', resGrid(rows), 'ok');
  const pts = [];
  const ymax = Math.max(d, 1e-6);
  for (let i = 0; i <= 60; i++) { const y = ymax * i / 60; pts.push([y, Math.sqrt(2 * Math.abs(a) * y) / r]); }
  drawPlot('hrCanvas', [{ name: 'ω(y) [rad/s]', pts }], { xlabel: 'Distance fallen y (m)', ylabel: 'ω (rad/s)' });
}
function presetSum24Q12() {
  $('hrMode').value = 'pulley'; $('hrm').value = '1'; $('hrM').value = '2'; $('hrR').value = '0.10';
  $('hrC').value = '0.5'; $('hrD').value = '1';
  calcHangRot();
}
function presetTrain25Q11() {
  $('hrMode').value = 'incline'; $('hrm').value = '1.00'; $('hrM').value = '1.00'; $('hrR').value = '0.08';
  $('hrC').value = '0.5'; $('hrTh').value = '30'; $('hrD').value = '0.10';
  calcHangRot();
}

// ---------- Whirling mass on a rod/string: tension, stress σ = F/A, minimum diameter (Summer 2024 Q14) ----------
function calcWhirlStress() {
  const m = num('wsM'), R = num('wsR'), spd = num('wsV'), unit = $('wsVU').value, sigMPa = num('wsSig'), dmm = num('wsD');
  if (![m, R, spd, sigMPa].every(isNum) || m <= 0 || R <= 0 || spd < 0 || sigMPa <= 0) { setOut('wsOut', 'Enter m > 0, R > 0, speed ≥ 0 and σ_max > 0.', 'err'); return; }
  const v = unit === 'rpm' ? spd * 2 * Math.PI / 60 * R : spd;
  const F = m * v * v / R, sig = sigMPa * 1e6, Amin = F / sig, dmin = Math.sqrt(4 * Amin / Math.PI);
  const rows = [
    ['Tension $F = m v^2/R$', `${fmt(F)} N`],
    ['Speed $v$', `${fmt(v)} m/s`],
    ['Minimum area $A = F/\\sigma_{\\max}$', `${fmt(Amin * 1e6)} mm²`],
    ['Minimum diameter $d = \\sqrt{4A/\\pi}$', `${fmt(dmin * 1e3, 4)} mm (${fmt(dmin * 100, 3)} cm)`, true]
  ];
  if (isNum(dmm) && dmm > 0) {
    const sAct = F / (Math.PI * (dmm / 1e3) ** 2 / 4);
    rows.push([`Stress with $d = ${fmt(dmm)}\\text{ mm}$`, `${fmt(sAct / 1e6)} MPa — ${sAct > sig ? 'BREAKS' : `holds (safety factor ${fmt(sig / sAct, 3)})`}`]);
  }
  rows.push(['Assumption', 'Horizontal circle, gravity & rod mass neglected']);
  setOut('wsOut', resGrid(rows), 'ok');
}
function presetSum24Q14() {
  $('wsM').value = '50'; $('wsR').value = '1.0'; $('wsV').value = '100'; $('wsVU').value = 'ms';
  $('wsSig').value = '1600'; $('wsD').value = '';
  calcWhirlStress();
}

function calcRotSuvat() {
  let th = isNum(num('rsTh')) ? num('rsTh') * parseFloat($('rsThu').value) : NaN;
  let w0 = isNum(num('rsW0')) ? num('rsW0') * parseFloat($('rsW0u').value) : NaN;
  let w = isNum(num('rsW')) ? num('rsW') * parseFloat($('rsWu').value) : NaN;
  let a = num('rsA'), t = num('rsT');
  const I = num('rsI'), tauIn = num('rsTau'), R = num('rsR');
  if (!isNum(a) && isNum(I) && I > 0 && isNum(tauIn)) a = tauIn / I;

  const known0 = [th, w0, w, a, t].filter(isNum).length;
  if (known0 < 3) {
    setOut('rsOut', 'Enter at least 3 of (Δθ, ω₀, ω, α, t) — or 2 plus (I, τ).', 'err');
    return;
  }
  for (let iter = 0; iter < 5; iter++) {
    if (!isNum(w) && isNum(w0) && isNum(a) && isNum(t)) w = w0 + a * t;
    if (!isNum(w0) && isNum(w) && isNum(a) && isNum(t)) w0 = w - a * t;
    if (!isNum(a) && isNum(w) && isNum(w0) && isNum(t) && t !== 0) a = (w - w0) / t;
    if (!isNum(t) && isNum(w) && isNum(w0) && isNum(a) && a !== 0) t = (w - w0) / a;
    if (!isNum(th) && isNum(w0) && isNum(w) && isNum(t)) th = 0.5 * (w0 + w) * t;
    if (!isNum(th) && isNum(w0) && isNum(a) && isNum(t)) th = w0 * t + 0.5 * a * t * t;
    if (!isNum(a) && isNum(th) && isNum(w0) && isNum(t) && t !== 0) a = 2 * (th - w0 * t) / (t * t);
    if (!isNum(w0) && isNum(th) && isNum(a) && isNum(t) && t !== 0) w0 = (th - 0.5 * a * t * t) / t;
    if (!isNum(w) && isNum(th) && isNum(w0) && isNum(t) && t !== 0) w = 2 * th / t - w0;
    if (!isNum(t) && isNum(th) && isNum(w0) && isNum(w) && (w0 + w) !== 0) t = 2 * th / (w0 + w);
    if (!isNum(a) && isNum(w) && isNum(w0) && isNum(th) && th !== 0) a = (w * w - w0 * w0) / (2 * th);
    if (!isNum(th) && isNum(w) && isNum(w0) && isNum(a) && a !== 0) th = (w * w - w0 * w0) / (2 * a);
    if (!isNum(w) && isNum(w0) && isNum(a) && isNum(th)) {
      const sq = w0 * w0 + 2 * a * th;
      if (sq < 0) { setOut('rsOut', 'No real ω (ω₀² + 2αΔθ < 0).', 'err'); return; }
      w = Math.sqrt(sq);
    }
    if (!isNum(w0) && isNum(w) && isNum(a) && isNum(th)) {
      const sq = w * w - 2 * a * th;
      if (sq < 0) { setOut('rsOut', 'No real ω₀ (ω² − 2αΔθ < 0).', 'err'); return; }
      w0 = Math.sqrt(sq);
    }
    if (!isNum(t) && isNum(w0) && isNum(a) && isNum(th) && a !== 0) {
      const disc = w0 * w0 + 2 * a * th;
      if (disc < 0) { setOut('rsOut', 'No real time t (ω₀² + 2αΔθ < 0).', 'err'); return; }
      const ts = [(-w0 + Math.sqrt(disc)) / a, (-w0 - Math.sqrt(disc)) / a].filter(v => v >= 0);
      if (ts.length) t = Math.min(...ts);
    }
  }
  const items = [
    ['Angle $\\Delta\\theta$', `${fmt(th, 5)} rad (${fmt(th / (2 * Math.PI), 4)} rev = ${fmt(th * 180 / Math.PI, 4)}°)`, !isNum(num('rsTh'))],
    ['Initial $\\omega_0$ / Final $\\omega$', `${fmt(w0, 4)} → ${fmt(w, 4)} rad/s (${fmt(w * 60 / (2 * Math.PI), 4)} rpm)`, !isNum(num('rsW0')) || !isNum(num('rsW'))],
    ['Angular Accel $\\alpha$ / Time $t$', `α = ${fmt(a, 5)} rad/s² | t = ${fmt(t, 5)} s`, !isNum(num('rsA')) || !isNum(num('rsT'))]
  ];
  if (isNum(I) && I > 0) {
    const tau = I * a;
    const W = tau * th;
    const K0 = 0.5 * I * w0 * w0, Kf = 0.5 * I * w * w;
    items.push(['Net Torque $\\tau = I\\alpha$', `${fmt(tau, 5)} N·m`, true]);
    items.push(['Rotational Work $W = \\tau\\Delta\\theta = \\Delta K_{\\text{rot}}$', `${fmt(W, 5)} J (K: ${fmt(K0, 4)} → ${fmt(Kf, 4)} J)`, true]);
    items.push(['Power $P_{\\text{avg}}$ / $P_{\\text{final}} = \\tau\\omega$', `${t > 0 ? fmt(W / t, 4) + ' W' : '—'} | P_f = ${fmt(tau * w, 4)} W`]);
  }
  if (isNum(R) && R > 0) {
    items.push(['Linear Rim $(s, v_f, a_t)$', `s=${fmt(R * th, 4)} m | v=${fmt(R * w, 4)} m/s | a_t=${fmt(R * a, 4)} m/s²`]);
  }
  setOut('rsOut', resGrid(items), 'ok');
}

function calcCom3D() {
  const lines = $('comList').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  let M = 0, sx = 0, sy = 0, sz = 0;
  const pts = [];
  for (const l of lines) {
    const p = l.split(/[\s,;]+/).filter(Boolean).map(Number);
    if (p.length >= 3 && p.every(isNum) && p[0] > 0) {
      const m = p[0], x = p[1], y = p[2], z = p.length >= 4 ? p[3] : 0;
      M += m; sx += m * x; sy += m * y; sz += m * z;
      pts.push({ m, x, y, z });
    }
  }
  if (!pts.length) { setOut('comOut', 'Enter at least 1 mass: m, x, y[, z] with m > 0.', 'err'); return; }
  const cx = sx / M, cy = sy / M, cz = sz / M;
  let Iz0 = 0, IzCm = 0;
  for (const pt of pts) {
    Iz0 += pt.m * (pt.x * pt.x + pt.y * pt.y);
    IzCm += pt.m * ((pt.x - cx) ** 2 + (pt.y - cy) ** 2);
  }
  setOut('comOut', resGrid([
    ['Total Mass $M$', `${fmt(M, 5)} kg`],
    ['Center of Mass $(x_{\\text{CM}}, y_{\\text{CM}}, z_{\\text{CM}})$', `(${fmt(cx, 5)}, ${fmt(cy, 5)}, ${fmt(cz, 5)}) m`, true],
    ['$I_z$ (about origin / about CM)', `${fmt(Iz0, 5)} / ${fmt(IzCm, 5)} kg·m²`]
  ]), 'ok');
}

function calcRotColl() {
  const m = num('rcM'), v = num('rcV'), R = num('rcR'), I = num('rcI'), w0 = num('rcW0') || 0;
  if (![m, v, R, I].every(isNum) || m < 0 || I <= 0) { setOut('rcOut', 'Enter non-negative m and positive I_body.', 'err'); return; }
  const Li = m * v * R + I * w0;
  const If = I + m * R * R;
  const wf = Li / If;
  const Ki = 0.5 * m * v * v + 0.5 * I * w0 * w0;
  const Kf = 0.5 * If * wf * wf;
  const lossPct = Ki > 0 ? ((Ki - Kf) / Ki) * 100 : 0;
  setOut('rcOut', resGrid([
    ['Conserved $L = mvR_\\perp + I\\omega_0$', `${fmt(Li, 5)} kg·m²/s`],
    ['Final Inertia $I_f = I + mR_\\perp^2$', `${fmt(If, 5)} kg·m²`],
    ['Final Angular Speed $\\omega_f$', `${fmt(wf, 5)} rad/s`, true],
    ['Kinetic Energy $K_i \\to K_f$', `${fmt(Ki, 4)} → ${fmt(Kf, 4)} J (${fmt(lossPct, 3)}% lost)`, true]
  ]), 'ok');
}
