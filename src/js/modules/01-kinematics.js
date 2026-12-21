// ---------- MODULE 01: KINEMATICS ----------
function calcSuvat() {
  const uX0 = parseFloat($('suvX0u')?.value || '1');
  const uX = parseFloat($('suvXu')?.value || '1');
  const uV0 = parseFloat($('suvV0u')?.value || '1');
  const uV = parseFloat($('suvVu')?.value || '1');
  const rawAu = $('suvAu')?.value || '1';
  const uA = rawAu === 'g' ? PHYS.g : parseFloat(rawAu);
  const uT = parseFloat($('suvTu')?.value || '1');

  let x0 = num('suvX0'); x0 = isNum(x0) ? x0 * uX0 : 0;
  let x = num('suvX'); x = isNum(x) ? x * uX : NaN;
  let v0 = num('suvV0'); v0 = isNum(v0) ? v0 * uV0 : NaN;
  let v = num('suvV'); v = isNum(v) ? v * uV : NaN;
  let a = num('suvA'); a = isNum(a) ? a * uA : NaN;
  let t = num('suvT'); t = isNum(t) ? t * uT : NaN;

  // Optional Newton's 2nd law link: F_net = m·a (constant force ⇒ constant a)
  const uF = parseFloat($('suvFu')?.value || '1');
  const uM = parseFloat($('suvMu')?.value || '1');
  let F = num('suvF'); F = isNum(F) ? F * uF : NaN;
  let m = num('suvM'); m = isNum(m) ? m * uM : NaN;
  if (isNum(m) && m <= 0) { setOut('suvOut', 'Mass m must be positive.', 'err'); return; }
  let aFromForce = false;
  if (isNum(F) && isNum(m)) {
    if (isNum(a) && Math.abs(a - F / m) > 0.01 * Math.max(Math.abs(a), Math.abs(F / m))) {
      setOut('suvOut', `Inputs contradict each other: $F_{\\text{net}}/m =$ ${fmt(F / m, 4)} m/s², but $a =$ ${fmt(a, 4)} m/s². Clear $a$, $F_{\\text{net}}$ or $m$.`, 'err');
      return;
    }
    a = F / m; aFromForce = true;
  }

  let dx = isNum(x) ? x - x0 : NaN;
  const known = [dx, v0, v, a, t].filter(isNum).length;
  // F = ma on its own: two of (F, m, a) are enough
  if (known < 3 && [F, m, a].filter(isNum).length === (aFromForce ? 3 : 2)) {
    if (!isNum(F)) F = m * a;
    else if (!isNum(m)) m = a !== 0 ? F / a : NaN;
    if (!(m > 0)) { setOut('suvOut', 'F and a must have the same sign and a ≠ 0 to find the mass.', 'err'); return; }
    setOut('suvOut', resGrid([
      ['Acceleration $a = F_{\\text{net}}/m$', `${fmt(a, 5)} m/s²`, aFromForce],
      ['Net force $F_{\\text{net}} = ma$', `${fmt(F, 5)} N`, !aFromForce],
      ['Mass $m$', `${fmt(m, 5)} kg`],
      ['Motion', 'Enter 2 more of (x, v₀, v, t) to solve the motion']
    ]), 'ok');
    return;
  }
  if (known < 3) { setOut('suvOut', 'Please enter at least 3 of (x, v₀, v, a, t) — F<sub>net</sub> &amp; m together count as a.', 'err'); return; }

  const given = { dx, v0, v, a, t };
  if (isNum(t) && t < 0) { setOut('suvOut', 'Time $t$ must be ≥ 0 (the motion starts at $t = 0$).', 'err'); return; }
  const names = Object.keys(given).filter(k => isNum(given[k]));
  // Solve every triple of givens; with more than 3, the first answer that satisfies both equations for ALL givens wins
  const triples = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (let l = j + 1; l < names.length; l++) triples.push([names[i], names[j], names[l]]);
  let sol = null, other = null, failMsg = '', mismatch = null;
  for (const tri of triples) {
    const res = solveSuvat(Object.fromEntries(tri.map(k => [k, given[k]])));
    if (res.err) { failMsg = failMsg || res.err; continue; }
    const full = res.sols.map(s => ({ ...s, ...Object.fromEntries(names.map(k => [k, given[k]])) }));
    const fits = full.filter(s => s.t >= 0 && !suvatMismatch(s).length);
    if (!fits.length) {
      mismatch = mismatch || suvatMismatch(full.find(s => s.t >= 0) || full[0]);
      if (!mismatch.length) mismatch = null;
      if (res.sols.every(s => s.t < 0)) failMsg = failMsg || `These values are only met before the start, at $t =$ ${res.sols.map(s => fmt(s.t, 4) + ' s').join(' and ')}. Check the signs.`;
      continue;
    }
    const later = fits.filter(s => s.t > 0).sort((p, q) => p.t - q.t);
    // t = 0 alone on a ± root with v ≠ 0: it starts here and never comes back
    if (!later.length && res.sols.length > 1 && (fits[0].v0 !== 0 || fits[0].v !== 0)) {
      failMsg = failMsg || 'The only solution with $t \\ge 0$ is $t = 0$: it never returns to that position. Check the sign of $a$ and of the velocity.';
      continue;
    }
    sol = later[0] || fits[0];
    other = res.sols.length > 1 ? res.sols.map(s => ({ ...s, ...Object.fromEntries(names.map(k => [k, given[k]])) })).find(s => s[res.root] !== sol[res.root]) : null;
    if (other) other.root = res.root;
    break;
  }
  if (!sol) {
    const msg = names.length > 3 && mismatch
      ? `Inputs contradict each other: ${mismatch.join('; ')}. Clear one of them and check signs.`
      : failMsg || 'No real solution found for these inputs (check signs!).';
    setOut('suvOut', msg, 'err');
    return;
  }
  ({ dx, v0, v, a, t } = sol);
  x = x0 + dx;
  // Back out the missing force-law quantity once a is known
  if (!aFromForce) {
    if (isNum(m) && !isNum(F)) F = m * a;
    else if (isNum(F) && !isNum(m)) {
      if (a === 0) { setOut('suvOut', 'a = 0, so m = F/a is undefined (a nonzero F would accelerate it).', 'err'); return; }
      m = F / a;
      if (m <= 0) { setOut('suvOut', `Computed m = ${fmt(m)} kg ≤ 0 — F and a must have the same sign (check signs!).`, 'err'); return; }
    }
  }

  const v0Disp = `${fmt(v0)} m/s (${fmt(v0 * 3.6, 4)} km/h)`;
  const vDisp = `${fmt(v)} m/s (${fmt(v * 3.6, 4)} km/h)`;
  const rows = [
    ['Displacement $\\Delta x$', `${fmt(dx)} m (${fmt(dx / 1e3, 4)} km)`, true],
    ['Final $x$', `${fmt(x)} m`],
    ['$v_0$', v0Disp],
    ['$v$ (final)', vDisp, true],
    [aFromForce ? 'Acceleration $a = F/m$' : 'Acceleration $a$', `${fmt(a)} m/s² (${fmt(a / PHYS.g, 3)} g)`],
    ['Time $t$', `${fmt(t)} s (${fmt(t / 60, 3)} min)`, true]
  ];
  if (other) {
    const sym = other.root === 'v0' ? 'v₀' : 'v';
    rows.push([
      other.root === 'v0' ? '$\\pm\\sqrt{\\cdot}$ Branch ($v_0^2 = v^2 - 2a\\Delta x$)' : '$\\pm\\sqrt{\\cdot}$ Branch ($v^2 = v_0^2 + 2a\\Delta x$)',
      `${sym} = ${fmt(sol[other.root])} m/s (t = ${fmt(t)} s) or ${fmt(other[other.root])} m/s (t = ${fmt(other.t)} s${other.t < 0 ? ', before t=0' : ''})`
    ]);
  }
  if (isNum(F) && isNum(m)) {
    rows.push(['Net force $F = ma$', `${fmt(F)} N (${fmt(F / 1e3, 4)} kN)`]);
    rows.push(['Mass $m$', `${fmt(m)} kg`]);
    rows.push(['Work $W = F\\cdot\\Delta x = \\Delta K$', `${fmt(F * dx)} J`]);
  }
  if (aFromForce && isNum(num('suvA'))) rows.push(['Note', '$a$ field ignored — used $a = F/m$']);
  setOut('suvOut', resGrid(rows), 'ok');

  const ptsX = [], ptsV = [];
  const tmax = Math.max(Math.abs(t), 0.1);
  for (let i = 0; i <= 60; i++) {
    const ti = tmax * i / 60;
    ptsX.push([ti, x0 + v0 * ti + 0.5 * a * ti * ti]);
    ptsV.push([ti, v0 + a * ti]);
  }
  drawPlot('suvCanvas', [
    { name: 'x(t) [m]', pts: ptsX },
    { name: 'v(t) [m/s]', pts: ptsV }
  ], { xlabel: 'Time t (s)', ylabel: 'x(t), v(t)' });
}
// All (Δx, v0, v, a, t) sets consistent with exactly three of them; t may be negative (the caller filters)
function solveSuvat(g) {
  let { dx, v0, v, a, t } = g;
  const has = isNum, open = { err: 'These three values do not fix the motion (several answers fit). Enter another quantity.' };
  const none = { err: 'No motion with constant acceleration fits these three values (check signs!).' };
  // Stable time between two velocities: 2Δx/(v0+v) when they have the same sign, else Δv/a
  const time = (dx, v0, v, a) => Math.abs(v0 + v) > Math.abs(v - v0) ? 2 * dx / (v0 + v) : (v - v0) / a;
  const done = (sols, root) => ({ sols: sols.map(s => s.t === 0 ? { ...s, t: 0 } : s), root });
  if (has(t)) {
    if (has(v0) && has(a)) return done([{ v0, a, t, v: v0 + a * t, dx: v0 * t + 0.5 * a * t * t }]);
    if (has(v) && has(a)) return done([{ v, a, t, v0: v - a * t, dx: v * t - 0.5 * a * t * t }]);
    if (has(v0) && has(v)) {
      if (t === 0) return v === v0 ? open : none;
      return done([{ v0, v, t, a: (v - v0) / t, dx: 0.5 * (v0 + v) * t }]);
    }
    if (t === 0) return dx === 0 ? open : none;
    if (has(v0)) return done([{ dx, v0, t, a: 2 * (dx - v0 * t) / (t * t), v: 2 * dx / t - v0 }]);
    if (has(v)) return done([{ dx, v, t, v0: 2 * dx / t - v, a: 2 * (v * t - dx) / (t * t) }]);
    return done([{ dx, a, t, v0: dx / t - 0.5 * a * t, v: dx / t + 0.5 * a * t }]);
  }
  if (has(v0) && has(v) && has(a)) {
    if (a === 0) return v === v0 ? open : none;
    const tt = (v - v0) / a;
    return done([{ v0, v, a, t: tt, dx: 0.5 * (v0 + v) * tt }]);
  }
  if (has(v0) && has(v)) {   // with Δx
    if (dx === 0) return v0 !== 0 && v === -v0 || v === v0 ? open : none;
    if (v0 + v === 0) return none;
    return done([{ dx, v0, v, t: 2 * dx / (v0 + v), a: (v * v - v0 * v0) / (2 * dx) }]);
  }
  // Δx, a and one velocity: the other velocity is ±√(...)
  const fwd = has(v0), u = fwd ? v0 : v;
  if (a === 0) {
    if (u === 0) return dx === 0 ? open : none;
    return done([{ dx, v0: u, v: u, a, t: dx / u }]);
  }
  let disc = u * u + (fwd ? 2 : -2) * a * dx;
  if (Math.abs(disc) <= 1e-12 * Math.max(u * u, Math.abs(2 * a * dx))) disc = 0;
  if (disc < 0) return { err: fwd ? 'It never reaches that position: $v_0^2 + 2a\\Delta x \\lt 0$ (check signs!).' : 'No real $v_0$: $v^2 - 2a\\Delta x \\lt 0$ (check signs!).' };
  const r = Math.sqrt(disc);
  return done((r === 0 ? [0] : [r, -r]).map(w => {
    const s = { dx, a, v0: fwd ? v0 : w, v: fwd ? w : v };
    s.t = time(dx, s.v0, s.v, a);
    return s;
  }), fwd ? 'v' : 'v0');
}

