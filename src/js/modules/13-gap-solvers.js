// ---------- Gap solvers: first law, flux change, derivatives, accelerate-brake, swinging / pivoted bodies, two cables ----------
// Each *Solve function is pure (SI numbers in, numbers or {err} out); the calc* functions below it do the DOM.
const GS_RAD = Math.PI / 180;
const gsSame = (a, b) => Math.abs(a - b) <= 2e-3 * Math.max(Math.abs(a), Math.abs(b), 1e-9);
const gsErr = (id, msg) => setOut(id, msg, 'err');
const gsSel = (id) => parseFloat($(id).value);
const gsNote = s => `<div class="f-note">${s}</div>`;
const gsSet = vals => Object.entries(vals).forEach(([id, v]) => { $(id).value = v; });

// ----- First law / ideal-gas process -----
// o: {proc, d, cv, n, T1, p1, V1, M (kg/mol), vrms, Q, W, dU, dT, T2, r (=V2/V1), V2, p2}; blanks are NaN
function flSolve(o) {
  const has = isNum, R = PHYS.R, out = {};
  if (o.proc === 'general' || o.proc === 'cycle') {
    let { Q, W } = o, dU = o.proc === 'cycle' ? 0 : o.dU;
    if (o.proc === 'cycle' && has(o.dU) && o.dU !== 0) return { err: 'Over a full cycle $\\Delta U=0$.' };
    const given = [Q, W, dU].filter(has).length;
    if (given < 2) return { err: o.proc === 'cycle' ? 'Give $Q$ or $W$ (net, per cycle).' : 'Give any two of $Q$, $W$, $\\Delta U$.' };
    if (!has(Q)) Q = dU + W; else if (!has(W)) W = Q - dU; else if (!has(dU)) dU = Q - W;
    if (!gsSame(Q - W, dU)) return { err: 'Inconsistent: $\\Delta U \\ne Q - W$.' };
    return { Q, W, dU };
  }
  const cv = has(o.cv) ? o.cv : o.d / 2 * R;
  if (!(cv > 0)) return { err: '$C_V$ must be positive.' };
  const gam = 1 + R / cv;
  let { n, T1, p1, V1 } = o;
  for (const [x, name] of [[n, 'n'], [T1, 'T_1'], [p1, 'p_1'], [V1, 'V_1'], [o.V2, 'V_2'], [o.T2, 'T_2'], [o.p2, 'p_2'], [o.r, 'V_2/V_1']]) {
    if (has(x) && x <= 0) return { err: tex(name) + ' must be positive (absolute temperature in K).' };
  }
  if (has(T1) && has(o.vrms) && o.M > 0 && Math.abs(o.M * o.vrms ** 2 / (3 * R * T1) - 1) > 0.01) return { err: `Inconsistent: this $v_{rms}$ needs $T_1=$ ${fmt(o.M * o.vrms ** 2 / (3 * R))} K.` };
  if (!has(T1) && has(o.vrms) && has(o.M) && o.M > 0) T1 = o.M * o.vrms ** 2 / (3 * R);
  if (!has(T1) && has(p1) && has(V1) && has(n)) T1 = p1 * V1 / (n * R);
  if (!has(n) && has(p1) && has(V1) && has(T1)) n = p1 * V1 / (R * T1);
  if (!has(V1) && has(n) && has(T1) && has(p1)) V1 = n * R * T1 / p1;
  if (!has(p1) && has(n) && has(T1) && has(V1)) p1 = n * R * T1 / V1;
  const A = has(p1) && has(V1) ? p1 * V1 : (has(n) && has(T1) ? n * R * T1 : NaN); // p1V1 = nRT1
  if (has(A) && has(n) && has(T1) && !gsSame(A, n * R * T1)) return { err: 'Inconsistent: $p_1V_1\\ne nRT_1$.' };
  const r = has(o.r) ? o.r : (has(o.V2) && has(V1) ? o.V2 / V1 : NaN);
  if (has(o.r) && has(o.V2) && has(V1) && !gsSame(o.r, o.V2 / V1)) return { err: 'Inconsistent $V_2$ and $V_2/V_1$.' };
  const s = has(o.p2) && has(p1) ? o.p2 / p1 : NaN;
  const iso = o.proc === 'isothermal';
  // x = ln(V2/V1) for isothermal, otherwise x = n·ΔT (mol·K)
  const c = [], missing = [];
  const add = (given, value, need) => { if (!has(given)) return; if (has(value)) c.push(value); else missing.push(need); };
  if (iso) {
    if (has(o.dU) && o.dU !== 0) return { err: 'Isothermal: $\\Delta U=0$.' };
    if (has(o.dT) && o.dT !== 0) return { err: 'Isothermal: $\\Delta T=0$.' };
    if (has(o.T2) && has(T1) && !gsSame(o.T2, T1)) return { err: 'Isothermal: $T_2=T_1$.' };
    add(o.Q, o.Q / A, '$nRT_1$'); add(o.W, o.W / A, '$nRT_1$');
    add(o.r, Math.log(r), 'V_1'); add(o.V2, Math.log(r), '$V_1$');
    add(o.p2, -Math.log(s), '$p_1$');
    if (!c.length) return { err: missing.length ? `Isothermal: also give ${missing[0]} (from $n,T_1$ or $p_1,V_1$).` : 'Isothermal: give $Q$, $W$, $V_2/V_1$, $V_2$ or $p_2$.' };
  } else {
    const p = o.proc, nT1 = A / R;
    if (p === 'isochoric') {
      if (has(o.W) && o.W !== 0) return { err: 'Isochoric: $W=0$.' };
      if (has(r) && !gsSame(r, 1)) return { err: 'Isochoric: $V_2=V_1$.' };
      add(o.Q, o.Q / cv);
      add(o.p2, (s - 1) * nT1, '$p_1$ and $n,T_1$');
    } else if (p === 'isobaric') {
      if (has(s) && !gsSame(s, 1)) return { err: 'Isobaric: $p_2=p_1$.' };
      add(o.Q, o.Q / (cv + R));
      add(o.W, o.W / R);
      add(o.r, (r - 1) * nT1, '$n,T_1$ (or $p_1,V_1$)'); add(o.V2, (r - 1) * nT1, '$V_1$ (or $p_1$ with $n,T_1$)');
    } else {
      if (has(o.Q) && o.Q !== 0) return { err: 'Adiabatic: $Q=0$.' };
      add(o.W, -o.W / cv);
      const fromR = (r ** (1 - gam) - 1) * nT1;
      add(o.r, fromR, '$n,T_1$'); add(o.V2, fromR, '$n,T_1$ and $V_1$');
      add(o.p2, (s ** ((gam - 1) / gam) - 1) * nT1, '$n,T_1$ and $p_1$');
    }
    add(o.dU, o.dU / cv);
    add(o.dT, n * o.dT, '$n$');
    add(o.T2, n * (o.T2 - T1), '$n$ and $T_1$');
    if (!c.length) return { err: missing.length ? `Also give ${missing[0]}.` : 'Give one of $Q$, $W$, $\\Delta U$, $\\Delta T$, $T_2$, $V_2/V_1$, $V_2$, $p_2$.' };
  }
  const x = c[0];
  if (c.some(y => !gsSame(x, y))) return { err: 'The given changes contradict each other for this process.' };
  Object.assign(out, { n, T1, p1, V1, cv, gam });
  if (iso) {
    out.r = Math.exp(x); out.dT = 0; out.dU = 0; out.T2 = T1;
    out.W = has(A) ? A * x : NaN; out.Q = out.W;
    out.p2 = p1 / out.r; out.dS = out.W / T1;
  } else {
    out.dT = x / n; out.dU = cv * x; out.T2 = T1 + out.dT;
    if (has(out.T2) && out.T2 <= 0) return { err: 'That change would give $T_2\\le 0$ K.' };
    const q = A / R; // n·T1
    const t = 1 + x / q; // T2/T1
    if (has(t) && t <= 0) return { err: 'That change would give $T_2\\le 0$ K.' };
    if (o.proc === 'isochoric') { out.Q = out.dU; out.W = 0; out.r = 1; out.p2 = p1 * t; out.dS = n * cv * Math.log(t); }
    if (o.proc === 'isobaric') { out.Q = (cv + R) * x; out.W = R * x; out.r = t; out.p2 = p1; out.dS = n * (cv + R) * Math.log(t); }
    if (o.proc === 'adiabatic') { out.Q = 0; out.W = -out.dU; out.r = t ** (-cv / R); out.p2 = p1 * t ** (gam / (gam - 1)); out.dS = 0; }
  }
  out.V2 = V1 * out.r;
  if (has(o.M) && o.M > 0 && has(out.T2)) { out.vrms1 = Math.sqrt(3 * R * T1 / o.M); out.vrms2 = Math.sqrt(3 * R * out.T2 / o.M); }
  return out;
}

