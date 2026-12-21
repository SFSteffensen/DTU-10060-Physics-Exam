// ---------- MODULE 02: UNCERTAINTY, MULTI-INSTRUMENT, CURVE FIT & DIMENSIONAL ANALYSIS ----------
// "value, unc" / "value; unc" / "value ± unc". A comma glued between digits ("1,5") is a decimal comma
// when another separator is present; on its own it could also mean value 1, unc 5, so it is refused.
function splitValUnc(rhs) {
  const cut = re => {
    const out = [];
    let depth = 0, from = 0;
    for (let i = 0; i < rhs.length; i++) {
      if (rhs[i] === '(') depth++;
      else if (rhs[i] === ')') depth--;
      else if (!depth) {
        re.lastIndex = i;
        const m = re.exec(rhs);
        if (m) { out.push(rhs.slice(from, i)); from = i + m[0].length; i = from - 1; }
      }
    }
    out.push(rhs.slice(from));
    return out;
  };
  let parts = cut(/±|\+\/?-|;/y);
  if (parts.length === 1) parts = cut(/,(?=\s)|(?<!\d),|,(?!\d)/y);
  if (parts.length === 1) {
    const glued = cut(/,/y);
    if (glued.length === 2 && rhs.includes('.')) parts = glued;
    else if (glued.length > 1) return { err: 'is the comma a decimal comma or the separator? Write a decimal point (1.5) or "value, uncertainty" with a space after the comma.' };
  }
  return parts.length > 2 ? { err: 'too many separators. Use: name = value, uncertainty' } : parts;
}