// The two defining equations, each within 1 % of its largest term (rounded exam data must pass)
function suvatMismatch({ dx, v0, v, a, t }) {
  const off = (lhs, p, q) => Math.abs(lhs - p - q) > 0.01 * Math.max(Math.abs(lhs), Math.abs(p), Math.abs(q));
  const bad = [];
  if (off(v, v0, a * t)) bad.push(`$v = v_0 + at$ gives ${fmt(v0 + a * t, 4)} m/s, but $v =$ ${fmt(v, 4)} m/s`);
  if (off(dx, v0 * t, 0.5 * a * t * t)) bad.push(`$\\Delta x = v_0 t + \\tfrac{1}{2}at^2$ gives ${fmt(v0 * t + 0.5 * a * t * t, 4)} m, but $\\Delta x =$ ${fmt(dx, 4)} m`);
  return bad;
}

function preset2025Q7() {
  $('suvX0').value = '0'; $('suvX0u').value = '1';
  $('suvX').value = ''; $('suvXu').value = '1';
  $('suvV0').value = '0'; $('suvV0u').value = '1';
  $('suvV').value = '280'; $('suvVu').value = '0.2777777778';
  $('suvA').value = ''; $('suvAu').value = '1';
  $('suvT').value = ''; $('suvTu').value = '1';
  $('suvF').value = '400'; $('suvFu').value = '1e3';   // 2 engines × 200 kN
  $('suvM').value = '242'; $('suvMu').value = '1e3';   // 242 t
  calcSuvat();
}
function preset2025Q16() {
  $('suvX0').value = '0'; $('suvX0u').value = '1';
  $('suvX').value = '20'; $('suvXu').value = '1e-2';
  $('suvV0').value = '0'; $('suvV0u').value = '1';
  $('suvV').value = ''; $('suvVu').value = '1';
  $('suvA').value = ''; $('suvAu').value = '1';
  $('suvT').value = '0.65'; $('suvTu').value = '1';
  $('suvF').value = ''; $('suvM').value = '';
  calcSuvat();
}
function presetForceCar() {
  // 1200 kg car pushed from rest by constant 3000 N: distance to reach 20 m/s?
  $('suvX0').value = '0'; $('suvX0u').value = '1';
  $('suvX').value = ''; $('suvXu').value = '1';
  $('suvV0').value = '0'; $('suvV0u').value = '1';
  $('suvV').value = '20'; $('suvVu').value = '1';
  $('suvA').value = ''; $('suvAu').value = '1';
  $('suvT').value = ''; $('suvTu').value = '1';
  $('suvF').value = '3000'; $('suvFu').value = '1';
  $('suvM').value = '1200'; $('suvMu').value = '1';
  calcSuvat();
}

