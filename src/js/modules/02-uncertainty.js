// ---------- MODULE 02: UNCERTAINTY, MULTI-INSTRUMENT, CURVE FIT & DIMENSIONAL ANALYSIS ----------
function calcErrorProp() {
  const expr = $('errExpr').value.trim();
  const lines = $('errVars').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const vars = [];
  let hasUnknownNominal = false;
  for (const l of lines) {
    const m = l.match(/^([a-zA-Z_]\w*)\s*=\s*([^,]*)(?:,\s*(.+))?$/);
    if (!m) { setOut('errOut', `Invalid line: "${l}". Use: name = value, uncertainty (or name = ?, 2%)`, 'err'); return; }
    const valStr = m[2].trim();
    const unknown = (valStr === '' || valStr === '?');
    if (unknown) hasUnknownNominal = true;
    const val = unknown ? 1.0 : evalMath(valStr);
    const uncStr = (m[3] || '0').trim();
    let unc = 0, isPct = false;
    if (uncStr.endsWith('%')) {
      isPct = true;
      const pct = Math.abs(evalMath(uncStr.slice(0, -1).trim()));
      unc = Math.abs(val) * (pct / 100);
    } else {
      unc = Math.abs(evalMath(uncStr));
    }
    vars.push({ name: m[1], val, unc, unknown, isPct });
  }
  const baseScope = {};
  vars.forEach(v => baseScope[v.name] = v.val);
  let f0;
  try { f0 = evalMath(expr, baseScope); } catch (e) { setOut('errOut', `Formula error: ${e.message}`, 'err'); return; }
  if (!isNum(f0)) { setOut('errOut', 'Formula evaluated to non-finite number.', 'err'); return; }

  let sumSq = 0, sumAbs = 0;
  const comps = [];
  for (const v of vars) {
    if (v.unc === 0) { comps.push({ ...v, dfdx: 0, contrib: 0, relContrib: 0 }); continue; }
    const h = Math.max(Math.abs(v.val) * 1e-6, 1e-9);
    const sPlus = { ...baseScope, [v.name]: v.val + h };
    const sMinus = { ...baseScope, [v.name]: v.val - h };
    const dfdx = (evalMath(expr, sPlus) - evalMath(expr, sMinus)) / (2 * h);
    const contrib = Math.abs(dfdx * v.unc);
    const relContrib = f0 !== 0 ? (contrib / Math.abs(f0)) * 100 : 0;
    sumSq += contrib * contrib;
    sumAbs += contrib;
    comps.push({ ...v, dfdx, contrib, relContrib });
  }
  const dInd = Math.sqrt(sumSq);
  const dDep = sumAbs;
  const relInd = f0 !== 0 ? (dInd / Math.abs(f0)) * 100 : 0;
  const relDep = f0 !== 0 ? (dDep / Math.abs(f0)) * 100 : 0;

  let html = '';
  if (hasUnknownNominal) {
    const hasAdd = /[+-]/.test(expr.replace(/[eE][+-]\d+/g, '').replace(/\^\s*[+-]?\d+/g, ''));
    html += `<div class="callout ${hasAdd ? 'trap' : 'ok'}" style="margin-top:0; margin-bottom:10px; font-size:12.5px">
      <strong>Relative-Only Mode (Nominal = 1 for <code>?</code>):</strong> Exact for any multiplicative / quotient / power-law formula (e.g. <code>ρ·l/A</code>, <code>m·v²</code>).${hasAdd ? ' Warning: formula contains + or −, where relative error depends on actual nominal values!' : ''}
    </div>`;
  }

  html += resGrid(hasUnknownNominal ? [
    ['Relative $\\delta f / |f|$ (Independent)', `${fmt(relInd, 4)}%`, true],
    ['Relative $\\delta f / |f|$ (Dependent)', `${fmt(relDep, 4)}%`, true]
  ] : [
    ['Nominal Value $f$', fmt(f0, 7)],
    ['Independent $\\delta f$ (Quadrature)', `${fmt(dInd, 5)} (${fmt(relInd, 3)}%)`, true],
    ['DTU 1-2-3 Rounded (Indep)', formatDTU(f0, dInd), true],
    ['Dependent $\\delta f$ (Worst-case $\\sum|\\cdot|$)', `${fmt(dDep, 5)} (${fmt(relDep, 3)}%)`],
    ['DTU 1-2-3 Rounded (Dep)', formatDTU(f0, dDep)]
  ]);

  html += `<div class="tbl-wrap" style="margin-top:10px"><table class="data-tbl">
    <thead><tr><th>Variable</th><th>Input</th><th>Abs Contrib</th><th>Rel Contrib (%)</th><th>% of Variance</th></tr></thead><tbody>`;
  comps.forEach(c => {
    const pct = sumSq > 0 ? (c.contrib * c.contrib / sumSq) * 100 : 0;
    const inpStr = c.unknown ? `? ± ${fmt(c.unc * 100, 3)}%` : `${fmt(c.val, 5)} ± ${fmt(c.unc, 4)}`;
    html += `<tr class="mono"><td>${c.name}</td><td>${inpStr}</td><td>${c.unknown ? '—' : fmt(c.contrib, 5)}</td><td><strong>${fmt(c.relContrib, 3)}%</strong></td><td>${pct.toFixed(1)}%</td></tr>`;
  });
  html += '</tbody></table></div>';
  setOut('errOut', html, 'ok');
}
function presetErr2025Q4() {
  $('errExpr').value = 'rho * l / A';
  $('errVars').value = 'rho = ?, 1%\nl = ?, 2%\nA = ?, 2%';
  calcErrorProp();
}
function presetErrQ2() {
  $('errExpr').value = '0.5 * (L/t1 + L/t2)';
  $('errVars').value = 'L = 10.00, 0.10\nt1 = 2, 0\nt2 = 5, 0';
  calcErrorProp();
}
function presetErrSlope() {
  $('errExpr').value = 'g_val * sin(theta * pi / 180)';
  $('errVars').value = 'g_val = 9.82, 0.01\ntheta = 30.5, 0.5';
  calcErrorProp();
}
function presetErrArea() {
  $('errExpr').value = 'b * d';
  $('errVars').value = 'b = 0.51, 0.01\nd = 0.52, 0.05';
  calcErrorProp();
}
function presetErrOhm() {
  $('errExpr').value = 'V / I';
  $('errVars').value = 'V = 14.35, 2%\nI = 5.91, 2%';
  calcErrorProp();
}