function calcErrorProp() {
  const expr = $('errExpr').value.trim();
  const lines = $('errVars').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const vars = [];
  let hasUnknownNominal = false;
  for (const line of lines) {
    const m = line.match(/^([a-zA-Z_]\w*)\s*=\s*(.*)$/);
    if (!m) { setOut('errOut', `Invalid line: "${line}". Use: name = value, uncertainty (or name = ?, 2%)`, 'err'); return; }
    const parts = splitValUnc(m[2]);
    if (parts.err) { setOut('errOut', `"${line}": ${parts.err}`, 'err'); return; }
    const l = line;
    const valStr = parts[0].trim();
    const unknown = (valStr === '' || valStr === '?');
    if (unknown) hasUnknownNominal = true;
    const uncStr = (parts[1] || '0').trim();
    let val, unc = 0, isPct = false;
    try {
      val = unknown ? 1.0 : evalMath(valStr);
      if (uncStr.endsWith('%')) {
        isPct = true;
        const pct = Math.abs(evalMath(uncStr.slice(0, -1).trim()));
        unc = Math.abs(val) * (pct / 100);
      } else {
        unc = Math.abs(evalMath(uncStr));
      }
    } catch (_) { setOut('errOut', `Could not read "${l}". Use: name = value, uncertainty`, 'err'); return; }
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
    // Step relative to the value (1e-9 m must work); the uncertainty sets the scale when the value is 0
    const av = Math.abs(v.val);
    const h = av ? Math.max(Math.min(av * 1e-6, v.unc * 1e-3), av * 1e-9) : v.unc * 1e-3;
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

  if (/(?<![\w.])e(?!\w)/.test(expr) && !vars.some(v => v.name === 'e')) {
    html += '<div class="callout trap" style="margin-top:0; margin-bottom:10px; font-size:12.5px"><code>e</code> in the formula is the elementary charge 1.602e-19 C. For Euler\'s number write <code>exp(-t)</code>, not <code>e^(-t)</code>.</div>';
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
const ERR_TEMPLATES = {
  throw_time:    { expr: '(v0 + sqrt(v0^2 + 2*g*h)) / g', vars: 'h = 1.60, 0.05\nv0 = 4.20, 0.05\ng = 9.82, 0.01' },
  freefall_time: { expr: 'sqrt(2*h / g)',                  vars: 'h = 2.00, 0.02\ng = 9.82, 0.01' },
  proj_range:    { expr: 'v0^2 * sin(2*th*pi/180) / g',    vars: 'v0 = 15.0, 0.3\nth = 45.0, 1.0\ng = 9.82, 0.01' },
  pendulum_T:    { expr: '2*pi*sqrt(L / g)',               vars: 'L = 1.00, 0.01\ng = 9.82, 0.01' },
  pendulum_g:    { expr: '4*pi^2*L / T^2',                 vars: 'L = 1.00, 0.005\nT = 2.005, 0.010' },
  kinetic_E:     { expr: '0.5 * m * v^2',                  vars: 'm = 2.00, 0.05\nv = 5.00, 0.10' },
  centripetal:   { expr: 'v^2 / r',                        vars: 'v = 10.0, 0.2\nr = 2.50, 0.05' },
  incline_a:     { expr: 'g * sin(th*pi/180)',             vars: 'g = 9.82, 0.01\nth = 30.0, 0.5' },
  dens_cyl:      { expr: 'm / (pi * r^2 * h)',             vars: 'm = 0.250, 0.002\nr = 0.020, 0.0005\nh = 0.080, 0.001' },
  dens_sph:      { expr: 'm / ((4/3) * pi * r^3)',         vars: 'm = 0.500, 0.005\nr = 0.025, 0.0005' },
  ideal_p:       { expr: 'n * R * T / V',                  vars: 'n = 1.00, 0.01\nR = 8.31446, 0\nT = 300.0, 1.0\nV = 0.025, 0.0005' },
  cond_P:        { expr: 'k * A * (Th - Tc) / d',          vars: 'k = 50.2, 0.5\nA = 0.007854, 0.0002\nTh = 150, 1\nTc = 25, 0.5\nd = 0.020, 0.001' },
  orbit_v:       { expr: 'sqrt(G * M / r)',                vars: 'G = 6.6743e-11, 0\nM = 5.972e24, 0.01e24\nr = 6.771e6, 0.01e6' },
  wire_R:        { expr: 'rho * l / A',                    vars: 'rho = ?, 1%\nl = ?, 2%\nA = ?, 2%' },
  ohm_P:         { expr: 'V^2 / R',                        vars: 'V = 12.0, 0.1\nR = 100, 2' },
  vel_sel:       { expr: 'E / v',                          vars: 'E = 1.129e5, 0.01e5\nv = 1.959e5, 0.02e5' }
};
function applyErrTemplate() {
  const key = $('errTpl')?.value;
  const tpl = ERR_TEMPLATES[key];
  if (!tpl) return;
  $('errExpr').value = tpl.expr;
  $('errVars').value = tpl.vars;
  calcErrorProp();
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
    let s = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (N - 1));
    if (s <= 1e-12 * Math.abs(mean)) s = 0;   // identical readings: rounding noise is not scatter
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
    if (it.bias <= 1e-12 * Math.abs(refMean)) it.bias = 0;
    // No scatter at all but different means: the offset exceeds any random error
    it.z = (it.sdom > 0 || refSdom > 0) ? it.bias / Math.hypot(it.sdom, refSdom) : it.bias > 0 ? Infinity : 0;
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
  // Verdict per instrument against the reference. An offset larger than the reference's scatter is what
  // comparing means picks up (Dec 2025 Q5 key); z says whether the data actually support it.
  const ref = insts[0];
  html += '<div class="callout" style="margin:8px 0 0; font-size:12.5px">' + nonRef.map(it => {
    const d = it.mean - refMean, sig = it.z >= 2;
    const rand = isNum(trueIn) ? '' : `random error ${it.s > ref.s ? 'larger' : it.s < ref.s ? 'smaller' : 'equal'} than ${ref.name} (s = ${fmt(it.s, 3)} vs ${fmt(ref.s, 3)}); `;
    const big = !isNum(trueIn) && Math.abs(d) > ref.s;
    const verdict = it.z === Infinity ? 'systematic offset (the readings show no scatter at all, so z is unbounded; check the instrument resolution)'
      : sig ? 'systematic offset, statistically significant'
      : big ? `counts as a systematic offset when means are compared (larger than ${ref.name}'s scatter), but not statistically significant`
      : 'no clear systematic offset (not statistically significant)';
    return `<strong>${it.name}:</strong> ${rand}mean offset ${d > 0 ? '+' : ''}${fmt(d, 3)}: ${verdict} (z = ${fmt(it.z, 2)}).`;
  }).join('<br>') + '</div>';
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
  const linRes = xs.map((x, i) => ys[i] - (lin.m * x + lin.b));
  let pwrData = null;
  if (xs.every(v => v > 0) && ys.every(v => v > 0)) {
    const pwr = linReg(xs.map(Math.log), ys.map(Math.log));
    const A = Math.exp(pwr.b);
    const dA = isNum(pwr.db) ? A * pwr.db : NaN;
    const pStr = isNum(pwr.dm) ? formatDTU(pwr.m, pwr.dm) : fmt(pwr.m, 4);
    const aStr = isNum(dA) ? formatDTU(A, dA) : fmt(A, 4);
    items.unshift(['Power Law $y = A x^p$', `A = ${aStr},  p = ${pStr}  (R² = ${fmt(pwr.r2, 5)})`, true]);
    const pwrFit = xs.map(x => A * Math.pow(x, pwr.m));
    pwrData = { A, p: pwr.m, fit: pwrFit, res: ys.map((y, i) => y - pwrFit[i]) };
  }

  // Residual sign-change / curvature check for linear fit (L4 Slides 22-28)
  const order = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b]);
  const sortedLinRes = order.map(i => linRes[i]);
  let signChanges = 0;
  for (let k = 1; k < sortedLinRes.length; k++) {
    if (sortedLinRes[k] * sortedLinRes[k - 1] < 0) signChanges++;
  }
  let curvNote = '';
  if (xs.length >= 4) {
    const r0 = sortedLinRes[0], rn = sortedLinRes[sortedLinRes.length - 1];
    const rMid = sortedLinRes[Math.floor(sortedLinRes.length / 2)];
    if (r0 * rn > 0 && r0 * rMid < 0 && signChanges <= 2) {
      curvNote = `<div class="callout trap" style="margin:10px 0 0; font-size:12px"><strong>Systematic Curvature Detected (Linear Fit):</strong> Only ${signChanges} residual sign change(s) with both endpoints opposite the middle — linear model misses curvature! Compare with Power Law residuals below.</div>`;
    }
  }

  let tbl = `<div class="tbl-wrap" style="margin-top:10px; max-height:200px; overflow-y:auto"><table class="data-tbl">
    <thead><tr><th>$i$</th><th>$x_i$</th><th>$y_i$</th><th>Lin $f(x_i)$</th><th>Lin $r_i = y_i - f$</th>${pwrData ? '<th>Pwr $f(x_i)$</th><th>Pwr $r_i$</th>' : ''}</tr></thead><tbody>`;
  order.forEach((idx, row) => {
    const fx = lin.m * xs[idx] + lin.b;
    tbl += `<tr class="mono"><td>${row + 1}</td><td>${fmt(xs[idx], 4)}</td><td>${fmt(ys[idx], 4)}</td><td>${fmt(fx, 4)}</td><td><strong>${fmt(linRes[idx], 3)}</strong></td>${pwrData ? `<td>${fmt(pwrData.fit[idx], 4)}</td><td>${fmt(pwrData.res[idx], 3)}</td>` : ''}</tr>`;
  });
  tbl += '</tbody></table></div>';
  setOut('fitOut', resGrid(items) + curvNote + tbl, 'ok');

  const plotSeries = [{
    name: 'Linear residual rᵢ',
    pts: order.map(i => [xs[i], linRes[i]]),
    labels: order.map(i => [xs[i], linRes[i], ''])
  }];
  if (pwrData) {
    plotSeries.push({
      name: 'Power residual rᵢ',
      pts: order.map(i => [xs[i], pwrData.res[i]]),
      dashed: true
    });
  }
  drawPlot('fitResCanvas', plotSeries, { xlabel: 'x', ylabel: 'Residual rᵢ = yᵢ − f(xᵢ)' });
}