function calcGraphIntegral() {
  const mode = $('graphMode')?.value || 'at';
  const lines = $('graphPts').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const pts = [];
  for (const l of lines) {
    const p = parseNums(l, 2);
    if (!p) { setOut('graphOut', `Cannot read the point "${l}". Write one "t, y" per line (decimal comma needs a space between t and y: "0,5 2").`, 'err'); return; }
    pts.push(p);
  }
  if (pts.length < 2) { setOut('graphOut', 'Enter at least 2 (t, y) points.', 'err'); return; }
  // Preserve user order for same-t step jumps! Only verify non-decreasing t
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][0] < pts[i - 1][0]) { pts.sort((a, b) => a[0] - b[0]); break; }
  }

  let signedArea = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dt = pts[i + 1][0] - pts[i][0];
    if (dt === 0) continue; // vertical step jump
    signedArea += 0.5 * (pts[i][1] + pts[i + 1][1]) * dt;
  }

  const initIn = num('graphInit'), finIn = num('graphFinal');
  const x0 = isNum(num('graphX0')) ? num('graphX0') : 0;

  if (mode === 'vt') {
    // y-axis is v(t): integrate signed displacement Δx AND total distance ∫|v|dt
    let dist = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dt = pts[i + 1][0] - pts[i][0];
      if (dt === 0) continue;
      const v1 = pts[i][1], v2 = pts[i + 1][1];
      if (v1 * v2 >= 0) dist += Math.abs(0.5 * (v1 + v2) * dt);
      else {
        const frac = Math.abs(v1) / (Math.abs(v1) + Math.abs(v2));
        dist += 0.5 * Math.abs(v1) * dt * frac + 0.5 * Math.abs(v2) * dt * (1 - frac);
      }
    }
    const baseX0 = x0;
    const items = [
      ['Displacement $\\Delta x$ (Signed Area)', `${fmt(signedArea, 5)} m`, true],
      ['Total Distance Traveled $\\int |v|\\,dt$', `${fmt(dist, 5)} m`, true],
      ['Final Position $x_f = x_0 + \\Delta x$', `${fmt(baseX0 + signedArea, 5)} m`]
    ];
    const slopes = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dt = pts[i + 1][0] - pts[i][0];
      if (dt === 0) continue;
      const a = (pts[i + 1][1] - pts[i][1]) / dt;
      slopes.push(`${fmt(pts[i][0], 4)}–${fmt(pts[i + 1][0], 4)} s: a = ${fmt(a, 4)} m/s², |a|/g = ${fmt(Math.abs(a) / PHYS.g, 3)}`);
    }
    items.push(['Slope $a$ per segment ($|a|/g = \\mu_k$ only if kinetic friction alone slows it on level ground)', slopes.join('<br>')]);
    if (isNum(initIn) && initIn !== 0) items.push(['Note', 'In $v(t)$ mode, initial position comes from $x_0$ above ($v_0$ field ignored).']);
    if (isNum(finIn)) items.push(['Note', 'Known $v_f$ field ignored in $v(t)$ mode: the velocities come from the graph and $x_f = x_0 + \\Delta x$.']);
    setOut('graphOut', resGrid(items), 'ok');
    drawPlot('graphCanvas', [{ name: 'v(t) [m/s]', pts, fillZero: true }], { xlabel: 't (s)', ylabel: 'v(t) [m/s]' });
    return;
  }

  // mode === 'at': y-axis is a(t) — integrate ONCE to v(t), AND TWICE to displacement Δx & total distance!
  if (isNum(initIn) && isNum(finIn) && Math.abs(initIn + signedArea - finIn) > 0.01 * Math.max(Math.abs(initIn), Math.abs(signedArea), Math.abs(finIn))) {
    setOut('graphOut', `Inputs contradict each other: $v_0$ + area = ${fmt(initIn + signedArea, 4)} m/s, but $v_f$ = ${fmt(finIn, 4)} m/s. Clear $v_0$ or $v_f$.`, 'err');
    return;
  }
  let v0 = isNum(initIn) ? initIn : (isNum(finIn) ? finIn - signedArea : 0);
  const vFinal = v0 + signedArea;

  // Build exact v(t) and integrate x(t) via fine sub-stepping on each linear a(t) segment (exact for cubic x(t) & sign-change distance!)
  let vCur = v0, dxTot = 0, distTot = 0;
  const vPts = [[pts[0][0], v0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const t1 = pts[i][0], t2 = pts[i + 1][0], dt = t2 - t1;
    if (dt === 0) continue;
    const a1 = pts[i][1], a2 = pts[i + 1][1], slope = (a2 - a1) / dt;
    // Exact analytical Δx on [t1, t2] where a(u) = a1 + slope*u, v(u) = vCur + a1*u + 0.5*slope*u^2:
    // Δx = vCur*dt + 0.5*a1*dt^2 + (1/6)*slope*dt^3
    const segDx = vCur * dt + 0.5 * a1 * dt * dt + (slope * dt * dt * dt) / 6;
    dxTot += segDx;

    // Fine sampling for plotting smooth v(t) and exact total distance ∫|v(t)|dt
    const N = 40, du = dt / N;
    for (let k = 1; k <= N; k++) {
      const uPrev = (k - 1) * du, u = k * du;
      const vp = vCur + a1 * uPrev + 0.5 * slope * uPrev * uPrev;
      const vc = vCur + a1 * u + 0.5 * slope * u * u;
      distTot += 0.5 * (Math.abs(vp) + Math.abs(vc)) * du;
      if (k % 2 === 0 || k === N) vPts.push([t1 + u, vc]);
    }
    vCur += 0.5 * (a1 + a2) * dt;
  }

  const items = [
    ['Velocity Change $\\Delta v$ (Area)', `${fmt(signedArea, 5)} m/s`, true],
    ['Initial $v_0$ / Final $v_f$', `${fmt(v0, 5)} → ${fmt(vFinal, 5)} m/s`, true],
    ['Displacement $\\Delta x = \\int v\\,dt$', `${fmt(dxTot, 5)} m`, true],
    ['Total Distance Traveled $\\int |v|\\,dt$', `${fmt(distTot, 5)} m`, true],
    ['Final Position $x_f = x_0 + \\Delta x$', `${fmt(x0 + dxTot, 5)} m`]
  ];
  setOut('graphOut', resGrid(items), 'ok');
  drawPlot('graphCanvas', [
    { name: 'a(t) [m/s²]', pts, fillZero: true },
    { name: 'v(t) [m/s]', pts: vPts }
  ], { xlabel: 't (s)', ylabel: 'a(t), v(t)' });
}
function preset2025Q2() {
  $('graphMode').value = 'at';
  $('graphX0').value = '0';
  $('graphPts').value = '0, 1.0\n1, 1.0\n1, 0.5\n2, 0.5';
  $('graphInit').value = '0';
  $('graphFinal').value = '';
  calcGraphIntegral();
}
function presetQ1() {
  $('graphMode').value = 'at';
  $('graphX0').value = '0';
  $('graphPts').value = '0, 0\n2, 0\n5, -3\n8, 0\n10, 0';
  $('graphInit').value = '';
  $('graphFinal').value = '0';
  calcGraphIntegral();
}