function calcMultiInst() {
  const lines = $('multiInstData').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const insts = [];
  for (const l of lines) {
    const parts = l.split(':');
    const name = parts.length > 1 ? parts[0].trim() : `Inst ${insts.length + 1}`;
    const vals = (parts.length > 1 ? parts[1] : parts[0]).trim().split(/[\s,;]+/).filter(Boolean).map(Number).filter(isNum);
    if (vals.length < 2) continue;
    const N = vals.length;
    const mean = vals.reduce((a, b) => a + b, 0) / N;
    const s = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (N - 1));
    const sdom = s / Math.sqrt(N);
    insts.push({ name, N, mean, s, sdom });
  }
  if (insts.length < 2) { setOut('multiInstOut', 'Enter at least 2 instruments (each with ≥ 2 readings).', 'err'); return; }
  const trueIn = num('multiInstTrue');
  const refMean = isNum(trueIn) ? trueIn : insts[0].mean;
  const refSdom = isNum(trueIn) ? 0 : insts[0].sdom;
  const refName = isNum(trueIn) ? `True (${trueIn})` : insts[0].name;

  insts.forEach(it => {
    it.bias = Math.abs(it.mean - refMean);
    it.z = (it.sdom > 0 || refSdom > 0) ? it.bias / Math.hypot(it.sdom, refSdom) : 0;
  });

  let html = `<div class="tbl-wrap"><table class="data-tbl">
    <thead><tr><th>Inst</th><th>N</th><th>Mean x̄</th><th>Random (s)</th><th>SDOM</th><th>Sys Bias |Δx̄|</th><th>Z vs ${refName}</th></tr></thead><tbody>`;
  insts.forEach(it => {
    html += `<tr class="mono"><td><strong>${it.name}</strong></td><td>${it.N}</td><td>${fmt(it.mean, 4)}</td><td><strong>${fmt(it.s, 4)}</strong></td><td>${fmt(it.sdom, 4)}</td><td><strong>${fmt(it.bias, 4)}</strong></td><td>${fmt(it.z, 2)}</td></tr>`;
  });
  html += '</tbody></table></div>';

  const byRand = [...insts].sort((a, b) => a.s - b.s);
  const nonRef = isNum(trueIn) ? insts : insts.slice(1);
  const bySys = [...nonRef].sort((a, b) => b.bias - a.bias);
  html += `<div class="callout ok" style="margin-bottom:0; font-size:12.5px">
    <strong>Random Uncertainty (smallest → largest):</strong> ${byRand.map(x => `${x.name} (${fmt(x.s, 3)})`).join(' < ')}<br>
    <strong>Systematic Offset vs ${refName} (largest → smallest):</strong> ${bySys.map(x => `${x.name} (|Δx̄|=${fmt(x.bias, 3)})`).join(' > ')}
  </div>`;
  setOut('multiInstOut', html, 'ok');
}
function preset2025Q5() {
  $('multiInstData').value = 'A: 1.1, 1.2, 1.1, 1.2, 1.0\nB: 1.8, 0.73, 0.42, 1.5, 1.7\nC: 1.05, 2.2, 0.40, 1.25, 0.60, 0.50, 1.7';
  $('multiInstTrue').value = '';
  calcMultiInst();
}