function calcStats() {
  const arr = $('statData').value.trim().split(/[\s,;]+/).map(Number).filter(isNum);
  const sum = ['statMean', 'statS', 'statN'].map(num);
  const summary = sum.some(isNum);
  let [mean, s, N] = sum;
  if (summary) {
    if (!(isNum(mean) && s >= 0 && Number.isInteger(N) && N >= 2)) { setOut('statOut', 'For summary input give mean, s ≥ 0 and a whole number N ≥ 2 (all three).', 'err'); return; }
  } else {
    if (arr.length < 2) { setOut('statOut', 'Enter at least 2 numeric values.', 'err'); return; }
    N = arr.length;
    mean = arr.reduce((a, b) => a + b, 0) / N;
    s = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / (N - 1));
  }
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
    const nReq = Math.max(1, Math.ceil((s / targetSdom) ** 2 * (1 - 1e-9)));   // 49.000000000000014 is 49
    const dtTxt = (isNum(freq) && freq > 0) ? ` (Δt = ${fmt(nReq / freq, 4)} s at ${freq} Hz)` : '';
    items.push(['Required Samples $N_{\\text{req}} = \\lceil(s/\\text{SDOM})^2\\rceil$', `N ≥ ${nReq}${dtTxt}`, true]);
  }
  if (summary) items.push(['Note', 'Summary mean, $s$, $N$ used; the data list is ignored']);
  setOut('statOut', resGrid(items), 'ok');
}