function calcMeet1D() {
  const x1 = num('m1X0'), v1 = num('m1V0'), a1 = num('m1A');
  const x2 = num('m2X0'), v2 = num('m2V0'), a2 = num('m2A');
  if (![x1, v1, a1, x2, v2, a2].every(isNum)) { setOut('meetOut', 'Enter x₀, v₀, and a for both objects.', 'err'); return; }
  const A = 0.5 * (a1 - a2), B = v1 - v2, C = x1 - x2;
  let roots = [];
  if (Math.abs(A) < 1e-12) {
    if (Math.abs(B) > 1e-12) roots.push(-C / B);
  } else {
    let disc = B * B - 4 * A * C;
    // Tangent meeting: rounding can leave the discriminant a hair off 0
    if (Math.abs(disc) <= 1e-12 * Math.max(B * B, Math.abs(4 * A * C))) disc = 0;
    if (disc >= 0) {
      roots.push((-B + Math.sqrt(disc)) / (2 * A), (-B - Math.sqrt(disc)) / (2 * A));
    }
  }
  const posRoots = roots.filter(t => t > 1e-9).sort((a, b) => a - b)
    .filter((t, i, arr) => i === 0 || Math.abs(t - arr[i - 1]) > 1e-7);
  if (!posRoots.length) { setOut('meetOut', 'Objects do not meet for t > 0.', 'err'); return; }
  const items = [];
  posRoots.forEach((t, idx) => {
    const xm = x1 + v1 * t + 0.5 * a1 * t * t;
    const v1f = v1 + a1 * t, v2f = v2 + a2 * t;
    const lbl = posRoots.length > 1 ? `Meeting #${idx + 1}: $t_{${idx + 1}}$` : 'Meeting Time $t$';
    items.push([lbl, `${fmt(t, 5)} s`, true]);
    items.push([posRoots.length > 1 ? `Position $x(t_{${idx + 1}})$` : 'Meeting Position $x$', `${fmt(xm, 5)} m`, idx === 0]);
    items.push([posRoots.length > 1 ? `Velocities at $t_{${idx + 1}}$ $(v_1, v_2)$` : 'Velocities at meeting $(v_1, v_2)$', `${fmt(v1f, 4)} / ${fmt(v2f, 4)} m/s`]);
  });
  setOut('meetOut', resGrid(items), 'ok');
}
function presetMeet2025() {
  $('m1X0').value = '0'; $('m1V0').value = '50'; $('m1A').value = (-PHYS.g).toFixed(2);
  $('m2X0').value = '100'; $('m2V0').value = '0'; $('m2A').value = (-PHYS.g).toFixed(2);
  calcMeet1D();
}