function linReg(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let numS = 0, denX = 0, denY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    numS += (xs[i] - mx) * (ys[i] - my);
    denX += (xs[i] - mx) ** 2;
    denY += (ys[i] - my) ** 2;
    sumX2 += xs[i] * xs[i];
  }
  const m = denX > 0 ? numS / denX : NaN;
  const b = my - m * mx;
  const r2 = (denX > 0 && denY > 0) ? (numS * numS) / (denX * denY) : 1;
  let rss = 0;
  for (let i = 0; i < n; i++) rss += (ys[i] - (m * xs[i] + b)) ** 2;
  const dy = n > 2 ? Math.sqrt(rss / (n - 2)) : NaN;
  const dm = (n > 2 && denX > 0) ? dy / Math.sqrt(denX) : NaN;
  const db = (n > 2 && denX > 0) ? dy * Math.sqrt(sumX2 / (n * denX)) : NaN;
  return { m, b, r2, rss, dy, dm, db, n };
}
function calcCurveFit() {
  const xs = $('fitX').value.trim().split(/[\s,;]+/).filter(Boolean).map(Number).filter(isNum);
  const ys = $('fitY').value.trim().split(/[\s,;]+/).filter(Boolean).map(Number).filter(isNum);
  if (xs.length < 2 || xs.length !== ys.length) { setOut('fitOut', 'x and y must have the same length (≥ 2).', 'err'); return; }
  const lin = linReg(xs, ys);
  if (!isNum(lin.m)) { setOut('fitOut', 'x values cannot all be identical.', 'err'); return; }
  const linSlopeStr = isNum(lin.dm) ? formatDTU(lin.m, lin.dm) : fmt(lin.m, 4);
  const linIntStr = isNum(lin.db) ? formatDTU(lin.b, lin.db) : fmt(lin.b, 4);
  const items = [
    ['Linear Slope $m \\pm \\delta m$', `${linSlopeStr}  (R² = ${fmt(lin.r2, 5)})`],
    ['Linear Intercept $b \\pm \\delta b$', linIntStr]
  ];
  if (isNum(lin.dy)) {
    items.push(['Linear Residual Std $\\delta y$ & RSS', `δy = ${fmt(lin.dy, 4)} (ddof=2) | RSS = ${fmt(lin.rss, 4)}`]);
  }
  if (xs.every(v => v > 0) && ys.every(v => v > 0)) {
    const pwr = linReg(xs.map(Math.log), ys.map(Math.log));
    const A = Math.exp(pwr.b);
    const dA = isNum(pwr.db) ? A * pwr.db : NaN;
    const pStr = isNum(pwr.dm) ? formatDTU(pwr.m, pwr.dm) : fmt(pwr.m, 4);
    const aStr = isNum(dA) ? formatDTU(A, dA) : fmt(A, 4);
    items.unshift(['Power Law $y = A x^p$', `A = ${aStr},  p = ${pStr}  (R² = ${fmt(pwr.r2, 5)})`, true]);
  }
  setOut('fitOut', resGrid(items), 'ok');
}