const FL_IDS = ['flN', 'flT1', 'flP1', 'flV1', 'flM', 'flVrms', 'flQ', 'flW', 'flDU', 'flDT', 'flT2', 'flR', 'flV2', 'flP2', 'flCv'];
function calcFirstLaw() {
  const general = $('flProc').value === 'general' || $('flProc').value === 'cycle';
  $('flGas').style.display = general ? 'none' : '';
  const e = gsSel('flEu'), off = $('flTu').value === 'C' ? 273.15 : 0, pk = gsSel('flPu'), vk = gsSel('flVu');
  const res = flSolve({
    proc: $('flProc').value, d: gsSel('flD'), cv: num('flCv'), n: num('flN'), T1: num('flT1') + off, p1: num('flP1') * pk, V1: num('flV1') * vk,
    M: num('flM') * 1e-3, vrms: num('flVrms'), Q: num('flQ') * e, W: num('flW') * e, dU: num('flDU') * e, dT: num('flDT'),
    T2: num('flT2') + off, r: num('flR'), V2: num('flV2') * vk, p2: num('flP2') * pk,
  });
  if (res.err) return gsErr('flOut', res.err);
  const rows = [
    ['Heat into gas $Q$', `${fmt(res.Q)} J`, true],
    ['Work BY gas $W$', `${fmt(res.W)} J`, true],
    ['Internal energy $\\Delta U = Q - W$', `${fmt(res.dU)} J`, true],
  ];
  const opt = (label, v, unit, hi) => { if (isNum(v)) rows.push([label, `${fmt(v)} ${unit}`, hi]); };
  if (!general) {
    opt('$\\Delta T$', res.dT, 'K');
    opt('$T_1$', res.T1 - off, off ? '°C' : 'K');
    opt('$T_2$', res.T2 - off, off ? '°C' : 'K', true);
    opt('$V_2/V_1$', res.r, '');
    opt('$V_1$', res.V1, 'm³'); opt('$V_2$', res.V2, 'm³');
    opt('$p_1$', res.p1, 'Pa'); opt('$p_2$', res.p2, 'Pa');
    opt('$n$', res.n, 'mol');
    opt('$\\Delta S$ of gas', res.dS, 'J/K');
    opt('$v_{rms,1}$', res.vrms1, 'm/s'); opt('$v_{rms,2}$', res.vrms2, 'm/s', true);
  }
  const unused = general && FL_IDS.some(id => !['flQ', 'flW', 'flDU', 'flCv'].includes(id) && isNum(num(id)));
  const notes = (unused ? gsNote('Only $Q$, $W$ and $\\Delta U$ are used here. Pick the process to use the temperatures, pressures and volumes.') : '') +
    (!general && isNum(num('flCv')) ? gsNote('Your own $C_V$ is used instead of the one for the chosen gas.') : '');
  setOut('flOut', resGrid(rows) + notes + gsNote('Course sign convention: $\\Delta U=Q-W$, $Q\\gt 0$ into the gas, $W\\gt 0$ done BY the gas. Ideal gas, quasi-static.'), 'ok');
}
function presetFl(v) {
  clearInputs(FL_IDS);
  $('flEu').value = '1'; $('flTu').value = 'K';
  gsSet(v);
  calcFirstLaw();
}