function calcProjectile() {
  const v0 = num('projV0'), ang = num('projAng'), x0 = isNum(num('projX0')) ? num('projX0') : 0;
  const y0 = num('projY0'), yf = num('projYf'), g = PHYS.g;
  if (![v0, ang, y0, yf].every(isNum) || v0 < 0) { setOut('projOut', 'Fill v₀ (≥ 0), angle, y₀, and y_f.', 'err'); return; }
  const rad = ang * Math.PI / 180;
  const vx = v0 * Math.cos(rad), vy0 = v0 * Math.sin(rad);
  const disc = vy0 * vy0 - 2 * g * (yf - y0);
  if (disc < 0) { setOut('projOut', 'Projectile never reaches landing height y_f!', 'err'); return; }
  const tFlight = (vy0 + Math.sqrt(disc)) / g;
  if (tFlight < 0) { setOut('projOut', 'Landing height y_f is only reached for t < 0 (check y₀, y_f, θ₀).', 'err'); return; }
  const range = vx * tFlight;
  const xEnd = x0 + range;
  const tPeak = Math.max(0, vy0 / g);
  const yMax = y0 + vy0 * tPeak - 0.5 * g * tPeak * tPeak;
  const vyEnd = vy0 - g * tFlight;
  const vEnd = Math.hypot(vx, vyEnd);
  const angEnd = Math.atan2(vyEnd, vx) * 180 / Math.PI;

  const items = [
    ['Time of Flight $T$', `${fmt(tFlight)} s`, true],
    ['Horizontal Range $R$ ($x_f$)', `${fmt(range)} m${x0 !== 0 ? ` (x_f = ${fmt(xEnd)} m)` : ''}`, true],
    ['Max Height $y_{\\max}$', `${fmt(yMax)} m`],
    ['Impact Speed $|v_f|$', `${fmt(vEnd)} m/s`],
    ['Impact Angle', `${fmt(angEnd)}°`],
    ['$v_{0x}$ / $v_{0y}$', `${fmt(vx)} / ${fmt(vy0)} m/s`]
  ];
  const tq = num('projTq');
  if (isNum(tq)) {
    const xq = x0 + vx * tq, yq = y0 + vy0 * tq - 0.5 * g * tq * tq;
    const vyq = vy0 - g * tq, vq = Math.hypot(vx, vyq), angq = Math.atan2(vyq, vx) * 180 / Math.PI;
    items.push([`At $t = ${fmt(tq, 4)}$ s: $(x, y)$`, `(${fmt(xq)}, ${fmt(yq)}) m`]);
    items.push([`Velocity at $t = ${fmt(tq, 4)}$ s`, `(${fmt(vx)}, ${fmt(vyq)}) m/s | |v|=${fmt(vq)} @ ${fmt(angq)}°`]);
    if (tq < 0 || tq > tFlight * (1 + 1e-9)) items.push(['Note', `$t = ${fmt(tq, 4)}$ s is ${tq < 0 ? 'before launch' : `after landing ($T =$ ${fmt(tFlight, 4)} s)`}: the values above are not on the real flight.`]);
  }
  const xq = num('projXq');
  if (isNum(xq)) {
    if (Math.abs(vx) < 1e-12) {
      items.push([`At $x = ${fmt(xq, 4)}$ m`, 'Undefined (vertical launch: $v_{0x} = 0$)']);
    } else {
      const tAtX = (xq - x0) / vx;
      const yAtX = y0 + vy0 * tAtX - 0.5 * g * tAtX * tAtX;
      const vyAtX = vy0 - g * tAtX, vAtX = Math.hypot(vx, vyAtX), angAtX = Math.atan2(vyAtX, vx) * 180 / Math.PI;
      items.push([`At $x = ${fmt(xq, 4)}$ m: $y(x)$`, `${fmt(yAtX)} m (t=${fmt(tAtX)}s)`]);
      items.push([`Velocity at $x = ${fmt(xq, 4)}$ m`, `(${fmt(vx)}, ${fmt(vyAtX)}) m/s | |v|=${fmt(vAtX)} @ ${fmt(angAtX)}°`]);
      if (tAtX < 0 || tAtX > tFlight * (1 + 1e-9)) items.push(['Note', `$x = ${fmt(xq, 4)}$ m is ${tAtX < 0 ? 'behind the launch point' : `beyond the landing point ($x_f =$ ${fmt(xEnd, 4)} m)`}: the values above are not on the real flight.`]);
    }
  }
  setOut('projOut', resGrid(items), 'ok');

  const pts = [];
  for (let i = 0; i <= 70; i++) {
    const ti = tFlight * i / 70;
    pts.push([x0 + vx * ti, y0 + vy0 * ti - 0.5 * g * ti * ti]);
  }
  drawPlot('projCanvas', [{ name: 'Trajectory y(x)', pts }], { xlabel: 'x (m)', ylabel: 'y (m)' });
}