function calcStats() {
  const arr = $('statData').value.trim().split(/[\s,;]+/).map(Number).filter(isNum);
  if (arr.length < 2) { setOut('statOut', 'Enter at least 2 numeric values.', 'err'); return; }
  const N = arr.length;
  const mean = arr.reduce((a, b) => a + b, 0) / N;
  const s = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / (N - 1));
  const sdom = s / Math.sqrt(N);
  const sys = num('statSys') || 0;
  const tot = Math.hypot(sdom, sys);
  const items = [
    ['Count $N$', `${N}`],
    ['Mean $\\bar{x}$', fmt(mean, 6), true],
    ['Sample Std Dev $s_x$ (ddof=1)', fmt(s, 5)],
    ['SDOM $\\delta\\bar{x} = s_x / \\sqrt{N}$', fmt(sdom, 5), true],
    ['Mean $\\pm$ Total $\\delta$ (DTU 1-2-3)', formatDTU(mean, tot), true]
  ];
  const xnew = num('statNew');
  if (isNum(xnew) && s > 0) {
    const z = Math.abs(xnew - mean) / s;
    const verdict = z < 2 ? 'Good (< 2σ)' : z < 3 ? 'Grey zone (2–3σ)' : 'Outlier (> 3σ)';
    items.push([`Z-score of ${xnew}`, `${fmt(z, 3)} — ${verdict}`]);
  }
  const targetSdom = num('statTargetSdom');
  const freq = num('statFreq');
  if (isNum(targetSdom) && targetSdom > 0 && s > 0) {
    const nReq = Math.ceil((s / targetSdom) ** 2);
    const dtTxt = (isNum(freq) && freq > 0) ? ` (Δt = ${fmt(nReq / freq, 4)} s at ${freq} Hz)` : '';
    items.push(['Required Samples $N_{\\text{req}} = \\lceil(s/\\text{SDOM})^2\\rceil$', `N ≥ ${nReq}${dtTxt}`, true]);
  }
  setOut('statOut', resGrid(items), 'ok');
}

function calcCompare() {
  const a = $('cmpX').value.split(/[,\s]+/).map(Number);
  const b = $('cmpY').value.split(/[,\s]+/).map(Number);
  const w = num('instW');
  const items = [];
  if (a.length >= 2 && b.length >= 2 && isNum(a[0]) && isNum(a[1]) && isNum(b[0]) && isNum(b[1])) {
    const dz = Math.hypot(a[1], b[1]);
    if (dz > 0) {
      const z = Math.abs(a[0] - b[0]) / dz;
      const verdict = z < 2 ? 'GOOD (consistent, z < 2)' : z < 3 ? 'GREY ZONE (2 < z < 3)' : 'REJECT (inconsistent, z > 3)';
      items.push(['Difference $|x - y|$', `${fmt(Math.abs(a[0] - b[0]))} ± ${fmt(dz)}`]);
      items.push(['Standard Score $z$', `${fmt(z, 3)} → ${verdict}`, true]);
    }
  }
  if (isNum(w) && w > 0) {
    const dTri = w / Math.sqrt(24);
    const dRect = w / Math.sqrt(12);
    items.push(['Analog (Triangular) $\\delta = w/\\sqrt{24}$', `${fmt(dTri, 4)} (65% at 1δ | 95% at ±${fmt(1.90 * dTri, 4)} | 100% at ±${fmt(0.5 * w, 4)})`]);
    items.push(['Digital (Uniform) $\\delta = w/\\sqrt{12}$', `${fmt(dRect, 4)} (58% at 1δ | 95% at ±${fmt(1.65 * dRect, 4)} | 100% at ±${fmt(0.5 * w, 4)})`]);
  }
  if (!items.length) { setOut('cmpOut', 'Enter valid x ± δx, y ± δy (with nonzero δ) or positive width w.', 'err'); return; }
  setOut('cmpOut', resGrid(items), 'ok');
}