// ----- Flux change and average emf -----
// o: {N, R, dt, B1, A1, th1, B2, A2, th2}
function flxSolve(o) {
  const N = isNum(o.N) ? o.N : 1;
  if (!(N > 0)) return { err: 'Number of turns $N$ must be positive.' };
  if (![o.B1, o.B2, o.A1, o.A2, o.th1, o.th2].every(isNum)) return { err: 'Enter $B$, area and angle both before and after.' };
  if (o.A1 < 0 || o.A2 < 0) return { err: 'Areas and lengths cannot be negative.' };
  if (isNum(o.dt) && o.dt <= 0) return { err: '$\\Delta t$ must be positive.' };
  if (isNum(o.R) && o.R <= 0) return { err: '$R$ must be positive.' };
  const flux = (B, A, th) => { const v = B * A * Math.cos(th * GS_RAD); return Math.abs(v) < 1e-12 * Math.abs(B * A) ? 0 : v; };
  const Phi1 = flux(o.B1, o.A1, o.th1), Phi2 = flux(o.B2, o.A2, o.th2), dPhi = Phi2 - Phi1;
  const emf = -N * dPhi / o.dt;
  return { N, Phi1, Phi2, dPhi, emf, I: emf / o.R, Q: N * Math.abs(dPhi) / o.R };
}
function calcFluxChange() {
  const bk = gsSel('flxBu'), shape = $('flxShape').value, lk = shape === 'area' ? gsSel('flxAu') : gsSel('flxLu');
  const area = id => { const x = num(id); return x < 0 ? -1 : shape === 'area' ? x * lk : shape === 'square' ? (x * lk) ** 2 : Math.PI * (x * lk) ** 2; };
  $('flxAu').style.display = shape === 'area' ? '' : 'none';
  $('flxLu').style.display = shape === 'area' ? 'none' : '';
  const what = { area: 'Area', square: 'Square side', circle: 'Circle radius' }[shape];
  $('flxS1L').textContent = `${what} before`; $('flxS2L').textContent = `${what} after`;
  const res = flxSolve({ N: num('flxN'), R: num('flxR'), dt: num('flxDt') * gsSel('flxTu'), B1: num('flxB1') * bk, B2: num('flxB2') * bk, A1: area('flxS1'), A2: area('flxS2'), th1: num('flxTh1'), th2: num('flxTh2') });
  if (res.err) return gsErr('flxOut', res.err);
  const dir = res.dPhi === 0 ? 'No change in flux → no induced current (on average).'
    : `Flux along $\\hat n$ ${res.dPhi > 0 ? 'increases' : 'decreases'}, so the induced current opposes it: its own $\\vec B$ inside the loop points along $${res.dPhi > 0 ? '-' : '+'}\\hat n$, i.e. ${res.dPhi > 0 ? 'clockwise' : 'counterclockwise'} seen from the side $\\hat n$ points to.`;
  const rows = [
    ['Flux per turn $\\Phi_1 \\to \\Phi_2$', `${fmt(res.Phi1)} → ${fmt(res.Phi2)} Wb`],
    ['$\\Delta\\Phi = \\Phi_2-\\Phi_1$', `${fmt(res.dPhi)} Wb`],
  ];
  if (isNum(res.emf)) rows.push(['Average emf $\\bar\\varepsilon=-N\\Delta\\Phi/\\Delta t$', `${fmt(res.emf)} V`, true]);
  else rows.push(['Average emf', 'give $\\Delta t$']);
  if (isNum(res.I)) rows.push(['Average current $\\bar I=\\bar\\varepsilon/R$', `${fmt(res.I)} A`, true]);
  if (isNum(res.Q)) rows.push(['Charge moved $Q=N|\\Delta\\Phi|/R$', `${fmt(res.Q)} C`, true]);
  setOut('flxOut', resGrid(rows) + `<div>${dir}</div>` + gsNote('$\\theta$ = angle between $\\vec B$ and the loop normal $\\hat n$ (fixed to the loop; $0^\\circ$ = field straight through). Positive emf drives current counterclockwise about $\\hat n$. $Q$ is independent of $\\Delta t$.'), 'ok');
}
function presetFlx(kind) {
  gsSet({ flxN: 100, flxR: 10, flxDt: 0.2, flxTu: '1', flxBu: '1', flxShape: 'square', flxLu: '0.01', flxB1: 0.5, flxB2: 0.5, flxS1: 10, flxS2: 10, flxTh1: 0, flxTh2: 0 });
  if (kind === 'flip') $('flxTh2').value = 180;
  else if (kind === 'pull') $('flxB2').value = 0;
  else $('flxTh2').value = 90;
  calcFluxChange();
}