function calcProjectileFamily() {
  const x0 = isNum(num('projX0')) ? num('projX0') : 0;
  const y0 = isNum(num('projY0')) ? num('projY0') : 0;
  const yf = isNum(num('projYf')) ? num('projYf') : 0;
  const g = PHYS.g;
  const parseList = (id, fallback) => {
    const raw = ($(id)?.value || '').trim();
    if (!raw) return [fallback];
    return raw.split(/[\s,;]+/).map(Number).filter(isNum);
  };
  const vList = parseList('projMultiV0', num('projV0')).filter(v => v >= 0);
  const aList = parseList('projMultiAng', num('projAng'));
  if (!vList.length || !aList.length) {
    setOut('projFamOut', 'Enter comma-separated v₀ list and/or θ₀ list (or fill main v₀, θ₀).', 'err');
    return;
  }
  const tx = num('projTargX'), ty = num('projTargY');
  const hasTarget = isNum(tx) && isNum(ty);
  const palette = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#be185d', '#65a30d', '#ea580c', '#4f46e5'];

  const curves = [];
  for (const v0 of vList) {
    for (const ang of aList) {
      if (curves.length >= 24) break;
      const rad = ang * Math.PI / 180;
      const vx = v0 * Math.cos(rad), vy0 = v0 * Math.sin(rad);
      const disc = vy0 * vy0 - 2 * g * (yf - y0);
      if (disc < 0) continue;
      const tFlight = (vy0 + Math.sqrt(disc)) / g;
      if (tFlight <= 0) continue;
      const pts = [];
      const N = 80;
      let minDist = Infinity, tBest = 0, yAtTx = NaN;
      for (let i = 0; i <= N; i++) {
        const ti = tFlight * i / N;
        pts.push([x0 + vx * ti, y0 + vy0 * ti - 0.5 * g * ti * ti]);
      }
      if (hasTarget) {
        const dist = ti => Math.hypot(x0 + vx * ti - tx, y0 + vy0 * ti - 0.5 * g * ti * ti - ty);
        const d = pts.map(p => Math.hypot(p[0] - tx, p[1] - ty));
        // Refine around every sampled local minimum (ternary search), so a direct hit gives 0
        for (let i = 0; i <= N; i++) {
          if ((i > 0 && d[i - 1] < d[i]) || (i < N && d[i + 1] < d[i])) continue;
          let lo = tFlight * Math.max(0, i - 1) / N, hi = tFlight * Math.min(N, i + 1) / N;
          for (let k = 0; k < 100; k++) {
            const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
            if (dist(m1) < dist(m2)) hi = m2; else lo = m1;
          }
          const tm = (lo + hi) / 2, dm = dist(tm);
          if (dm < minDist) { minDist = dm; tBest = tm; }
        }
        if (minDist < 1e-6 * Math.max(1, Math.abs(tx), Math.abs(ty))) minDist = 0;
      }
      if (hasTarget && Math.abs(vx) > 1e-12) {
        const tt = (tx - x0) / vx;
        if (tt >= 0 && tt <= tFlight * 1.0001) yAtTx = y0 + vy0 * tt - 0.5 * g * tt * tt;
      }
      const range = vx * tFlight;
      const tPeak = Math.max(0, vy0 / g);
      const yMax = y0 + vy0 * tPeak - 0.5 * g * tPeak * tPeak;
      curves.push({
        label: `v₀=${fmt(v0, 4)}, θ=${fmt(ang, 4)}°`,
        v0, ang, tFlight, range, yMax, pts,
        minDist: hasTarget ? minDist : NaN,
        tBest,
        yErr: hasTarget && isNum(yAtTx) ? yAtTx - ty : NaN
      });
    }
  }
  if (!curves.length) {
    setOut('projFamOut', 'No trajectories reach landing height y_f for the given lists.', 'err');
    return;
  }

  const showLegend = curves.length <= 6;
  const series = curves.map((c, idx) => ({
    name: showLegend ? c.label : '',
    pts: c.pts,
    color: palette[idx % palette.length],
    width: hasTarget && curves.length > 1 ? 1.8 : 2.1
  }));
  if (hasTarget) {
    const best = [...curves].sort((a, b) => a.minDist - b.minDist)[0];
    const bestIdx = curves.indexOf(best);
    series[bestIdx].width = 3.2;
    series.push({
      name: showLegend ? 'Target' : '',
      pts: [[tx, ty]],
      color: '#dc2626',
      labels: [[tx, ty, `Target (${fmt(tx, 3)}, ${fmt(ty, 3)})`]]
    });
  }
  drawPlot('projCanvas', series, { xlabel: 'x (m)', ylabel: 'y (m)' });

  const sorted = hasTarget ? [...curves].sort((a, b) => a.minDist - b.minDist) : curves;
  let html = `<div class="card-sub" style="margin-bottom:6px">Plotted <strong>${curves.length}</strong> trajectories${curves.length === 24 ? ' (capped at 24)' : ''}${hasTarget ? ` — ranked by closest distance to (${fmt(tx, 4)}, ${fmt(ty, 4)}) m:` : ':'}</div>`;
  html += `<div class="tbl-wrap"><table class="data-tbl"><thead><tr><th>#</th><th>$(v_0, \\theta_0)$</th><th>$T$ (s)</th><th>Range (m)</th><th>$y_{\\max}$ (m)</th>${hasTarget ? '<th>Min Dist (m)</th><th>$\\Delta y$ at $x_t$ (m)</th>' : ''}</tr></thead><tbody>`;
  sorted.forEach((c, i) => {
    const hi = hasTarget && i === 0 ? ' style="font-weight:700;color:var(--ok)"' : '';
    html += `<tr class="mono"${hi}><td>${i + 1}</td><td>${c.label}</td><td>${fmt(c.tFlight, 4)}</td><td>${fmt(c.range, 4)}</td><td>${fmt(c.yMax, 4)}</td>${hasTarget ? `<td>${fmt(c.minDist, 4)}</td><td>${isNum(c.yErr) ? fmt(c.yErr, 4) : '—'}</td>` : ''}</tr>`;
  });
  html += '</tbody></table></div>';
  setOut('projFamOut', html, 'ok');
}