function calcCompare() {
  const mode = $('cmpMode')?.value || 'two';
  const a = $('cmpX').value.trim().split(/[,\s]+/).filter(Boolean).map(Number);
  const b = $('cmpY').value.trim().split(/[,\s]+/).filter(Boolean).map(Number);
  const w = num('instW');
  const items = [];
  let extraWarn = '';
  const verdictFor = zAbs => zAbs < 2 ? 'GOOD (consistent, |z| < 2)' : zAbs < 3 ? 'GREY ZONE (2 ≤ |z| < 3)' : 'REJECT (inconsistent, |z| ≥ 3)';

  if (mode === 'ref') {
    if (a.length >= 2 && b.length >= 1 && isNum(a[0]) && isNum(a[1]) && isNum(b[0])) {
      if (a[1] <= 0) {
        setOut('cmpOut', 'Measurement uncertainty δx_meas must be strictly positive (> 0).', 'err');
        return;
      }
      const xMeas = a[0], dxMeas = a[1], xRef = b[0];
      const diff = xMeas - xRef;
      const stdScore = diff / dxMeas;
      const pyScore = -stdScore;
      const signStr = stdScore > 0 ? '+' : '';
      const pySignStr = pyScore > 0 ? '+' : '';
      items.push(['Signed Residual $(x_{\\text{meas}} - x_{\\text{ref}})$', `${diff > 0 ? '+' : ''}${fmt(diff, 5)} (± ${fmt(dxMeas, 4)})`]);
      items.push(['Signed $\\text{std\\_score} = (x_{\\text{meas}} - x_{\\text{ref}})/\\delta x$', `${signStr}${fmt(stdScore, 4)} → ${verdictFor(Math.abs(stdScore))}`, true]);
      items.push(['Python ufloat.std_score(ref) [flipped!]', `${pySignStr}${fmt(pyScore, 4)} — $(\\text{ref} - x_{\\text{meas}})/\\delta x$`]);
      extraWarn = `<div class="callout trap" style="margin:10px 0 0; font-size:12px"><strong>Sign Convention Warning (L4 Slide 10):</strong> DTU defines <code>std_score = (x_meas − x_ref) / δx_meas = ${signStr}${fmt(stdScore, 4)}</code>. Python's <code>uncertainties.ufloat.std_score(ref)</code> returns the <strong>opposite sign</strong> <code>(ref − x_meas) / δx_meas = ${pySignStr}${fmt(pyScore, 4)}</code>!${b.length >= 2 && isNum(b[1]) && b[1] > 0 ? ' <em>(Note: $\\delta y$ ignored in single-vs-ref mode.)</em>' : ''}</div>`;
    }
  } else if (a.length >= 2 && b.length >= 2 && isNum(a[0]) && isNum(a[1]) && isNum(b[0]) && isNum(b[1])) {
    if (a[1] < 0 || b[1] < 0) {
      setOut('cmpOut', 'Uncertainties δx and δy must be non-negative.', 'err');
      return;
    }
    const dz = Math.hypot(a[1], b[1]);
    if (dz > 0) {
      const z = Math.abs(a[0] - b[0]) / dz;
      items.push(['Difference $|x - y|$', `${fmt(Math.abs(a[0] - b[0]))} ± ${fmt(dz)}`]);
      items.push(['Standard Score $z$', `${fmt(z, 3)} → ${verdictFor(z)}`, true]);
      if (b[1] === 0 && a[1] > 0) {
        const sSigned = (a[0] - b[0]) / a[1];
        const sSign = sSigned > 0 ? '+' : '';
        items.push(['Signed $\\text{std\\_score} = (x_{\\text{meas}} - x_{\\text{ref}})/\\delta x$', `${sSign}${fmt(sSigned, 4)}`]);
        extraWarn = `<div class="callout trap" style="margin:10px 0 0; font-size:12px"><strong>Exact Reference Detected ($\\delta y = 0$):</strong> DTU signed <code>std_score = ${sSign}${fmt(sSigned, 4)}</code>. Python <code>ufloat.std_score(ref)</code> returns the opposite sign <code>${-sSigned > 0 ? '+' : ''}${fmt(-sSigned, 4)}</code> (L4 Slide 10).</div>`;
      }
    }
  }
  if (isNum(w) && w > 0) {
    const dTri = w / Math.sqrt(24);
    const dRect = w / Math.sqrt(12);
    items.push(['Analog (Triangular) $\\delta = w/\\sqrt{24}$', `${fmt(dTri, 4)} (65% at 1δ | 95% at ±${fmt(1.90 * dTri, 4)} | 100% at ±${fmt(0.5 * w, 4)})`]);
    items.push(['Digital (Uniform) $\\delta = w/\\sqrt{12}$', `${fmt(dRect, 4)} (58% at 1δ | 95% at ±${fmt(1.65 * dRect, 4)} | 100% at ±${fmt(0.5 * w, 4)})`]);
  }
  if (!items.length) { setOut('cmpOut', 'Enter valid x ± δx, y ± δy (or x_ref in ref mode) or positive width w.', 'err'); return; }
  setOut('cmpOut', resGrid(items) + extraWarn, 'ok');
}