// ----- Derivatives of a given function -----
// 5-point stencils on steps from 0.1·max(1,|t|) down to about 1e-11 of it. An estimate is trusted only if every finer
// step agrees with it within that step's round-off: coarse steps that alias a fast oscillation agree only with each other.
function dfDeriv(f, t, order) {
  const scale = Math.max(1, Math.abs(t));
  // Round-off of f itself, measured from 6th differences on a tiny grid (argument rounding, large offsets)
  let p = Array.from({ length: 9 }, (_, i) => f(t + (i - 4) * 1e-11 * scale));
  for (let m = 0; m < 6; m++) p = p.slice(1).map((y, i) => y - p[i]);
  const noise = Math.sqrt(p.reduce((s, y) => s + y * y, 0) / p.length / 924);
  const D = [], N = [];
  // Floor for steps so small that rounded samples come out identical: the size of f around t, at the coarsest step
  const near = [-1, -0.5, 0, 0.5, 1].map(i => Math.abs(f(t + i * 0.1 * scale))).filter(Number.isFinite);
  const floor = 2.3e-16 * Math.max(0, ...near);
  for (let k = 0; k < 34; k++) {
    const h = (t + 0.1 * scale / 2 ** k) - t;
    const a = f(t - 2 * h), b = f(t - h), c = f(t), d = f(t + h), e = f(t + 2 * h);
    D.push(order === 1 ? (a - 8 * b + 8 * d - e) / (12 * h) : (-a + 16 * b - 30 * c + 16 * d - e) / (12 * h * h));
    const jitter = 2.3e-16 * Math.abs(t * (d - b) / (2 * h)); // t ± h is itself rounded
    const r = Math.max(noise || 0, floor, jitter || 0, 2.3e-16 * Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d), Math.abs(e)));
    N.push(order === 1 ? 1.5 * r / h : 5.4 * r / (h * h));
  }
  let best = NaN, err = Infinity;
  for (let k = 0; k < D.length - 1; k++) {
    const e = Math.abs(D[k] - D[k + 1]) + N[k];
    if (!(e < err)) continue;
    if (D.every((y, j) => j <= k || !Number.isFinite(y) || Math.abs(y - D[k]) <= 32 * N[j] + 4 * e)) { err = e; best = D[k]; }
  }
  if (Math.abs(best) <= 10 * err && Math.abs(best) < 1e-6 * Math.max(1, Math.abs(f(t)))) return 0;
  return Number(best.toPrecision(10));
}