// Dimensional analysis dictionary [M, L, T, I]
const DIM_DICT = {
  m: [1, 0, 0, 0], M: [1, 0, 0, 0],
  l: [0, 1, 0, 0], L: [0, 1, 0, 0], x: [0, 1, 0, 0], h: [0, 1, 0, 0], r: [0, 1, 0, 0], d: [0, 1, 0, 0], R_len: [0, 1, 0, 0],
  t: [0, 0, 1, 0], T_time: [0, 0, 1, 0],
  v: [0, 1, -1, 0], c: [0, 1, -1, 0],
  a: [0, 1, -2, 0], g: [0, 1, -2, 0],
  F: [1, 1, -2, 0],
  E_en: [1, 2, -2, 0], W: [1, 2, -2, 0], K: [1, 2, -2, 0], U: [1, 2, -2, 0], tau: [1, 2, -2, 0],
  P: [1, 2, -3, 0],
  p: [1, -1, -2, 0], sigma_s: [1, -1, -2, 0],
  rho: [1, -3, 0, 0], A: [0, 2, 0, 0], V_vol: [0, 3, 0, 0],
  k: [1, 0, -2, 0], k_spr: [1, 0, -2, 0], k_lin: [1, 0, -1, 0], D_drag: [1, -1, 0, 0],
  eta: [1, -1, -1, 0], omega: [0, 0, -1, 0], f: [0, 0, -1, 0],
  G: [-1, 3, -2, 0],
  I: [0, 0, 0, 1], q: [0, 0, 1, 1],
  V: [1, 2, -3, -1], emf: [1, 2, -3, -1],
  R: [1, 2, -3, -2], E: [1, 1, -3, -1], B: [1, 0, -2, -1],
  Phi: [1, 2, -2, -1], mu0: [1, 1, -2, -2], eps0: [-1, -3, 4, 2]
};

function parseDimExpr(expr) {
  // Simple recursive descent parser for products/quotients/powers/sqrt of symbols
  let s = expr.replace(/\s+/g, '');
  let pos = 0;
  function parseTerm() {
    let vec = parseFactor();
    while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
      const op = s[pos++];
      const rhs = parseFactor();
      vec = vec.map((v, i) => op === '*' ? v + rhs[i] : v - rhs[i]);
    }
    return vec;
  }
  function parseFactor() {
    let base;
    if (s.startsWith('sqrt(', pos)) {
      pos += 5;
      base = parseTerm().map(v => v * 0.5);
      if (s[pos] === ')') pos++;
    } else if (s[pos] === '(') {
      pos++;
      base = parseTerm();
      if (s[pos] === ')') pos++;
    } else {
      const m = s.slice(pos).match(/^[a-zA-Z0-9_.]+/);
      if (!m) throw new Error(`Unexpected token near "${s.slice(pos)}"`);
      pos += m[0].length;
      if (!isNaN(Number(m[0]))) base = [0, 0, 0, 0];
      else if (DIM_DICT[m[0]]) base = [...DIM_DICT[m[0]]];
      else throw new Error(`Unknown variable "${m[0]}". Try: m, l, h, t, v, g, a, F, P, p, rho, k, k_lin, G, q, I, V, R, E, B`);
    }
    if (s[pos] === '^') {
      pos++;
      const em = s.slice(pos).match(/^[+-]?\d+(?:\.\d+)?/);
      if (!em) throw new Error('Expected numeric exponent after ^');
      pos += em[0].length;
      const p = Number(em[0]);
      base = base.map(v => v * p);
    }
    return base;
  }
  return parseTerm();
}