// Dimensional analysis dictionary [M, L, T, I]
const DIM_DICT = {
  m: [1, 0, 0, 0], M: [1, 0, 0, 0],
  l: [0, 1, 0, 0], L: [0, 1, 0, 0], x: [0, 1, 0, 0], h: [0, 1, 0, 0], r: [0, 1, 0, 0], d: [0, 1, 0, 0], R_len: [0, 1, 0, 0],
  t: [0, 0, 1, 0], T: [0, 0, 1, 0], T_time: [0, 0, 1, 0],
  v: [0, 1, -1, 0], c: [0, 1, -1, 0],
  a: [0, 1, -2, 0], g: [0, 1, -2, 0],
  F: [1, 1, -2, 0],
  E_en: [1, 2, -2, 0], W: [1, 2, -2, 0], K: [1, 2, -2, 0], U: [1, 2, -2, 0], tau: [1, 2, -2, 0],
  P: [1, 2, -3, 0],
  p: [1, -1, -2, 0], sigma_s: [1, -1, -2, 0],
  p_mom: [1, 1, -1, 0],
  I_moi: [1, 2, 0, 0],
  L_ang: [1, 2, -1, 0],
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
  // Simple recursive descent parser for sums/products/quotients/powers/sqrt of symbols
  let s = expr.replace(/\s+/g, '');
  let pos = 0;
  // Every term of a + or - must have the same dimensions
  function parseSum() {
    if (s[pos] === '+' || s[pos] === '-') pos++;
    const from = pos, vec = parseTerm(), first = s.slice(from, pos);
    while (s[pos] === '+' || s[pos] === '-') {
      const at = ++pos, rhs = parseTerm();
      if (rhs.some((v, i) => Math.abs(v - vec[i]) > 1e-9)) {
        throw new Error(`Inconsistent sum: "${first}" is ${fmtDimVec(vec)}, but "${s.slice(at, pos)}" is ${fmtDimVec(rhs)}. Terms added or subtracted must have the same dimensions.`);
      }
    }
    return vec;
  }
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
      base = parseSum().map(v => v * 0.5);
      if (s[pos] === ')') pos++;
    } else if (s[pos] === '(') {
      pos++;
      base = parseSum();
      if (s[pos] === ')') pos++;
    } else {
      // a number (also 1e-3) first, else a symbol
      const m = s.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])|^[a-zA-Z0-9_.]+/);
      if (!m) throw new Error(`Unexpected token near "${s.slice(pos)}"`);
      pos += m[0].length;
      if (!isNaN(Number(m[0]))) base = [0, 0, 0, 0];
      else if (DIM_DICT[m[0]]) base = [...DIM_DICT[m[0]]];
      else throw new Error(`Unknown variable "${m[0]}". Try: m, l, R_len, t, T, v, g, F, E_en, p, p_mom, I_moi, L_ang, V_vol, rho, k, k_lin, G, q, I, V, R, E, B, mu0, eps0`);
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
  const out = parseSum();
  if (pos < s.length) throw new Error(`Unexpected token near "${s.slice(pos)}"`);
  return out;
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
    '1,-1,-2,0': 'Pressure / Stress [Pa]', '1,1,-1,0': 'Momentum [kg·m/s]', '1,2,0,0': 'Moment of Inertia [kg·m²]',
    '1,2,-1,0': 'Angular Momentum [kg·m²/s]', '0,2,0,0': 'Area [m²]', '0,3,0,0': 'Volume [m³]',
    '1,-3,0,0': 'Density [kg/m³]', '0,0,0,1': 'Current [A]', '0,0,1,1': 'Charge [C]',
    '1,2,-3,-1': 'Voltage / EMF [V]', '1,2,-3,-2': 'Resistance [Ω]', '1,1,-3,-1': 'Electric Field E [V/m]',
    '1,0,-2,-1': 'Magnetic Field B [T]', '1,2,-2,-1': 'Magnetic Flux Φ [Wb]'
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