// Times in [a, b] where f' = 0
function dfStationary(f, a, b) {
  const h = (b - a) * 1e-6;
  const d = t => (f(t + h) - f(t - h)) / (2 * h);
  const n = 2000, roots = [];
  let t0 = a, d0 = d(a), zeros = d0 === 0 ? 1 : 0, dPrev = NaN;
  // Close to a real zero the slope is small; at a pole or a kink it is not
  const small = (x, ref) => Math.max(Math.abs(d(x - 20 * h)), Math.abs(d(x + 20 * h))) <= 0.5 * ref;
  // d() is blind to a pole it straddles evenly (1/t at x = ±h): a much finer slope there is huge, at a real zero it is not
  const pole = x => {
    const y = f(x), k = h / 100, gap = (b - a) / n;
    const near = [-gap, -gap / 3, gap / 3, gap].map(o => Math.abs(d(x + o))).filter(Number.isFinite);
    return !Number.isFinite(y) || Math.abs(f(x + k) - f(x - k)) / (2 * k) > 0.5 * Math.max(0, ...near) + 1e-13 * Math.abs(y) / k;
  };
  if (d0 === 0) roots.push(a);
  for (let i = 1; i <= n; i++) {
    const t1 = a + (b - a) * i / n, d1 = d(t1);
    if (d1 === 0) { zeros++; roots.push(t1); }
    else if (d0 !== 0 && (d0 < 0) !== (d1 < 0)) {
      let lo = t0, hi = t1;
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if ((d(m) < 0) === (d0 < 0)) lo = m; else hi = m; }
      const x = (lo + hi) / 2;
      if (small(x, Math.max(Math.abs(d0), Math.abs(d1)))) roots.push(x);
    } else if (d0 !== 0 && dPrev !== 0 && Math.abs(d0) < Math.abs(dPrev) && Math.abs(d0) < Math.abs(d1) && (dPrev < 0) === (d1 < 0)) {
      // f' touches zero without changing sign (t^3 at t = 0)
      let lo = t0 - (b - a) / n, hi = t1;
      for (let k = 0; k < 80; k++) { const p = lo + (hi - lo) / 3, q = hi - (hi - lo) / 3; if (Math.abs(d(p)) < Math.abs(d(q))) hi = q; else lo = p; }
      const x = (lo + hi) / 2;
      if (Math.abs(d(x)) <= 1e-4 * Math.min(Math.abs(dPrev), Math.abs(d1))) roots.push(x);
    }
    t0 = t1; dPrev = d0; d0 = d1;
  }
  return zeros > n / 2 ? null : roots.filter(x => !pole(x)).map(x => Math.abs(x) < 1e-9 * (b - a) ? 0 : Number(x.toPrecision(8)));
}

// Here e is Euler's number, not the elementary charge of the scratchpad
const dfFunc = expr => t => Number(evalMath(expr, { t, e: Math.E }));

function calcDeriv() {
  const kind = $('dfKind').value, expr = $('dfF').value.trim(), t = num('dfT');
  if (!expr || !isNum(t)) return gsErr('dfOut', 'Enter $f(t)$ and the value of $t$.');
  const f = dfFunc(expr), ey = $('dfY').value.trim(), g = ey ? dfFunc(ey) : null;
  let v, v1, v2;
  try { v = f(t); v1 = dfDeriv(f, t, 1); v2 = dfDeriv(f, t, 2); if (g) g(t); }
  catch (_) { return gsErr('dfOut', 'Could not read the expression. Write every product with <code>*</code> and powers with <code>^</code>, e.g. <code>4*t^3 - 2*sin(3*t)</code>.'); }
  if (![v, v1, v2].every(isNum)) return gsErr('dfOut', '$f$ or a derivative is undefined at this $t$.');
  const L = { f: ['f(t)', "f'(t)", "f''(t)"], x: ['x(t)', 'v=\\dot x', 'a=\\ddot x'], theta: ['\\theta(t)', '\\omega=\\dot\\theta', '\\alpha=\\ddot\\theta'], phi: ['\\Phi(t)', "\\Phi'(t)", "\\Phi''(t)"] }[kind];
  const rows = [[tex(L[0]), fmt(v)], [tex(L[1]), fmt(v1), true], [tex(L[2]), fmt(v2), true]];
  if (kind === 'theta') {
    const R = num('dfR');
    if (isNum(R) && R >= 0) {
      const at = R * v2, ac = R * v1 * v1;
      rows.push(['$v=\\omega R$', `${fmt(R * v1)} m/s`], ['$a_t=\\alpha R$', `${fmt(at)} m/s²`], ['$a_c=\\omega^2 R$', `${fmt(ac)} m/s²`], ['$|a|$', `${fmt(Math.hypot(at, ac))} m/s²`, true]);
    }
  }
  if (kind === 'phi') {
    const N = isNum(num('dfN')) ? num('dfN') : 1;
    rows.push([`emf $\\varepsilon=-N\\,d\\Phi/dt$ ($N=$ ${fmt(N)})`, `${fmt(-N * v1)} V`, true]);
  }
  if (g && kind === 'x') {
    const y1 = dfDeriv(g, t, 1), y2 = dfDeriv(g, t, 2);
    rows.push(['$y(t)$, $v_y$, $a_y$', `${fmt(g(t))}, ${fmt(y1)}, ${fmt(y2)}`], ['Speed $\\sqrt{v_x^2+v_y^2}$', fmt(Math.hypot(v1, y1)), true], ['$|a|=\\sqrt{a_x^2+a_y^2}$', fmt(Math.hypot(v2, y2)), true]);
  }
  const a = num('dfTa'), b = num('dfTb');
  if (isNum(a) && isNum(b) && b > a) {
    const z = dfStationary(f, a, b);
    rows.push([`Times with $f'=0$ in [${fmt(a)}, ${fmt(b)}]`, z === null ? "f' = 0 everywhere" : (z.length ? z.slice(0, 8).map(x => `t = ${fmt(x)} (f = ${fmt(f(x))})`).join('; ') + (z.length > 8 ? '; …' : '') : 'none')]);
  }
  $('dfRField').style.display = kind === 'theta' ? '' : 'none';
  $('dfNField').style.display = kind === 'phi' ? '' : 'none';
  $('dfYField').style.display = kind === 'x' ? '' : 'none';
  setOut('dfOut', resGrid(rows) + gsNote('Numerical derivatives. Trig arguments are in radians; units follow from your $f$ and $t$ in s.'), 'ok');
}
function presetDf(v) { clearInputs(['dfF', 'dfY', 'dfR', 'dfN', 'dfTa', 'dfTb']); gsSet(v); calcDeriv(); }