function calcCircular() {
  // Any 2 of (r, v, ω from T or rpm, a_c) determine the rest: v = ωr, a_c = v²/r = ω²r
  const rU = parseFloat($('circRu')?.value || '1');
  const vU = parseFloat($('circVu')?.value || '1');
  let r = isNum(num('circR')) ? num('circR') * rU : NaN;
  let v = isNum(num('circV')) ? num('circV') * vU : NaN;
  const T0 = num('circT'), rpm0 = num('circRpm'), w0 = num('circW'), at = isNum(num('circAt')) ? num('circAt') : 0;
  const acU = $('circAcU')?.value === 'g' ? PHYS.g : 1;
  const acIn = isNum(num('circAc')) ? num('circAc') * acU : NaN;
  const pos = x => isNum(x) && x > 0;
  for (const [val, name] of [[r, 'r'], [v, 'v'], [T0, 'T'], [rpm0, 'rpm'], [w0, 'ω'], [acIn, 'a_c']]) {
    if (isNum(val) && val <= 0) { setOut('circOut', `${name} must be > 0 (or left blank).`, 'err'); return; }
  }
  let w = pos(T0) ? 2 * Math.PI / T0 : pos(rpm0) ? rpm0 * 2 * Math.PI / 60 : pos(w0) ? w0 : NaN;
  if ([r, v, w, acIn].filter(pos).length < 2) { setOut('circOut', 'Enter any 2 of r, v, T (or rpm or ω), a_c.', 'err'); return; }
  if (pos(r) && pos(v)) {
    const wTyped = pos(T0) || pos(rpm0) ? w : NaN;
    w = v / r;
    if (isNum(wTyped) && Math.abs(w - wTyped) > 0.01 * wTyped) {
      const name = pos(T0) ? '$T$' : 'rpm', typed = pos(T0) ? `${fmt(T0, 4)} s` : `${fmt(rpm0, 4)}`;
      const calc = pos(T0) ? `${fmt(2 * Math.PI / w, 4)} s` : `${fmt(w * 60 / (2 * Math.PI), 4)}`;
      setOut('circOut', `Inputs contradict each other: $r$ and $v$ give ${name} = ${calc}, but ${name} = ${typed} was typed. Clear $r$, $v$ or ${name}.`, 'err');
      return;
    }
  }
  else if (pos(r) && pos(w)) v = w * r;
  else if (pos(v) && pos(w)) r = v / w;
  else if (pos(r) && pos(acIn)) { v = Math.sqrt(acIn * r); w = v / r; }
  else if (pos(v) && pos(acIn)) { r = v * v / acIn; w = v / r; }
  else { r = acIn / (w * w); v = w * r; }
  const ac = v * v / r, T = 2 * Math.PI / w, f = 1 / T, alpha = at / r, atot = Math.hypot(ac, at);
  const rows = [
    ['Radius $r$', `${fmt(r)} m (${fmt(r * 100, 4)} cm)`, true],
    ['Speed $v$', `${fmt(v)} m/s (${fmt(v * 3.6, 4)} km/h)`],
    ['Period $T$ / Freq $f$', `${fmt(T)} s / ${fmt(f)} Hz`],
    ['Rotation rate', `${fmt(f * 60)} rpm`],
    ['Angular speed $\\omega$', `${fmt(w)} rad/s`],
    ['Centripetal $a_c$', `${fmt(ac)} m/s² (${fmt(ac / PHYS.g, 4)} g)`, true],
    ['Angular accel $\\alpha = a_t / r$', `${fmt(alpha)} rad/s²`],
    ['Total $|a| = \\sqrt{a_c^2 + a_t^2}$', `${fmt(atot)} m/s²`]
  ];
  if (pos(T0) && pos(rpm0) && Math.abs(60 / T0 - rpm0) / rpm0 > 1e-3) rows.push(['Note', 'Both $T$ and rpm given — used $T$']);
  if (pos(w0) && Math.abs(w - w0) / w0 > 1e-3) rows.push(['Note', 'Over-determined — $\\omega$ input ignored']);
  if (pos(acIn) && Math.abs(ac - acIn) / acIn > 1e-3) rows.push(['Note', 'Over-determined — $a_c$ input ignored']);
  setOut('circOut', resGrid(rows), 'ok');
}
function presetJune25Q7() {
  // Centrifuge: 10000 rpm, a_c = 8500 g ⇒ r = a_c/ω² ≈ 7.6 cm (answer C)
  $('circR').value = ''; $('circRu').value = '1'; $('circV').value = ''; $('circVu').value = '1'; $('circT').value = ''; $('circW').value = '';
  $('circRpm').value = '10000'; $('circAc').value = '8500'; $('circAcU').value = 'g'; $('circAt').value = '0';
  calcCircular();
}

function calcRelative() {
  const a = parseNums($('rel1').value, 2);
  const b = parseNums($('rel2').value, 2);
  if (!a || !b) { setOut('relOut', 'Enter exactly "vx, vy" for both vectors (with decimal commas, separate by a space: "1,5 2").', 'err'); return; }
  const vx = a[0] + b[0], vy = a[1] + b[1], mag = Math.hypot(vx, vy), ang = Math.atan2(vy, vx) * 180 / Math.PI;
  setOut('relOut', resGrid([
    ['$\\vec{v}_{PS} = (v_x, v_y)$', `(${fmt(vx)}, ${fmt(vy)}) m/s`, true],
    ['Magnitude $|\\vec{v}_{PS}|$', `${fmt(mag)} m/s`],
    ['Angle from $+x$', `${fmt(ang)}°`]
  ]), 'ok');
}

function calcInvProj() {
  const mode = $('ipMode').value;
  const x = num('ipX'), y = num('ipY'), k = num('ipK'), g = PHYS.g;
  if (!isNum(x) || !isNum(y) || x <= 0) { setOut('ipOut', 'Enter positive R/x and numeric h_max/y.', 'err'); return; }
  if (mode === 'rh') {
    if (y <= 0) { setOut('ipOut', 'Max height h_max must be > 0.', 'err'); return; }
    const y0 = num('ipY0') || 0;
    if (y0 > y) { setOut('ipOut', 'Peak h_max (above landing level) cannot be below the launch height y₀.', 'err'); return; }
    const vy = Math.sqrt(2 * g * (y - y0));
    const T = vy / g + Math.sqrt(2 * y / g);   // up to the apex, then fall h_max to landing level
    const rad = Math.atan2(vy, x / T);
    const deg = rad * 180 / Math.PI;
    const v0 = Math.hypot(x / T, vy);
    setOut('ipOut', resGrid([
      ['Launch Speed $v_0$', `${fmt(v0, 5)} m/s`, true],
      [y0 ? 'Launch Angle $\\theta_0 = \\arctan(v_{0y}/v_{0x})$' : 'Launch Angle $\\theta_0 = \\arctan(4h/R)$', `${fmt(deg, 4)}°`, true],
      ['Time of Flight $T$', `${fmt(T, 5)} s`],
      ['Components $(v_{0x}, v_{0y})$', `(${fmt(v0 * Math.cos(rad), 4)}, ${fmt(v0 * Math.sin(rad), 4)}) m/s`]
    ]), 'ok');
  } else if (mode === 'xy_ang') {
    if (!isNum(k) || k <= -89.9 || k >= 89.9) { setOut('ipOut', 'Enter launch angle θ₀ between −89° and 89°.', 'err'); return; }
    const rad = k * Math.PI / 180;
    const drop = x * Math.tan(rad) - y;
    if (drop <= 0) { setOut('ipOut', 'Target (x, y) lies above the launch line at angle θ₀ — increase θ₀.', 'err'); return; }
    const v0 = (x / Math.cos(rad)) * Math.sqrt(g / (2 * drop));
    const t = x / (v0 * Math.cos(rad));
    setOut('ipOut', resGrid([
      ['Required Launch Speed $v_0$', `${fmt(v0, 5)} m/s`, true],
      ['Time to Target $(x, y)$', `${fmt(t, 5)} s`, true],
      ['$v_{0x}$ / $v_{0y}$', `${fmt(v0 * Math.cos(rad), 4)} / ${fmt(v0 * Math.sin(rad), 4)} m/s`]
    ]), 'ok');
  } else {
    if (!isNum(k) || k <= 0) { setOut('ipOut', 'Enter positive launch speed v₀.', 'err'); return; }
    const A = (g * x * x) / (2 * k * k);
    const disc = x * x - 4 * A * (y + A);
    if (disc < 0) { setOut('ipOut', `Target (${x}, ${y}) m is out of range for v₀ = ${k} m/s.`, 'err'); return; }
    const u1 = (x - Math.sqrt(disc)) / (2 * A);
    const u2 = (x + Math.sqrt(disc)) / (2 * A);
    const th1 = Math.atan(u1) * 180 / Math.PI;
    const th2 = Math.atan(u2) * 180 / Math.PI;
    const t1 = x / (k * Math.cos(Math.atan(u1)));
    const t2 = x / (k * Math.cos(Math.atan(u2)));
    setOut('ipOut', resGrid([
      ['Low-Arc Angle $\\theta_1$ (faster)', `${fmt(th1, 4)}°  (t = ${fmt(t1, 4)} s)`, true],
      ['High-Arc Angle $\\theta_2$ (lob)', `${fmt(th2, 4)}°  (t = ${fmt(t2, 4)} s)`, true]
    ]), 'ok');
  }
}