function fmtDimVec(v) {
  const names = ['M', 'L', 'T', 'I'];
  const parts = [];
  v.forEach((e, i) => {
    if (Math.abs(e) > 1e-9) parts.push(Math.abs(e - 1) < 1e-9 ? names[i] : `${names[i]}^${fmt(e, 3)}`);
  });
  return parts.length ? parts.join(' · ') : 'Dimensionless [1]';
}

function identifyDim(v) {
  const sig = v.map(x => Math.round(x * 100) / 100).join(',');
  const map = {
    '0,0,0,0': 'Dimensionless', '1,0,0,0': 'Mass [kg]', '0,1,0,0': 'Length [m]', '0,0,1,0': 'Time [s]',
    '0,0,-1,0': 'Frequency [Hz / s⁻¹]', '0,1,-1,0': 'Speed / Velocity [m/s]', '0,1,-2,0': 'Acceleration [m/s²]',
    '1,1,-2,0': 'Force [N]', '1,2,-2,0': 'Energy / Work / Torque [J]', '1,2,-3,0': 'Power [W]',
    '1,-1,-2,0': 'Pressure / Stress [Pa]', '1,1,-1,0': 'Momentum [kg·m/s]', '0,0,0,1': 'Current [A]',
    '0,0,1,1': 'Charge [C]', '1,2,-3,-1': 'Voltage / EMF [V]', '1,0,-2,-1': 'Magnetic Field B [T]'
  };
  return map[sig] || 'Derived quantity';
}

function calcDimCheck() {
  try {
    const v = parseDimExpr($('dimExpr').value);
    setOut('dimCheckOut', resGrid([
      ['Dimensions [M, L, T, I]', fmtDimVec(v), true],
      ['Physical Quantity', identifyDim(v), true]
    ]), 'ok');
  } catch (e) { setOut('dimCheckOut', e.message, 'err'); }
}

function solveLinear3(A, b) {
  // Gaussian elimination for n x n (n=2 or 3)
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    if (Math.abs(M[piv][i]) < 1e-12) return null;
    [M[i], M[piv]] = [M[piv], M[i]];
    const d = M[i][i];
    for (let c = i; c <= n; c++) M[i][c] /= d;
    for (let r = 0; r < n; r++) if (r !== i) {
      const f = M[r][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  return M.map(r => r[n]);
}

function calcNaturalScale() {
  const target = $('dimTarget').value.split(',').map(Number);
  const bases = $('dimBases').value.split(/[,\s]+/).filter(Boolean);
  if (bases.length < 2 || bases.length > 3) { setOut('dimScaleOut', 'Enter 2 or 3 base variables (e.g. "v, g" or "m, g, k_lin").', 'err'); return; }
  const cols = bases.map(b => DIM_DICT[b]);
  if (cols.some(c => !c)) { setOut('dimScaleOut', 'Unknown base variable in list.', 'err'); return; }

  // Select active rows matching bases.length
  let sol = null;
  if (bases.length === 3) {
    const A = [[cols[0][0], cols[1][0], cols[2][0]], [cols[0][1], cols[1][1], cols[2][1]], [cols[0][2], cols[1][2], cols[2][2]]];
    sol = solveLinear3(A, target);
  } else {
    // Try all 2-row subsets and verify 3rd row
    const pairs = [[1, 2], [0, 1], [0, 2]];
    for (const [r1, r2] of pairs) {
      const s = solveLinear3([[cols[0][r1], cols[1][r1]], [cols[0][r2], cols[1][r2]]], [target[r1], target[r2]]);
      if (s) {
        const r3 = 3 - r1 - r2;
        if (Math.abs(cols[0][r3] * s[0] + cols[1][r3] * s[1] - target[r3]) < 1e-9) { sol = s; break; }
      }
    }
  }
  if (!sol) { setOut('dimScaleOut', 'Target dimension cannot be formed uniquely from these base variables.', 'err'); return; }
  const expr = bases.map((b, i) => Math.abs(sol[i]) < 1e-9 ? '' : (Math.abs(sol[i] - 1) < 1e-9 ? b : `${b}^(${fmt(sol[i], 3)})`)).filter(Boolean).join(' · ') || '1';
  setOut('dimScaleOut', resGrid([['Natural Scale Expression', expr, true]]), 'ok');
}