// ----- Accelerate from rest, then brake to rest -----
function abSolve(a1, a2, known, val) {
  if (!(a1 > 0 && a2 > 0 && val > 0)) return { err: 'Enter positive $a_1$, $a_2$ (braking magnitude) and the known value.' };
  const s = 1 / a1 + 1 / a2;
  const v = known === 'T' ? val / s : known === 'D' ? Math.sqrt(2 * val / s) : val;
  const t1 = v / a1, t2 = v / a2, d1 = v * t1 / 2, d2 = v * t2 / 2;
  return { v, t1, t2, T: t1 + t2, d1, d2, D: d1 + d2, k: a2 / a1 };
}
function calcAccelBrake() {
  const r = abSolve(num('abA1'), num('abA2'), $('abKnown').value, num('abVal'));
  $('abValL').textContent = { T: 'Total time (s)', D: 'Total distance (m)', v: 'Max speed (m/s)' }[$('abKnown').value];
  if (r.err) return gsErr('abOut', r.err);
  const k = r.k;
  setOut('abOut', resGrid([
    ['Max speed $v_{max}$', `${fmt(r.v)} m/s`, true],
    ['Times $t_1$ / $t_2$', `${fmt(r.t1)} s / ${fmt(r.t2)} s`],
    ['Total time $T$', `${fmt(r.T)} s`],
    ['Distances $d_1$ / $d_2$', `${fmt(r.d1)} m / ${fmt(r.d2)} m`],
    ['Total distance $d$', `${fmt(r.D)} m`, true],
    [`Symbolic, $a_2=k a_1$ with $k=$ ${fmt(k)}`, `$t_1=\\frac{k}{k+1}T=$ ${fmt(k / (k + 1))} $T$, $v_{max}=$ ${fmt(k / (k + 1))} $a_1T$, $d=\\frac{k}{2(k+1)}a_1T^2=$ ${fmt(k / (2 * (k + 1)))} $a_1T^2$`, true],
  ]) + gsNote('Starts and ends at rest; both accelerations constant; no coasting phase.'), 'ok');
}
function presetAb() { gsSet({ abA1: 1, abA2: 2, abKnown: 'T', abVal: 3 }); calcAccelBrake(); }

