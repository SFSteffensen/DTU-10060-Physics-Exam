// ---------- MODULE 06: ROTATION & FLYWHEELS ----------
let moiParts = [];
function partInertia(shape, M, r1, r2, d) {
  let icm = 0;
  if (shape === 'disk') icm = 0.5 * M * r1 * r1;
  else if (shape === 'cyl_d') icm = 0.25 * M * r1 * r1 + (1 / 12) * M * r2 * r2;
  else if (shape === 'hoop') icm = M * r1 * r1;
  else if (shape === 'hoop_d') icm = 0.5 * M * r1 * r1;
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
  // The parallel-axis theorem starts from I about the CM; ML²/3 is already about the end
  if (shape === 'rod_e' && d !== 0) {
    setOut('moiOut', 'Part not added: Rod - End (ML²/3) is already about the end, so $Md^2$ cannot be added to it. Set $d = 0$, or choose Thin Rod - Center with $d$ = distance from the rod centre to the axis.', 'err'); return;
  }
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
  if (![c, ang, h, M, R].every(isNum) || M <= 0 || R <= 0 || h < 0 || ang <= 0 || ang >= 90) {
    setOut('rollOut', 'Enter M > 0, R > 0, h ≥ 0, and incline angle θ ∈ (0°, 90°).', 'err'); return;
  }
  const rad = ang * Math.PI / 180;
  const a = g * Math.sin(rad) / (1 + c);
  const v = Math.sqrt(2 * g * h / (1 + c));
  const omega = v / R;
  const s = h / Math.sin(rad);
  const t = Math.sqrt(2 * s / a);
  const fMin = M * g * Math.sin(rad) * (c / (1 + c));
  const muMin = Math.tan(rad) * (c / (1 + c));
  const Ktot = M * g * h, Ktrans = 0.5 * M * v * v, Krot = 0.5 * c * M * v * v;
  const vIn = num('rollV'), Kt = 0.5 * M * vIn * vIn;
  const atSpeed = isNum(vIn) ? [
    [`At $v =$ ${fmt(vIn)} m/s: $K_{\\text{trans}}$ / $K_{\\text{rot}}$`, `${fmt(Kt)} J / ${fmt(c * Kt)} J`, true],
    ['Total $K$ at that speed', `${fmt((1 + c) * Kt)} J`, true],
    ['Height it can climb $h = \\frac{(1+c)v^2}{2g}$ (rolling without slipping)', `${fmt((1 + c) * vIn * vIn / (2 * g))} m`, true]
  ] : [];
  setOut('rollOut', resGrid([
    ['Acceleration $a_{\\text{cm}}$', `${fmt(a)} m/s²`, true],
    ['Speed at bottom $v$', `${fmt(v)} m/s (ω = ${fmt(omega)} rad/s)`, true],
    ['Time to bottom $t$', `${fmt(t)} s (dist = ${fmt(s)} m)`],
    ['Min Static Friction $\\mu_s$', `${fmt(muMin, 4)} (f_s = ${fmt(fMin)} N)`],
    ['$K_{\\text{trans}}$ / $K_{\\text{rot}}$ split', `${(100 / (1 + c)).toFixed(1)}% / ${(100 * c / (1 + c)).toFixed(1)}%`],
    ['Total $K = Mgh$ at bottom', `${fmt(Ktot)} J`, true],
    ['Translational $K_{\\text{trans}} = \\frac{1}{2}Mv^2$', `${fmt(Ktrans)} J`, true],
    ['Rotational $K_{\\text{rot}} = \\frac{1}{2}I\\omega^2$', `${fmt(Krot)} J (I = ${fmt(c * M * R * R)} kg·m²)`, true]
  ].concat(atSpeed)), 'ok');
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
    if (![m, rx, ry, rz, vx, vy, vz].every(isNum) || m < 0) continue;
    const Lx = m * (ry * vz - rz * vy), Ly = m * (rz * vx - rx * vz), Lz = m * (rx * vy - ry * vx);
    const Lmag = Math.hypot(Lx, Ly, Lz);
    rows.push({ lbl, Lx, Ly, Lz, Lmag });
  }
  if (!rows.length) {
    setOut('angPartsOut', 'Enter at least 1 valid line: Label, m, rx, ry, rz, vx, vy, vz (with m ≥ 0).', 'err'); return;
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
  if ($('fwRpmOp')) $('fwRpmOp').value = '';
  if (m === 'steel') { $('fwRho').value = 7850; $('fwSig').value = 1000; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'carbon1600') { $('fwRho').value = 1600; $('fwSig').value = 1600; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'carbon') { $('fwRho').value = 1600; $('fwSig').value = 3500; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'titanium') { $('fwRho').value = 4500; $('fwSig').value = 900; $('fwR').value = 0.5; $('fwM').value = 50; }
  else if (m === 'jet') { $('fwRho').value = 7850; $('fwSig').value = 500; $('fwR').value = 4.5; $('fwM').value = 775000; if ($('fwRpmOp')) $('fwRpmOp').value = 225; }
  calcFlywheel();
}
function calcFlywheel() {
  const rho = num('fwRho'), sigMPa = num('fwSig'), R = num('fwR'), m = num('fwM'), shape = $('fwShape').value;
  const rpmOp = $('fwRpmOp') ? num('fwRpmOp') : NaN;
  if (![rho, sigMPa, R, m].every(isNum) || rho <= 0 || sigMPa <= 0 || R <= 0 || m <= 0) {
    setOut('fwOut', 'Enter positive density ρ, max stress σ_max, radius R, and mass m.', 'err'); return;
  }
  if (isNum(rpmOp) && rpmOp < 0) {
    setOut('fwOut', 'Operating RPM must be ≥ 0 (or leave blank).', 'err'); return;
  }
  const sig = sigMPa * 1e6;
  const vRimMax = Math.sqrt(sig / rho);
  const wMax = vRimMax / R;
  const rpmMax = wMax * 60 / (2 * Math.PI);
  const K = shape === 'rim' ? 0.5 : 0.25;
  const eSpec = K * sig / rho; // J/kg
  const eVol = K * sig; // J/m³ (thin rim: σ/2; solid disk approx: σ/4)
  const Etot = eSpec * m;
  const items = [
    [shape === 'rim' ? 'Max Rim Speed $\\sqrt{\\sigma/\\rho}$' : 'Rim Speed Limit $\\sqrt{\\sigma/\\rho}$ (thin-hoop stress, conservative for a disk)', `${fmt(vRimMax)} m/s`],
    ['Burst Limit $\\omega_{\\max}$ / RPM', `${fmt(wMax)} rad/s (${fmt(rpmMax, 4)} rpm)`, true],
    ['Specific Energy $E/m = K\\sigma/\\rho$', `${fmt(eSpec / 1e3)} kJ/kg (${fmt(eSpec / 3600)} Wh/kg)`, true],
    ['Volumetric Energy $E/V = K\\sigma$', `${fmt(eVol / 1e6)} MJ/m³${shape === 'rim' ? ' (= σ/2)' : ` (thin-rim σ/2 = ${fmt(sig / 2e6)} MJ/m³)`}`, true],
    ['Burst-Limit Stored Energy', `${fmt(Etot / 1e6)} MJ (${fmt(Etot / 3.6e6)} kWh)`]
  ];
  if (isNum(rpmOp)) {
    const wOp = rpmOp * 2 * Math.PI / 60;
    const I = (shape === 'rim' ? 1 : 0.5) * m * R * R;
    const Eop = 0.5 * I * wOp * wOp;
    const sigOp = rho * R * R * wOp * wOp;
    items.push([
      `Operating Energy @ ${fmt(rpmOp, 4)} rpm`,
      `${Eop >= 1e9 ? fmt(Eop / 1e9, 4) + ' GJ' : fmt(Eop / 1e6, 4) + ' MJ'} (${shape === 'rim' ? 'σ_rim' : 'thin-hoop σ = ρω²R² (conservative)'} = ${fmt(sigOp / 1e6, 4)} MPa, SF = ${sigOp > 0 ? fmt(sig / sigOp, 3) : '∞'}${shape === 'rim' || !(sigOp > 0) ? '' : `; solid-disk centre stress (3+ν)/8·ρω²R² = ${fmt(3.3 / 8 * sigOp / 1e6, 4)} MPa at ν = 0.3, SF = ${fmt(8 * sig / (3.3 * sigOp), 3)}`})`,
      true
    ]);
  }
  const mat = $('fwMat')?.value;
  if (mat === 'carbon' || mat === 'carbon1600') {
    items.push(['Note (Carbon Fiber)', 'L13 slides cite ~1600 MPa; high-grade filament reaches ~3500 MPa.']);
  }
  if (shape === 'disk') {
    items.push(['Note (Solid Disk)', 'Uses L13 approximation K = 0.25 (conservative). A solid disk with no hole has its largest stress at the centre, (3+ν)/8·ρω²R², which gives K ≈ 0.61 (ν = 0.3); K ≈ 0.30 applies to a disk with a small central hole.']);
  }
  if (mat === 'jet') {
    items.push(['Note (JET Flywheel)', 'Real JET (775 t, 225 rpm) stores ~3.75 GJ (rim-weighted I ≈ 0.86·mR²); preset uses R = 4.5 m with selected shape.']);
  }
  setOut('fwOut', resGrid(items), 'ok');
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
    ['$\\omega$ vs distance $y$', '$\\omega = \\sqrt{2ay}/r \\propto \\sqrt{y}$ — concave-down, steep at $y = 0$']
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

const ROT_NAME = { th: 'Δθ', w0: 'ω₀', w: 'ω', a: 'α', t: 't' };
const ROT_UNIT = { th: 'rad', w0: 'rad/s', w: 'rad/s', a: 'rad/s²', t: 's' };

// Constant-α motion from exactly three of (Δθ, ω₀, ω, α, t).
// Returns every real solution (both roots of a quadratic), [] if there is none, null if the three leave it undetermined.
function rotSolve3(k) {
  const { th, w0, w, a, t } = k, has = x => x !== undefined;
  const roots = sqArg => {
    const scale = Math.abs(sqArg[0]) + Math.abs(sqArg[1]), sq = sqArg[0] + sqArg[1];
    if (sq < -1e-9 * scale) return [];
    const r = Math.sqrt(Math.max(0, sq));
    return r > 1e-6 * Math.sqrt(scale) ? [r, -r] : [0];
  };
  if (!has(a) && !has(t)) {
    if (th === 0 && (w0 + w === 0 || w === w0)) return null;
    if (th === 0 || w0 + w === 0) return [];
    const tt = 2 * th / (w0 + w);
    return [{ th, w0, w, a: (w - w0) / tt, t: tt }];
  }
  if (!has(w) && !has(t)) {
    if (a === 0) {
      if (w0 === 0) return th === 0 ? null : [];
      return [{ th, w0, w: w0, a, t: th / w0 }];
    }
    return roots([w0 * w0, 2 * a * th]).map(r => ({ th, w0, w: r, a, t: (r - w0) / a }));
  }
  if (!has(w0) && !has(t)) {
    if (a === 0) {
      if (w === 0) return th === 0 ? null : [];
      return [{ th, w0: w, w, a, t: th / w }];
    }
    return roots([w * w, -2 * a * th]).map(r => ({ th, w0: r, w, a, t: (w - r) / a }));
  }
  if (!has(th) && !has(t)) {
    if (a === 0) return w === w0 ? null : [];
    const tt = (w - w0) / a;
    return [{ th: 0.5 * (w0 + w) * tt, w0, w, a, t: tt }];
  }
  // t is known from here on
  if (!has(th)) {
    if (!has(a)) {
      if (t === 0) return w === w0 ? null : [];
      return [{ th: 0.5 * (w0 + w) * t, w0, w, a: (w - w0) / t, t }];
    }
    const s0 = has(w0) ? w0 : w - a * t;
    return [{ th: s0 * t + 0.5 * a * t * t, w0: s0, w: has(w) ? w : s0 + a * t, a, t }];
  }
  if (t === 0) return th === 0 ? null : [];
  if (!has(a)) {
    const s0 = has(w0) ? w0 : 2 * th / t - w, s1 = has(w) ? w : 2 * th / t - w0;
    return [{ th, w0: s0, w: s1, a: (s1 - s0) / t, t }];
  }
  const s0 = th / t - 0.5 * a * t;
  return [{ th, w0: s0, w: s0 + a * t, a, t }];
}

function calcRotSuvat() {
  const err = msg => setOut('rsOut', msg, 'err');
  const scaled = (id, unitId) => isNum(num(id)) ? num(id) * parseFloat($(unitId).value) : NaN;
  const given = { w0: scaled('rsW0', 'rsW0u'), w: scaled('rsW', 'rsWu'), t: num('rsT'), th: scaled('rsTh', 'rsThu'), a: num('rsA') };
  const I = num('rsI'), tauIn = num('rsTau'), R = num('rsR');
  if (isNum(I) && I <= 0) return err('Inertia I must be > 0 (or leave it blank).');
  if (isNum(R) && R <= 0) return err('Radius R must be > 0 (or leave it blank).');
  if (isNum(given.t) && given.t < 0) return err('Time t cannot be negative.');
  let aName = 'α';
  if (isNum(tauIn)) {
    if (!isNum(I)) return err('τ needs the inertia I (α = τ/I). Enter I or clear τ.');
    const aTau = tauIn / I;
    if (!isNum(given.a)) { given.a = aTau; aName = 'α = τ/I'; }
    else if (Math.abs(given.a - aTau) > 0.01 * Math.max(Math.abs(given.a), Math.abs(aTau))) {
      return err(`Conflicting values: α = ${fmt(given.a)} rad/s² but τ/I = ${fmt(aTau)} rad/s². Clear α, τ or I.`);
    }
  }
  const keys = Object.keys(given).filter(key => isNum(given[key]));
  if (keys.length < 3) return err('Enter at least 3 of (Δθ, ω₀, ω, α, t) — or 2 plus (I, τ).');
  const name = key => key === 'a' ? aName : ROT_NAME[key];

  // Solve from the first three given values that fix the motion, then hold every other typed value against it
  let base, cands = [], sawNegT = false, sawNoReal = false;
  for (let i = 0; i < keys.length && !base; i++) for (let j = i + 1; j < keys.length && !base; j++) for (let k = j + 1; k < keys.length && !base; k++) {
    const trio = [keys[i], keys[j], keys[k]];
    const sols = rotSolve3(Object.fromEntries(trio.map(key => [key, given[key]])));
    if (!sols) continue;
    if (!sols.length) { sawNoReal = true; continue; }
    const ok = sols.filter(s => s.t >= -1e-9);
    if (!ok.length) { sawNegT = true; continue; }
    base = trio; cands = sols;
  }
  if (!base) {
    const what = keys.map(name).join(', ');
    if (sawNegT) return err(`Only a negative time satisfies ${what}: this motion never happens after the start. Check the signs of ω₀, ω, α and Δθ.`);
    if (sawNoReal) return err(`No constant-α motion satisfies ${what} (no real solution). Check the signs, or clear one of them.`);
    return err(`${what} do not determine the motion. Enter a different third quantity.`);
  }
  const extras = keys.filter(key => !base.includes(key));
  const mismatch = s => extras.find(key => {
    const speed = Math.max(Math.abs(s.w0), Math.abs(s.w), Math.abs(s.a * s.t));
    const nat = { w0: speed, w: speed, a: s.t ? speed / s.t : Math.abs(s.a), t: Math.abs(s.t), th: Math.max(Math.abs(s.w0 * s.t), Math.abs(0.5 * s.a * s.t * s.t)) }[key];
    return Math.abs(given[key] - s[key]) > 0.01 * (given[key] !== 0 ? Math.abs(given[key]) : nat) + 1e-9 * nat;
  });
  const physical = cands.filter(s => s.t >= -1e-9).sort((p, q) => (p.t <= 1e-9) - (q.t <= 1e-9) || p.t - q.t);
  const fits = physical.filter(s => !mismatch(s));
  if (!fits.length) {
    const key = mismatch(physical[0]);
    return err(`Conflicting values: ${name(key)} = ${fmt(given[key])} ${ROT_UNIT[key]}, but ${base.map(name).join(', ')} give ${ROT_NAME[key]} = ${fmt(physical[0][key])} ${ROT_UNIT[key]}. Clear ${key === 'a' && aName !== 'α' ? 'τ' : ROT_NAME[key]} or one of ${base.map(key => key === 'a' && aName !== 'α' ? 'τ' : ROT_NAME[key]).join(', ')}.`);
  }
  const { th, w0, w, a, t } = { ...fits[0], ...Object.fromEntries(keys.map(key => [key, given[key]])) };

  const items = [
    ['Angle $\\Delta\\theta$', `${fmt(th, 5)} rad (${fmt(th / (2 * Math.PI), 4)} rev = ${fmt(th * 180 / Math.PI, 4)}°)`, !isNum(num('rsTh'))],
    ['Initial $\\omega_0$ / Final $\\omega$', `${fmt(w0, 4)} → ${fmt(w, 4)} rad/s (${fmt(w * 60 / (2 * Math.PI), 4)} rpm)`, !isNum(num('rsW0')) || !isNum(num('rsW'))],
    ['Angular Accel $\\alpha$ / Time $t$', `α = ${fmt(a, 5)} rad/s² | t = ${fmt(t, 5)} s`, !isNum(num('rsA')) || !isNum(num('rsT'))]
  ];
  const others = cands.filter(s => s !== fits[0] && !mismatch(s));
  others.forEach(s => items.push(['Other root of the quadratic', `ω₀ = ${fmt(s.w0, 4)}, ω = ${fmt(s.w, 4)} rad/s, t = ${fmt(s.t, 4)} s${s.t < 0 ? ' (negative time: rejected)' : ' (also possible)'}`]));
  if (isNum(I)) {
    const tau = I * a;
    const W = tau * th;
    const K0 = 0.5 * I * w0 * w0, Kf = 0.5 * I * w * w;
    items.push(['Net Torque $\\tau = I\\alpha$', `${fmt(tau, 5)} N·m`, true]);
    items.push(['Rotational Work $W = \\tau\\Delta\\theta = \\Delta K_{\\text{rot}}$', `${fmt(W, 5)} J (K: ${fmt(K0, 4)} → ${fmt(Kf, 4)} J)`, true]);
    items.push(['Power $P_{\\text{avg}}$ / $P_{\\text{final}} = \\tau\\omega$', `${t > 0 ? fmt(W / t, 4) + ' W' : '—'} | P_f = ${fmt(tau * w, 4)} W`]);
  }
  if (isNum(R)) {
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
    if (p.length < 3 || p.length > 4 || !p.every(isNum)) {
      setOut('comOut', `Cannot read line ${pts.length + 1}: "${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}". Write m, x, y[, z] with decimal points.`, 'err'); return;
    }
    const m = p[0], x = p[1], y = p[2], z = p.length >= 4 ? p[3] : 0;
    M += m; sx += m * x; sy += m * y; sz += m * z;
    pts.push({ m, x, y, z });
  }
  if (!pts.length) { setOut('comOut', 'Enter at least 1 mass: m, x, y[, z].', 'err'); return; }
  if (!(M > 1e-12 * pts.reduce((s, pt) => s + Math.abs(pt.m), 0))) { setOut('comOut', 'Total mass must be > 0 (holes are negative masses and must weigh less than the body).', 'err'); return; }
  const cx = sx / M, cy = sy / M, cz = sz / M;
  let Iz0 = 0, IzCm = 0;
  for (const pt of pts) {
    Iz0 += pt.m * (pt.x * pt.x + pt.y * pt.y);
    IzCm += pt.m * ((pt.x - cx) ** 2 + (pt.y - cy) ** 2);
  }
  setOut('comOut', resGrid([
    ['Total Mass $M$', `${fmt(M, 5)} kg`],
    ['Center of Mass $(x_{\\text{CM}}, y_{\\text{CM}}, z_{\\text{CM}})$', `(${fmt(cx, 5)}, ${fmt(cy, 5)}, ${fmt(cz, 5)}) m`, true],
    pts.some(pt => pt.m < 0)
      ? ['$I_z$', 'not given: with holes each part also needs its own $I_{\\text{cm}}$ — use the Composite Moment of Inertia builder']
      : ['$I_z$ (about origin / about CM)', `${fmt(Iz0, 5)} / ${fmt(IzCm, 5)} kg·m²`]
  ]), 'ok');
}

function calcRotColl() {
  const m = num('rcM'), R = num('rcR'), w0 = num('rcW0') || 0;
  let v = num('rcV'), I = num('rcI');
  let Mtot = $('rcMtot') ? num('rcMtot') : NaN;
  let dcm = $('rcDcm') ? num('rcDcm') : NaN;
  const dM = num('rcDiskM'), dR = num('rcDiskR'), disk = dM > 0 && dR > 0;
  if (disk) I = 0.5 * dM * dR * dR;
  const wfIn = num('rcWf'), solveV = !isNum(v) && isNum(wfIn);
  if (solveV) {
    if (!(m > 0 && I > 0 && isNum(R) && R !== 0)) { setOut('rcOut', 'To solve v enter m > 0, a non-zero lever arm and I_body.', 'err'); return; }
    v = (wfIn * (I + m * R * R) - I * w0) / (m * R);
  }
  if (![m, v, R, I].every(isNum) || m < 0 || I <= 0) { setOut('rcOut', 'Enter non-negative m and positive I_body.', 'err'); return; }
  // A particle stuck on the rim of a disk on a central axle is the only mass that rises
  const rimSwing = disk && m > 0 && Math.abs(R - dR) < 1e-9 * dR && !isNum(Mtot) && !isNum(dcm);
  if (rimSwing) { Mtot = m; dcm = R; }
  const Li = m * v * R + I * w0;
  const If = I + m * R * R;
  const wf = Li / If;
  const Ki = 0.5 * m * v * v + 0.5 * I * w0 * w0;
  const Kf = 0.5 * If * wf * wf;
  const lossPct = Ki > 0 ? ((Ki - Kf) / Ki) * 100 : 0;
  const items = [
    ['Conserved $L = mvR_\\perp + I\\omega_0$', `${fmt(Li, 5)} kg·m²/s`],
    ['Final Inertia $I_f = I + mR_\\perp^2$', `${fmt(If, 5)} kg·m²`],
    ['Final Angular Speed $\\omega_f$', `${fmt(wf, 5)} rad/s`, true],
    ['Kinetic Energy $K_i \\to K_f$', `${fmt(Ki, 4)} → ${fmt(Kf, 4)} J (${fmt(lossPct, 3)}% lost)`, true]
  ];
  if (disk) items.unshift(['Disk $I_{\\text{body}} = \\frac{1}{2}MR^2$ (replaces the $I$ field)', `${fmt(I, 5)} kg·m²`]);
  if (solveV) items.unshift(['Particle speed $v = \\frac{\\omega_f (I + mR_\\perp^2) - I\\omega_0}{mR_\\perp}$', `${fmt(v, 5)} m/s`, true]);
  else if (isNum(wfIn)) items.push(['Note', 'Final $\\omega_f$ input ignored (blank $v$ to solve for it)']);
  if (rimSwing) items.push(['Swing assumption', 'vertical disk on a central axle, particle sticks at the lowest point of the rim']);
  if (isNum(Mtot) && Mtot > 0) {
    const dh = Kf / (Mtot * PHYS.g);
    items.push(['Post-Collision Swing $\\Delta h_{\\text{cm}}$', `${fmt(dh, 5)} m (${fmt(dh * 100, 4)} cm)`, true]);
    if (isNum(dcm) && dcm > 0) {
      if (dh > 2 * dcm) {
        items.push(['Swing Angle $\\theta_{\\max}$', `> 180° — swings over the top (Δh = ${fmt(dh, 4)} > 2·d_cm = ${fmt(2 * dcm, 4)} m)`]);
      } else {
        const thMax = Math.acos(Math.max(-1, Math.min(1, 1 - dh / dcm))) * 180 / Math.PI;
        items.push(['Max Swing Angle $\\theta_{\\max}$', `${fmt(thMax, 4)}° (cosθ = 1 − Δh/d_cm)`, true]);
      }
    }
  }
  setOut('rcOut', resGrid(items), 'ok');
}

// ---------- Static Equilibrium: Horizontal Beam & Leaning Ladder ----------
function calcStaticEq() {
  const mode = $('eqMode')?.value || 'beam', L = num('eqL'), mb = num('eqMb'), g = PHYS.g;
  if ($('eqBeamFields')) $('eqBeamFields').style.display = mode === 'beam' ? '' : 'none';
  if ($('eqLadderFields')) $('eqLadderFields').style.display = mode === 'ladder' ? '' : 'none';
  if ($('eqHingeFields')) $('eqHingeFields').style.display = mode === 'hinge' ? '' : 'none';
  if (!isNum(L) || L <= 0 || !isNum(mb) || mb < 0) {
    setOut('eqOut', 'Enter positive length L and non-negative beam/ladder mass.', 'err'); return;
  }

  if (mode === 'hinge') {
    // Hinge at the wall (x = 0); beam rises at β; cable at θ to the beam, running back up to the wall.
    // Torque about the hinge: T·d·sinθ = (m_beam·L/2 + m_load·x_load)·g·cosβ
    const dIn = num('eqHd'), d = isNum(dIn) ? dIn : L;
    const thDeg = num('eqHth'), mL = isNum(num('eqHm')) ? num('eqHm') : 0, xL = isNum(num('eqHx')) ? num('eqHx') : L;
    const bDeg = isNum(num('eqHb')) ? num('eqHb') : 0;
    if (!isNum(thDeg) || thDeg <= 0 || thDeg >= 180) { setOut('eqOut', 'Cable angle θ to the beam must be strictly between 0° and 180°.', 'err'); return; }
    if (d <= 0 || d > L) { setOut('eqOut', 'Cable attachment d must satisfy 0 < d ≤ L.', 'err'); return; }
    if (mL < 0 || xL < 0 || xL > L) { setOut('eqOut', 'Enter load mass m_load ≥ 0 at 0 ≤ x_load ≤ L.', 'err'); return; }
    if (bDeg <= -90 || bDeg >= 90) { setOut('eqOut', 'Beam angle β must be strictly between −90° and 90°.', 'err'); return; }
    if (mb === 0 && mL === 0) { setOut('eqOut', 'Enter a positive beam mass and/or load mass.', 'err'); return; }
    if (thDeg - bDeg >= 90) { setOut('eqOut', 'Impossible geometry: with θ − β ≥ 90° the cable runs vertically or away from the wall and never reaches it. Use θ − β below 90°.', 'err'); return; }
    const th = thDeg * Math.PI / 180, b = bDeg * Math.PI / 180;
    const tauBeam = mb * g * (L / 2) * Math.cos(b), tauLoad = mL * g * xL * Math.cos(b);
    const T = (tauBeam + tauLoad) / (d * Math.sin(th));
    // Cable pulls along (−cos(θ−β), sin(θ−β)); the hinge supplies the rest of ΣF = 0
    const Hx = T * Math.cos(th - b);
    const Hy = (mb + mL) * g - T * Math.sin(th - b);
    const H = Math.hypot(Hx, Hy), Hang = Math.atan2(Hy, Hx) * 180 / Math.PI;
    const items = [
      ['Cable Tension $T = \\dfrac{(m_b L/2 + m_{\\text{load}} x_{\\text{load}})\\,g\\cos\\beta}{d\\sin\\theta}$', `${fmt(T, 5)} N`, true],
      ['Hinge $H_x$ (+ = away from wall)', `${fmt(Hx, 5)} N`, true],
      ['Hinge $H_y$ (+ = up)', `${fmt(Hy, 5)} N${Hy < 0 ? ' (hinge pulls the beam down)' : ''}`, true],
      ['Hinge $|H|$ / direction', `${fmt(H, 5)} N at ${fmt(Hang, 4)}° above horizontal, pointing away from the wall`, true],
      ['Torques about hinge: beam / load', `${fmt(tauBeam, 4)} N·m | ${fmt(tauLoad, 4)} N·m (d = ${fmt(d, 4)} m${isNum(dIn) ? '' : ', free end'})`],
      ['Cable components $T_x$ / $T_y$', `${fmt(-Hx, 4)} N | ${fmt(T * Math.sin(th - b), 4)} N`]
    ];
    setOut('eqOut', resGrid(items), 'ok');
    return;
  }

  if (mode === 'beam') {
    const xA = num('eqXa'), xB = num('eqXb'), unit = $('eqLoadUnit')?.value || 'N';
    if (!isNum(xA) || !isNum(xB) || Math.abs(xB - xA) < 1e-12) {
      setOut('eqOut', 'Enter distinct support positions x_A ≠ x_B.', 'err'); return;
    }
    const lines = ($('eqLoads')?.value || '').trim().split('\n').map(l => l.trim()).filter(Boolean);
    const loads = [];
    for (const l of lines) {
      const p = l.split(/[\s,;]+/).map(Number);
      if (p.length >= 2 && isNum(p[0]) && isNum(p[1])) {
        loads.push({ F: unit === 'kg' ? p[0] * g : p[0], x: p[1] });
      }
    }
    const Wbeam = mb * g;
    const sumF = Wbeam + loads.reduce((s, ld) => s + ld.F, 0);
    const sumTauA = Wbeam * (L / 2 - xA) + loads.reduce((s, ld) => s + ld.F * (ld.x - xA), 0);
    const RB = sumTauA / (xB - xA);
    const RA = sumF - RB;
    const items = [
      [`Support Reaction $R_A$ (at $x = ${fmt(xA, 4)}\\text{ m}$)`, `${fmt(RA, 5)} N${RA < 0 ? ' ⚠ downward (tips off unless bolted!)' : ''}`, true],
      [`Support Reaction $R_B$ (at $x = ${fmt(xB, 4)}\\text{ m}$)`, `${fmt(RB, 5)} N${RB < 0 ? ' ⚠ downward (tips off unless bolted!)' : ''}`, true],
      ['Beam Weight $mg$ (at $L/2$)', `${fmt(Wbeam, 4)} N`],
      ['Total Load $\\Sigma F_{\\text{down}}$ ($= R_A + R_B$)', `${fmt(sumF, 5)} N (${loads.length} point load${loads.length === 1 ? '' : 's'})`],
      ['Check $\\Sigma\\tau_A$', `${fmt(RB * (xB - xA) - sumTauA, 3)} N·m (≈ 0)`]
    ];
    setOut('eqOut', resGrid(items), RA < 0 || RB < 0 ? 'err' : 'ok');
    return;
  }

  // Leaning ladder mode
  const thDeg = num('eqTh'), mp = isNum(num('eqMp')) ? num('eqMp') : 0, dp = isNum(num('eqDp')) ? num('eqDp') : L / 2;
  const muw = isNum(num('eqMuw')) ? num('eqMuw') : 0, mufCheck = num('eqMuf');
  if (!isNum(thDeg) || thDeg <= 0 || thDeg >= 90) { setOut('eqOut', 'Ladder angle θ must be strictly between 0° and 90°.', 'err'); return; }
  if (mp < 0 || (mp > 0 && (dp < 0 || dp > L)) || muw < 0) { setOut('eqOut', 'Ensure m_p ≥ 0, 0 ≤ d ≤ L, and wall μ_w ≥ 0.', 'err'); return; }
  if (mb === 0 && mp === 0) { setOut('eqOut', 'Enter positive ladder mass and/or person mass.', 'err'); return; }
  const rad = thDeg * Math.PI / 180, tanT = Math.tan(rad);
  const Wtot = (mb + mp) * g;
  const Weff = g * (mb / 2 + mp * (dp / L));
  const Nw = Weff / (tanT + muw);
  const fw = muw * Nw;
  const Nf = Wtot - fw;
  const ff = Nw;
  const muFmin = ff / Nf;
  const items = [
    ['Min Floor Friction $\\mu_{f,\\min}$', `${fmt(muFmin, 5)}${mp === 0 && muw === 0 ? ' (= 1/(2 tanθ))' : ''}`, true],
    ['Wall Normal $N_w$ ($=$ floor $f_f$)', `${fmt(Nw, 5)} N`, true],
    ['Floor Normal $N_f$ / Wall Friction $f_w$', `N_f = ${fmt(Nf, 4)} N | f_w = ${fmt(fw, 4)} N`],
    ['Total Weight $(m_L + m_p)g$', `${fmt(Wtot, 4)} N`]
  ];
  if (isNum(mufCheck) && mufCheck >= 0) {
    const holds = mufCheck + 1e-12 >= muFmin;
    items.push([`With floor $\\mu_f = ${fmt(mufCheck, 4)}$`, holds ? 'HOLDS (does not slip)' : 'SLIPS DOWN!', true]);
    if (mufCheck > 0) {
      const NwMax = mufCheck * Wtot / (1 + mufCheck * muw);
      const tanMin = (Weff / NwMax) - muw;
      if (tanMin > 0) {
        items.push(['Critical Min Angle $\\theta_{\\min}$', `${fmt(Math.atan(tanMin) * 180 / Math.PI, 4)}°`]);
      } else {
        items.push(['Critical Min Angle $\\theta_{\\min}$', 'Any θ > 0° (wall friction holds)']);
      }
      if (mp > 0) {
        const WeffMax = NwMax * (tanT + muw);
        const dMax = ((WeffMax / g - mb / 2) / mp) * L;
        items.push(['Max Person Climb $d_{\\max}$', dMax < 0 ? 'Slips even with person at base (d = 0)' : dMax >= L ? `Full length L = ${fmt(L, 4)} m (safe to top)` : `${fmt(dMax, 4)} m (${fmt(dMax / L * 100, 3)}% of L)`]);
      }
    }
  }
  setOut('eqOut', resGrid(items), 'ok');
}
function presetLadder() {
  $('eqMode').value = 'ladder'; $('eqL').value = '5'; $('eqMb').value = '20';
  $('eqTh').value = '60'; $('eqMp').value = '0'; $('eqDp').value = '2.5'; $('eqMuw').value = '0'; $('eqMuf').value = '';
  calcStaticEq();
}

// ---------- Yo-Yo / Spool Pulled at Angle (L12 Slides 24–28) ----------
function calcSpool() {
  const R = num('spR'), r = num('spRi'), M = num('spM'), F = num('spF');
  const Iov = $('spI') ? num('spI') : NaN;
  const cSel = parseFloat($('spC')?.value || '0.5');
  const exit = $('spExit')?.value || 'bottom';
  const ref = $('spRef')?.value || 'horiz';
  const angIn = num('spAng');
  if (![R, r, M, F, angIn].every(isNum) || R <= 0 || r <= 0 || r > R || M <= 0 || F < 0) {
    setOut('spOut', 'Enter R > 0, 0 < r ≤ R, M > 0, F ≥ 0, and pull angle.', 'err'); return;
  }
  const Icm = isNum(Iov) && Iov > 0 ? Iov : cSel * M * R * R;
  const c = Icm / (M * R * R);
  // Convert pull angle to θ_h measured above the horizontal (0° = right, 90° = straight up)
  const thDeg = ref === 'vert' ? 90 - angIn : angIn;
  const th = thDeg * Math.PI / 180;
  const cosT = Math.cos(th), sinT = Math.sin(th);
  const sExit = exit === 'bottom' ? 1 : -1; // bottom: r_eff = +r (can reverse); top: r_eff = -r (always forward)

  const tauP = F * (R * cosT - sExit * r); // CW positive about ground contact P
  const alpha = tauP / (Icm + M * R * R);
  const aCm = R * alpha; // +x right
  const fs = M * aCm - F * cosT; // +x right
  const N = M * PHYS.g - F * sinT;
  const muMin = N > 0 ? Math.abs(fs) / N : NaN;

  // The pull points right for cos θ > 0 and left for cos θ < 0; straight up or down it has no horizontal side
  const rel = Math.abs(cosT) < 1e-12 ? '' : (aCm > 0) === (cosT > 0) ? 'toward pull, ' : 'away from pull, ';
  const dir = Math.abs(aCm) < 1e-12 ? 'NO ROLLING (pure static equilibrium at θ_crit!)'
    : aCm > 0 ? `Rolls RIGHT (${rel}CW)`
    : `Rolls LEFT (${rel}CCW)`;
  const items = [
    ['Roll Direction & State', dir, true],
    ['Linear Accel $a_{\\text{cm}}$ ($+$ right)', `${fmt(aCm, 5)} m/s²`, true],
    ['Angular Accel $\\alpha$ (CW $+$)', `${fmt(alpha, 5)} rad/s²`, true],
    ['Static Friction $f_s$ ($+$ right)', `${fmt(fs, 5)} N (${fs < 0 ? '← left' : fs > 0 ? '→ right' : 'zero'})`],
    ['Normal Force $N$ / Min $\\mu_s$', N >= 0 ? `N = ${fmt(N, 4)} N | μ_s,min = ${fmt(muMin, 4)}` : `⚠ LIFTOFF (N = ${fmt(N, 4)} N < 0)`]
  ];
  if (exit === 'bottom') {
    const thCritH = Math.acos(r / R) * 180 / Math.PI;
    const phiCritV = Math.asin(r / R) * 180 / Math.PI;
    items.push(['Critical Roll-Reversal Angle', `θ_crit = arccos(r/R) = ${fmt(thCritH, 4)}° from horiz  |  φ_crit = arcsin(r/R) = ${fmt(phiCritV, 4)}° from vert`, true]);
  } else {
    items.push(['Top-of-Axle Pull', 'No reversal for forward pull (θ_h < 90°): always rolls toward pull!']);
  }
  items.push(['Shape Factor $c = I_{\\text{cm}}/(MR^2)$', `${fmt(c, 4)} (I_cm = ${fmt(Icm, 5)} kg·m²)`]);
  setOut('spOut', resGrid(items), N < 0 ? 'err' : 'ok');
}