function rowSubsets(n, k) {
  const out = [];
  const rec = (start, cur) => {
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = start; i <= n - (k - cur.length); i++) {
      cur.push(i);
      rec(i + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

function calcNaturalScale() {
  const target = $('dimTarget').value.split(',').map(Number);
  while (target.length < 4) target.push(0);
  const bases = $('dimBases').value.split(/[,\s]+/).filter(Boolean);
  if (bases.length < 2 || bases.length > 4) { setOut('dimScaleOut', 'Enter 2, 3, or 4 base variables (e.g. "v, g", "m, g, k_lin", or "mu0, I, r").', 'err'); return; }
  const cols = bases.map(b => DIM_DICT[b]);
  if (cols.some(c => !c)) {
    const bad = bases.filter(b => !DIM_DICT[b]).join(', ');
    setOut('dimScaleOut', `Unknown base variable(s): ${bad}. Try aliases like I_moi, p_mom, L_ang, R_len, E_en, V_vol, T, mu0, eps0.`, 'err');
    return;
  }

  const dimNames = ['M', 'L', 'T', 'I'];
  const res = solveNaturalScale(target, cols);
  // Every base-dimension scale these variables can form, so "time OR length" questions show all answers at once
  const others = [['Mass', [1, 0, 0, 0]], ['Length', [0, 1, 0, 0]], ['Time', [0, 0, 1, 0]], ['Current', [0, 0, 0, 1]]]
    .map(([name, dim]) => ({ name, dim, r: solveNaturalScale(dim, cols) }))
    .filter(o => o.r && !o.dim.every((x, i) => x === target[i]));
  const otherRows = others.map(o => [`Natural ${o.name} scale [${dimNames[o.dim.indexOf(1)]}]`, `$${scaleTex(bases, o.r.sol)}$ &nbsp;<span style="color:var(--ink-muted)">(${scaleAscii(bases, o.r.sol)})</span>`, true]);
  if (!res) {
    const msg = 'Target dimension cannot be formed uniquely from these base variables in [M, L, T, I].';
    if (otherRows.length) setOut('dimScaleOut', `<div style="margin-bottom:8px">${msg}</div>` + resGrid(otherRows), 'err');
    else setOut('dimScaleOut', msg, 'err');
    return;
  }
  const { sol, usedRows } = res;
  const expStr = bases.map((b, i) => `${b}: ${fmt(sol[i], 3)}`).join(', ');
  const rowStr = usedRows.map(r => dimNames[r]).join(', ');
  setOut('dimScaleOut', resGrid([
    ['Natural Scale Expression', `$${scaleTex(bases, sol)}$ &nbsp;<span style="color:var(--ink-muted)">(${scaleAscii(bases, sol)})</span>`, true],
    ['Exponents & Basis Rows', `${expStr}  (rows: [${rowStr}])`],
    ...otherRows
  ]), 'ok');
}

// Solve Π base_j^{x_j} = target in [M, L, T, I]: try every k-row subset, then verify ALL 4 rows
function solveNaturalScale(target, cols) {
  for (const rows of rowSubsets(4, cols.length)) {
    const A = rows.map(r => cols.map(c => c[r]));
    const b = rows.map(r => target[r]);
    const s = solveLinear3(A, b);
    if (!s) continue;
    let ok = true;
    for (let r = 0; r < 4; r++) {
      let lhs = 0;
      for (let j = 0; j < cols.length; j++) lhs += cols[j][r] * s[j];
      if (Math.abs(lhs - target[r]) > 1e-9) { ok = false; break; }
    }
    if (ok) return { sol: s, usedRows: rows };
  }
  return null;
}

// v^2 · g^-1 -> "v^(2) · g^(-1)" (plain) and "\frac{v^{2}}{g}" (KaTeX)
function scaleAscii(bases, sol) {
  return bases.map((b, i) => Math.abs(sol[i]) < 1e-9 ? '' : (Math.abs(sol[i] - 1) < 1e-9 ? b : `${b}^(${fmt(sol[i], 3)})`)).filter(Boolean).join(' · ') || '1';
}
function scaleTex(bases, sol) {
  const sym = b => b.replace(/^([A-Za-z]+)_([A-Za-z0-9]+)$/, (_, s, sub) => `${s}_{\\text{${sub}}}`)
    .replace(/^(mu|eps|rho|tau|omega|eta|sigma|Phi)(0?)/, (_, g, z) => `\\${g === 'eps' ? 'varepsilon' : g}${z ? '_0' : ''}`);
  const pw = (b, e) => {
    const a = Math.abs(e);
    if (Math.abs(a - 1) < 1e-9) return sym(b);
    if (Math.abs(a - 0.5) < 1e-9) return `\\sqrt{${sym(b)}}`;
    const frac = [2, 3, 4].map(d => [Math.round(a * d), d]).find(([n, d]) => Math.abs(n / d - a) < 1e-9 && n % d !== 0);
    return `${sym(b)}^{${frac ? `${frac[0]}/${frac[1]}` : fmt(a, 3)}}`;
  };
  const num = [], den = [];
  bases.forEach((b, i) => { if (Math.abs(sol[i]) > 1e-9) (sol[i] > 0 ? num : den).push(pw(b, sol[i])); });
  const n = num.join(' ') || '1';
  return den.length ? `\\dfrac{${n}}{${den.join(' ')}}` : n;
}