// ----- Swinging rigid body: speed, angular acceleration and pivot force -----
// o: {I, M, d, ref: 'down'|'up', mode: 'h'|'th', val, th (deg, optional)}
function swgSolve(o) {
  const { I, M, d, val } = o, g = PHYS.g;
  if (!(M > 0 && d > 0 && I > 0)) return { err: 'Enter positive $M$, pivot–CM distance $d$ and inertia $I$.' };
  if (I < M * d * d * (1 - 1e-9)) return { err: '$I$ about the pivot cannot be smaller than $Md^2$.' };
  const s = o.ref === 'up' ? 1 : -1; // CM height relative to the pivot: y = s·d·cos θ
  let y0;
  if (o.mode === 'h') {
    if (!(val >= 0 && val <= 2 * d * (1 + 1e-9))) return { err: 'Release height $h$ above the lowest CM position must be between 0 and $2d$.' };
    y0 = -d + val;
  } else {
    if (!isNum(val)) return { err: 'Enter the release angle.' };
    y0 = s * d * Math.cos(val * GS_RAD);
  }
  const wb = Math.sqrt(2 * M * g * (y0 + d) / I);
  const res = { wb, vcm: wb * d, Fb: M * g + M * wb * wb * d, h: y0 + d, I };
  if (isNum(o.th)) {
    const th = o.th * GS_RAD, y = s * d * Math.cos(th);
    if (y > y0 + 1e-9 * d) res.unreached = true;
    else {
      const w2 = Math.max(0, 2 * M * g * (y0 - y) / I);
      const alpha = s * M * g * d * Math.sin(th) / I; // positive = increasing θ
      // CM at (d sin θ, s·d cos θ); Newton: F_pivot = M a_cm + M g ŷ
      const ax = d * (alpha * Math.cos(th) - w2 * Math.sin(th));
      const ay = -s * d * (alpha * Math.sin(th) + w2 * Math.cos(th));
      Object.assign(res, { w: Math.sqrt(w2), alpha, Fx: M * ax, Fy: M * (ay + g) });
    }
  }
  return res;
}
// body presets: I about the pivot and pivot–CM distance
function swgBody(kind, M, L, d, I) {
  if (kind === 'rodEnd') return { d: L / 2, I: M * L * L / 3 };
  if (kind === 'rod') return { d, I: M * L * L / 12 + M * d * d };
  if (kind === 'disk') return { d: L, I: 1.5 * M * L * L };
  if (kind === 'point') return { d: L, I: M * L * L };
  return { d, I };
}
function calcSwing() {
  const kind = $('swgBody').value, M = num('swgM');
  const show = (id, on) => { $(id).style.display = on ? '' : 'none'; };
  show('swgLField', kind !== 'custom'); show('swgDField', kind === 'custom' || kind === 'rod'); show('swgIField', kind === 'custom');
  $('swgLL').textContent = kind === 'disk' ? 'Disk radius R (m)' : 'Length L (m)';
  $('swgValL').textContent = $('swgMode').value === 'h' ? 'Release height h of CM (m)' : 'Release angle θ₀ (°)';
  const { d, I } = swgBody(kind, M, num('swgL'), num('swgD'), num('swgI'));
  const ref = $('swgRef').value, th = num('swgTh');
  const r = swgSolve({ I, M, d, ref, mode: $('swgMode').value, val: num('swgVal'), th });
  if (r.err) return gsErr('swgOut', r.err);
  const rows = [
    ['$I$ about pivot / $d$', `${fmt(r.I)} kg·m² / ${fmt(d)} m`],
    ['$\\omega$ at bottom $=\\sqrt{2Mgh/I}$', `${fmt(r.wb)} rad/s`, true],
    ['$v_{cm}=\\omega d$ at bottom', `${fmt(r.vcm)} m/s`],
    ['Pivot force at bottom $Mg+M\\omega^2 d$ (up)', `${fmt(r.Fb)} N = ${fmt(r.Fb / (M * PHYS.g))} Mg`, true],
  ];
  if (r.unreached) rows.push([`At $\\theta=$ ${fmt(th)}°`, 'not reached: higher than the release point']);
  else if (r.alpha !== undefined) {
    rows.push([`At $\\theta=$ ${fmt(th)}°: $\\omega$`, `${fmt(r.w)} rad/s`]);
    rows.push(['$\\alpha=' + (ref === 'up' ? '+' : '-') + '\\dfrac{Mgd}{I}\\sin\\theta$', `${fmt(r.alpha)} rad/s²`, true]);
    rows.push(['Pivot force $F_x$ / $F_y$', `${fmt(r.Fx)} N / ${fmt(r.Fy)} N`, true]);
    rows.push(['$|F_{pivot}|$', `${fmt(Math.hypot(r.Fx, r.Fy))} N`]);
  }
  const conv = ref === 'up' ? '$\\theta$ from the upward vertical, so $\\alpha\\propto+\\sin\\theta$ (falls away from upright).' : '$\\theta$ from hanging straight down, so $\\alpha\\propto-\\sin\\theta$ (restoring).';
  setOut('swgOut', resGrid(rows) + gsNote(`Frictionless pivot, released from rest. ${conv} Positive $\\alpha$ = increasing $\\theta$; $F_x$ positive toward the side of positive $\\theta$, $F_y$ up; force ON the body.`), 'ok');
}
function presetSwg(v) { gsSet({ swgBody: 'custom', swgRef: 'down', swgMode: 'h', swgTh: '', swgL: 1, ...v }); calcSwing(); }

// ----- Rigid rod on an off-centre pivot with an applied force -----
// Rod from end A to end B; angles from +x, counter-clockwise. a, b = distance of pivot / force point from A.
function rodSolve(o) {
  const { L, m, a, b, F } = o, g = PHYS.g;
  if (!(L > 0 && m > 0)) return { err: 'Enter positive length and mass.' };
  if (!(a >= 0 && a <= L && b >= 0 && b <= L)) return { err: 'Pivot and force point must lie on the rod: $0\\le a,b\\le L$.' };
  if (![F, o.beta, o.gam].every(isNum)) return { err: 'Enter the force, its direction and the rod angle.' };
  const w = isNum(o.w) ? o.w : 0;
  const ux = Math.cos(o.beta * GS_RAD), uy = Math.sin(o.beta * GS_RAD);
  const Fx = F * Math.cos(o.gam * GS_RAD), Fy = F * Math.sin(o.gam * GS_RAD);
  const d = L / 2 - a, rx = d * ux, ry = d * uy;
  const I = m * L * L / 12 + m * d * d;
  const tauF = (b - a) * (ux * Fy - uy * Fx), tauG = -rx * m * g;
  const alpha = (tauF + tauG) / I;
  const ax = -alpha * ry - w * w * rx, ay = alpha * rx - w * w * ry;
  const Px = m * ax - Fx, Py = m * ay - Fy + m * g;
  return { I, d, tauF, tauG, alpha, Px: Math.abs(Px) < 1e-10 ? 0 : Px, Py };
}
function calcRodPivot() {
  const r = rodSolve({ L: num('rodL'), m: num('rodM'), a: num('rodA'), b: num('rodB'), F: num('rodF'), gam: num('rodGam'), beta: num('rodBeta'), w: num('rodW') });
  if (r.err) return gsErr('rodOut', r.err);
  setOut('rodOut', resGrid([
    ['$I=\\frac1{12}mL^2+md^2$', `${fmt(r.I)} kg·m² (d = ${fmt(Math.abs(r.d))} m)`],
    ['Torque of $F$ / of gravity about pivot', `${fmt(r.tauF)} / ${fmt(r.tauG)} N·m`],
    ['$\\alpha=\\sum\\tau/I$ (+ = counter-clockwise)', `${fmt(r.alpha)} rad/s²`, true],
    ['Pivot force $N_x$ / $N_y$', `${fmt(r.Px)} N / ${fmt(r.Py)} N`, true],
    ['Pivot force $|N|$', `${fmt(Math.hypot(r.Px, r.Py))} N`],
  ]) + gsNote('Thin uniform rod in a vertical plane. The pivot is the only other contact (a second support has let go) and can push in any direction: a smooth knife edge would need friction for this force.'), 'ok');
}
// e26_13 slides 25–26: end A raised, pivot Q at L/4, end P lower; rod drops L/4 over 3L/4 → sin = 1/3
function presetRod() { gsSet({ rodL: 2, rodM: 8, rodA: 0.5, rodB: 0, rodF: 100, rodGam: -90, rodBeta: -19.4712, rodW: '' }); calcRodPivot(); }