function calcRiverRel() {
  const mode = $('rvMode').value;
  const a = num('rvA'), b = num('rvB');
  if (mode === 'ratio') {
    if (!isNum(a) || a <= 1) { setOut('rvOut', 'Time ratio k = t_up / t_down must be > 1.', 'err'); return; }
    const ratio = (a + 1) / (a - 1);
    const items = [
      ['Speed Ratio $v_{\\text{boat}} / v_{\\text{current}}$', `${fmt(ratio, 5)}  (exact: (${a}+1)/(${a}−1))`, true],
      ['Upstream / Downstream Speeds', `v_up = ${fmt(ratio - 1, 4)}·v₀ | v_down = ${fmt(ratio + 1, 4)}·v₀`]
    ];
    if (isNum(b) && b > 0) items.push([`For $v_0 = ${b}$ m/s → $v_{\\text{boat}}$`, `${fmt(ratio * b, 5)} m/s`, true]);
    setOut('rvOut', resGrid(items), 'ok');
  } else {
    if (!isNum(a) || !isNum(b) || a <= 0 || b < 0) { setOut('rvOut', 'Enter positive craft speed and non-negative cross-flow speed.', 'err'); return; }
    if (b >= a) { setOut('rvOut', 'Cross-flow ≥ craft speed — cannot travel straight across!', 'err'); return; }
    const beta = Math.asin(b / a) * 180 / Math.PI;
    const vNet = Math.sqrt(a * a - b * b);
    setOut('rvOut', resGrid([
      ['Upstream Compensation Angle $\\beta$', `${fmt(beta, 4)}° into the current/wind`, true],
      ['Net Straight-Across Speed $v_{\\text{net}}$', `${fmt(vNet, 5)} m/s`, true]
    ]), 'ok');
  }
}
function presetJune25Q5() {
  $('rvMode').value = 'ratio'; $('rvA').value = '2'; $('rvB').value = '';
  calcRiverRel();
}

function calcVec3D() {
  const parseV = id => {
    const arr = $(id).value.trim().split(/[\s,;]+/).filter(Boolean).map(Number);
    if (arr.length < 2 || arr.length > 3 || !arr.every(isNum)) return null;
    return [arr[0], arr[1], arr.length === 3 ? arr[2] : 0];
  };
  const A = parseV('v3A'), B = parseV('v3B');
  if (!A || !B) { setOut('v3Out', 'Enter 2 or 3 numbers for both A and B (e.g. "2, -1, 3").', 'err'); return; }
  const magA = Math.hypot(A[0], A[1], A[2]), magB = Math.hypot(B[0], B[1], B[2]);
  const dot = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
  const cx = A[1] * B[2] - A[2] * B[1], cy = A[2] * B[0] - A[0] * B[2], cz = A[0] * B[1] - A[1] * B[0];
  const magC = Math.hypot(cx, cy, cz);
  const cosT = (magA > 0 && magB > 0) ? Math.max(-1, Math.min(1, dot / (magA * magB))) : NaN;
  const ang = isNum(cosT) ? Math.acos(cosT) * 180 / Math.PI : NaN;
  setOut('v3Out', resGrid([
    ['Magnitudes $|\\vec{A}|$ / $|\\vec{B}|$', `|A| = ${fmt(magA, 5)} | |B| = ${fmt(magB, 5)}`],
    ['Dot Product $\\vec{A}\\cdot\\vec{B}$', `${fmt(dot, 5)}  (angle θ = ${isNum(ang) ? fmt(ang, 4) + '°' : '—'})`, true],
    ['Cross Product $\\vec{A}\\times\\vec{B}$', `(${fmt(cx, 5)}, ${fmt(cy, 5)}, ${fmt(cz, 5)})`, true],
    ['$|\\vec{A}\\times\\vec{B}|$ (Parallelogram Area)', fmt(magC, 5), true],
    ['$\\vec{A}+\\vec{B}$ / $\\vec{A}-\\vec{B}$', `(${fmt(A[0] + B[0], 4)}, ${fmt(A[1] + B[1], 4)}, ${fmt(A[2] + B[2], 4)}) | (${fmt(A[0] - B[0], 4)}, ${fmt(A[1] - B[1], 4)}, ${fmt(A[2] - B[2], 4)})`],
    ['Scalar Proj of $\\vec{A}$ onto $\\vec{B}$', magB > 0 ? fmt(dot / magB, 5) : '—']
  ]), 'ok');
}