// ----- Weight on two cables / rod held by a horizontal force -----
function tcbSolve(m, th1, th2) {
  if (!(m > 0)) return { err: 'Enter a positive mass.' };
  if (!(th1 >= 0 && th1 < 180 && th2 >= 0 && th2 < 180)) return { err: 'Angles from the horizontal must be between 0° and 180°.' };
  const s = Math.sin((th1 + th2) * GS_RAD);
  if (!(s > 1e-9)) return { err: 'The cables cannot hold the weight: at least one must pull upward and they must not be parallel.' };
  const clean = x => Math.abs(x) < 1e-9 * m * PHYS.g ? 0 : x;
  const T1 = clean(m * PHYS.g * Math.cos(th2 * GS_RAD) / s), T2 = clean(m * PHYS.g * Math.cos(th1 * GS_RAD) / s);
  if (T1 < 0 || T2 < 0) return { err: 'This geometry needs a cable to push: check which side each cable is on.' };
  return { T1, T2 };
}
function rodHoldSolve(m, th, L, d) {
  if (!(m > 0 && L > 0 && d > 0 && d <= L)) return { err: 'Enter positive $m$, $L$ and $0\\lt d\\le L$.' };
  if (!(th >= 0 && th < 90)) return { err: 'Angle from the vertical must be in $[0^\\circ,90^\\circ)$.' };
  const F = m * PHYS.g * (L / 2) * Math.tan(th * GS_RAD) / d;
  return { F, Hx: F, Hy: m * PHYS.g };
}
function calcCables() {
  const rod = $('tcbMode').value === 'rod';
  $('tcbCableFields').style.display = rod ? 'none' : '';
  $('tcbRodFields').style.display = rod ? '' : 'none';
  const m = num('tcbM');
  if (rod) {
    if (!isNum(num('tcbL')) && isNum(num('tcbD'))) return gsErr('tcbOut', 'Enter the rod length $L$: the force depends on $d/L$.');
    const L = isNum(num('tcbL')) ? num('tcbL') : 1, d = isNum(num('tcbD')) ? num('tcbD') : L;
    const r = rodHoldSolve(m, num('tcbTh'), L, d);
    if (r.err) return gsErr('tcbOut', r.err);
    setOut('tcbOut', resGrid([
      ['Horizontal force $F=mg\\,\\dfrac{L}{2d}\\tan\\theta$', `${fmt(r.F)} N = ${fmt(r.F / (m * PHYS.g))} mg`, true],
      ['Hinge: horizontal (opposite $F$) / vertical (up)', `${fmt(r.Hx)} N / ${fmt(r.Hy)} N`],
      ['Hinge force $|H|$', `${fmt(Math.hypot(r.Hx, r.Hy))} N`],
    ]) + gsNote('Uniform rod on a frictionless hinge at its lower end, $\\theta$ from the vertical, horizontal force at distance $d$ from the hinge.'), 'ok');
    return;
  }
  const r = tcbSolve(m, num('tcbTh1'), num('tcbTh2'));
  if (r.err) return gsErr('tcbOut', r.err);
  setOut('tcbOut', resGrid([
    ['$T_1=\\dfrac{mg\\cos\\theta_2}{\\sin(\\theta_1+\\theta_2)}$', `${fmt(r.T1)} N`, true],
    ['$T_2=\\dfrac{mg\\cos\\theta_1}{\\sin(\\theta_1+\\theta_2)}$', `${fmt(r.T2)} N`, true],
    ['Weight $mg$', `${fmt(m * PHYS.g)} N`],
  ]) + gsNote('Massless cables on opposite sides of the weight, angles measured from the horizontal. Equal angles: $T=mg/(2\\sin\\theta)$.'), 'ok');
}
function presetTcb(v) { gsSet(v); calcCables(); }
