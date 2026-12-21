// ---------- SOLVE-ANY: one table, leave exactly one field blank ----------
const SA_UNITS = {
  len: [['m', 1], ['cm', 1e-2], ['mm', 1e-3], ['μm', 1e-6], ['nm', 1e-9], ['km', 1e3]],
  area: [['m²', 1], ['cm²', 1e-4], ['mm²', 1e-6]],
  vol: [['m³', 1], ['L', 1e-3], ['cm³', 1e-6]],
  B: [['T', 1], ['mT', 1e-3], ['μT', 1e-6]],
  q: [['C', 1], ['mC', 1e-3], ['μC', 1e-6], ['nC', 1e-9], ['e', PHYS.e]],
  I: [['A', 1], ['mA', 1e-3]],
  volt: [['V', 1], ['mV', 1e-3], ['kV', 1e3]],
  mass: [['kg', 1], ['g', 1e-3], ['u', PHYS.u]],
  v: [['m/s', 1], ['km/s', 1e3], ['km/h', 1 / 3.6]],
  temp: [['K', 1], ['°C', 1, 273.15]],
  force: [['N', 1], ['mN', 1e-3], ['kN', 1e3]],
  time: [['s', 1], ['ms', 1e-3]],
  press: [['Pa', 1], ['kPa', 1e3], ['bar', 1e5], ['atm', 101325]],
  mod: [['Pa', 1], ['MPa', 1e6], ['GPa', 1e9]],
  energy: [['J', 1], ['eV', PHYS.e], ['MeV', 1e6 * PHYS.e]],
  omega: [['rad/s', 1], ['rpm', Math.PI / 30]],
  freq: [['Hz', 1], ['kHz', 1e3], ['MHz', 1e6]],
};

// Variable: [key, TeX symbol, unit (SA_UNITS key or fixed text), example (null = the blank one), domain, example unit]
// domain: '+' magnitude (≥ 0, default), '±' any sign, 'a' angle 0–180°, 'c' angle 0–360°
const saF = (id, topic, name, tex, vars, expr, note) => ({ id, topic, name, tex, vars, expr, note });
const SA_RAD = Math.PI / 180;
// Exact zeros: cos 90° is 6e-17 in floating point, which would "solve" F = W/(d cos θ) with 2e17 N
const saSin = deg => deg % 180 === 0 ? 0 : Math.sin(deg * SA_RAD);
const saCos = deg => Math.abs(deg % 180) === 90 ? 0 : Math.cos(deg * SA_RAD);
const SOLVE_ANY = [
  saF('wireR', 'Circuits', 'Wire resistance R = ρL/A', 'R=\\rho L/A', [['R', 'R', 'Ω', null], ['rho', '\\rho', 'Ω·m', 1.7e-8], ['L', 'L', 'len', 10], ['A', 'A', 'area', 1, '+', 'mm²']], v => v.rho * v.L / v.A),
  saF('wireRd', 'Circuits', 'Wire resistance from diameter d', 'R=4\\rho L/(\\pi d^2)', [['R', 'R', 'Ω', 0.5], ['rho', '\\rho', 'Ω·m', 1.7e-8], ['L', 'L', 'len', null], ['d', 'd', 'len', 1, '+', 'mm']], v => 4 * v.rho * v.L / (Math.PI * v.d ** 2)),
  saF('expL', 'Thermal', 'Linear thermal expansion ΔL = αL₀ΔT', '\\Delta L=\\alpha L_0\\Delta T', [['dL', '\\Delta L', 'len', 3, '±', 'mm'], ['alpha', '\\alpha', '1/K', 1.2e-5], ['L0', 'L_0', 'len', 10], ['dT', '\\Delta T', 'K', null, '±']], v => v.alpha * v.L0 * v.dT, '$\\Delta L$, $\\Delta T$ negative on cooling.'),
  saF('expV', 'Thermal', 'Volume thermal expansion ΔV = βV₀ΔT', '\\Delta V=\\beta V_0\\Delta T', [['dV', '\\Delta V', 'vol', null, '±', 'L'], ['beta', '\\beta', '1/K', 2.1e-4], ['V0', 'V_0', 'vol', 50, '+', 'L'], ['dT', '\\Delta T', 'K', 20, '±']], v => v.beta * v.V0 * v.dT, '$\\beta=3\\alpha$ for an isotropic solid.'),
  saF('radiation', 'Thermal', 'Thermal radiation P = σeA(T⁴ − T₀⁴)', 'P=\\sigma eA\\,(T^4-T_0^4)', [['P', 'P', 'W', 100, '±'], ['e', 'e', '0–1', 0.9], ['A', 'A', 'area', 0.5], ['T', 'T', 'temp', null], ['T0', 'T_0', 'temp', 20, '+', '°C']], v => PHYS.sigma * v.e * v.A * (v.T ** 4 - v.T0 ** 4), '$P\\gt 0$ is net power radiated away; $T_0$ = surroundings.'),
  saF('velsel', 'Magnetism', 'Velocity selector v = E/B (undeflected speed)', 'v=E/B', [['v', 'v', 'v', null], ['E', 'E', 'V/m', 1e5], ['B', 'B', 'B', 0.5]], v => v.E / v.B, 'Crossed fields, $\\vec v\\perp\\vec E\\perp\\vec B$.'),
  saF('gyro', 'Magnetism', 'Circular orbit radius r = mv/(|q|B)', 'r=mv/(|q|B)', [['r', 'r', 'len', null], ['m', 'm', 'mass', PHYS.mp], ['v', 'v', 'v', 1e6], ['q', '|q|', 'q', 1, '+', 'e'], ['B', 'B', 'B', 0.5]], v => v.m * v.v / (v.q * v.B), '$\\vec v\\perp\\vec B$.'),
  saF('cyclotron', 'Magnetism', 'Cyclotron frequency f = |q|B/(2πm)', 'f=|q|B/(2\\pi m)', [['f', 'f', 'freq', null, '+', 'MHz'], ['q', '|q|', 'q', 1, '+', 'e'], ['B', 'B', 'B', 1], ['m', 'm', 'mass', PHYS.mp]], v => v.q * v.B / (2 * Math.PI * v.m)),
  saF('lorentz', 'Magnetism', 'Magnetic force F = |q|vB sin θ', 'F=|q|vB\\sin\\theta', [['F', 'F', 'force', 4e-14], ['q', '|q|', 'q', 1, '+', 'e'], ['v', 'v', 'v', 5e5], ['B', 'B', 'B', 1], ['th', '\\theta', '°', null, 'a']], v => v.q * v.v * v.B * saSin(v.th), '$\\theta$ = angle between $\\vec v$ and $\\vec B$; both $\\theta$ and $180^\\circ-\\theta$ fit.'),
  saF('motional', 'Induction', 'Motional emf ε = BLv', '\\varepsilon=BLv', [['emf', '\\varepsilon', 'volt', 0.6], ['B', 'B', 'B', 0.5], ['L', 'L', 'len', 0.4], ['v', 'v', 'v', null]], v => v.B * v.L * v.v, '$\\vec B$, rod and $\\vec v$ mutually perpendicular.'),
  saF('hall', 'Magnetism', 'Hall voltage V = v_d·B·w', 'V_H=v_d B w', [['V', 'V_H', 'volt', 5, '+', 'mV'], ['vd', 'v_d', 'v', null], ['B', 'B', 'B', 1.2], ['w', 'w', 'len', 2, '+', 'cm']], v => v.vd * v.B * v.w, '$w$ = strip width across which $V_H$ is measured.'),
  saF('bWire', 'Magnetism', 'B-field of a long straight wire', 'B=\\mu_0 I/(2\\pi r)', [['B', 'B', 'B', null, '+', 'μT'], ['I', 'I', 'I', 10], ['r', 'r', 'len', 5, '+', 'cm']], v => PHYS.mu0 * v.I / (2 * Math.PI * v.r)),
  saF('bLoop', 'Magnetism', 'B at the centre of a circular loop', 'B=\\mu_0 NI/(2R)', [['B', 'B', 'B', 1, '+', 'mT'], ['N', 'N', 'turns', 100], ['I', 'I', 'I', null], ['R', 'R', 'len', 5, '+', 'cm']], v => PHYS.mu0 * v.N * v.I / (2 * v.R)),
  saF('bSol', 'Magnetism', 'B inside a long solenoid', 'B=\\mu_0 NI/L', [['B', 'B', 'B', null, '+', 'mT'], ['N', 'N', 'turns', 500], ['I', 'I', 'I', 2], ['L', 'L', 'len', 25, '+', 'cm']], v => PHYS.mu0 * v.N * v.I / v.L, 'Long solenoid ($L\\gg R$).'),
  saF('bTor', 'Magnetism', 'B inside a toroid', 'B=\\mu_0 NI/(2\\pi r)', [['B', 'B', 'B', null, '+', 'mT'], ['N', 'N', 'turns', 500], ['I', 'I', 'I', 2], ['r', 'r', 'len', 10, '+', 'cm']], v => PHYS.mu0 * v.N * v.I / (2 * Math.PI * v.r), '$r$ = distance from the toroid axis, inside the windings.'),
  saF('bPar', 'Magnetism', 'Force per length between parallel wires', 'F/L=\\mu_0 I_1I_2/(2\\pi d)', [['f', 'F/L', 'N/m', null], ['I1', 'I_1', 'I', 10], ['I2', 'I_2', 'I', 5], ['d', 'd', 'len', 2, '+', 'cm']], v => PHYS.mu0 * v.I1 * v.I2 / (2 * Math.PI * v.d), 'Parallel currents attract, antiparallel repel.'),
  saF('bArc', 'Magnetism', 'B at the centre of a circular arc', 'B=\\mu_0 I\\theta/(4\\pi R)', [['B', 'B', 'B', null, '+', 'μT'], ['I', 'I', 'I', 5], ['th', '\\theta', '°', 90, 'c'], ['R', 'R', 'len', 10, '+', 'cm']], v => PHYS.mu0 * v.I * v.th * SA_RAD / (4 * Math.PI * v.R), 'Arc only; straight segments pointing at the centre add nothing. $\\theta$ entered in degrees, radians in the formula.'),
  saF('coulomb', 'Electrostatics', 'Coulomb force between two point charges', 'F=k|q_1q_2|/r^2', [['F', 'F', 'force', null], ['q1', '|q_1|', 'q', 2, '+', 'μC'], ['q2', '|q_2|', 'q', 3, '+', 'μC'], ['r', 'r', 'len', 10, '+', 'cm']], v => PHYS.kC * v.q1 * v.q2 / v.r ** 2, 'Like signs repel, opposite attract.'),
  saF('ePoint', 'Electrostatics', 'Point-charge electric field E', 'E=k|q|/r^2', [['E', 'E', 'V/m', 1000], ['q', '|q|', 'q', 2, '+', 'nC'], ['r', 'r', 'len', null]], v => PHYS.kC * v.q / v.r ** 2),
  saF('vPoint', 'Electrostatics', 'Point-charge potential V', 'V=kq/r', [['V', 'V', 'volt', null, '±'], ['q', 'q', 'q', -2, '±', 'nC'], ['r', 'r', 'len', 10, '+', 'cm']], v => PHYS.kC * v.q / v.r, '$V=0$ at infinity; keep the sign of $q$.'),
  saF('sheet', 'Electrostatics', 'Infinite charged sheet E = σ/(2ε₀)', 'E=\\sigma/(2\\varepsilon_0)', [['E', 'E', 'V/m', null], ['s', '|\\sigma|', 'C/m²', 1e-6]], v => v.s / (2 * PHYS.eps0), 'One sheet; between two opposite plates $E=\\sigma/\\varepsilon_0$.'),
  saF('line', 'Electrostatics', 'Line charge E = λ/(2πε₀r)', 'E=\\lambda/(2\\pi\\varepsilon_0 r)', [['E', 'E', 'V/m', null], ['l', '|\\lambda|', 'C/m', 1e-9], ['r', 'r', 'len', 5, '+', 'cm']], v => v.l / (2 * Math.PI * PHYS.eps0 * v.r)),
  saF('flux', 'Induction', 'Magnetic flux Φ = BA cos θ', '\\Phi=BA\\cos\\theta', [['Phi', '\\Phi', 'Wb', null, '±'], ['B', 'B', 'B', 0.2], ['A', 'A', 'area', 50, '+', 'cm²'], ['th', '\\theta', '°', 60, 'a']], v => v.B * v.A * saCos(v.th), '$\\theta$ = angle between $\\vec B$ and the area normal.'),
  saF('work', 'Mechanics', 'Work by a constant force W = Fd cos θ', 'W=Fd\\cos\\theta', [['W', 'W', 'J', 100, '±'], ['F', 'F', 'force', 25], ['d', 'd', 'len', 8], ['th', '\\theta', '°', null, 'a']], v => v.F * v.d * saCos(v.th)),
  saF('impulse', 'Mechanics', 'Impulse F_avg·Δt = m·Δv', 'F_{avg}=m\\,\\Delta v/\\Delta t', [['F', 'F_{avg}', 'force', 300, '±'], ['m', 'm', 'mass', 0.15], ['dv', '\\Delta v', 'v', 40, '±'], ['dt', '\\Delta t', 'time', null, '+', 'ms']], v => v.m * v.dv / v.dt, '$F_{avg}$ and $\\Delta v$ are signed along one axis.'),
  saF('torque', 'Rotation', 'Torque τ = rF sin θ', '\\tau=rF\\sin\\theta', [['tau', '\\tau', 'N·m', 6], ['r', 'r', 'len', 0.4], ['F', 'F', 'force', 30], ['th', '\\theta', '°', null, 'a']], v => v.r * v.F * saSin(v.th), '$\\theta$ = angle between $\\vec r$ and $\\vec F$.'),
  saF('tauI', 'Rotation', 'Newton for rotation τ = Iα (find I)', '\\tau=I\\alpha', [['tau', '\\tau', 'N·m', 6, '±'], ['I', 'I', 'kg·m²', null], ['alpha', '\\alpha', 'rad/s²', 4, '±']], v => v.I * v.alpha),
  saF('vwr', 'Rotation', 'Rim speed v = ωR', 'v=\\omega R', [['v', 'v', 'v', null], ['w', '\\omega', 'omega', 120, '+', 'rpm'], ['R', 'R', 'len', 30, '+', 'cm']], v => v.w * v.R),
  saF('acw', 'Rotation', 'Centripetal acceleration a = ω²R', 'a_c=\\omega^2 R', [['a', 'a_c', 'm/s²', null], ['w', '\\omega', 'omega', 10], ['R', 'R', 'len', 2]], v => v.w ** 2 * v.R),
  saF('newtonG', 'Gravitation', 'Gravitational force F = Gm₁m₂/r²', 'F=Gm_1m_2/r^2', [['F', 'F', 'force', null], ['m1', 'm_1', 'mass', PHYS.ME], ['m2', 'm_2', 'mass', 1000], ['r', 'r', 'len', 7000, '+', 'km']], v => PHYS.G * v.m1 * v.m2 / v.r ** 2, '$r$ is measured centre to centre.'),
  saF('kavg', 'Thermal', 'Mean translational kinetic energy K = (3/2)kT', '\\bar K=\\tfrac32 k_BT', [['K', '\\bar K', 'energy', 0.04, '+', 'eV'], ['T', 'T', 'temp', null]], v => 1.5 * PHYS.kB * v.T, 'Per molecule.'),
  saF('uTrans', 'Thermal', 'Total translational kinetic energy U = (3/2)pV', 'U_{trans}=\\tfrac32 pV', [['U', 'U_{trans}', 'J', null], ['p', 'p', 'press', 9.5e4], ['V', 'V', 'vol', 23]], v => 1.5 * v.p * v.V, 'All molecules of an ideal gas.'),
  saF('hoop', 'Rotation', 'Hoop tension of a spinning ring T = mRω²/(2π)', 'T=mR\\omega^2/(2\\pi)', [['T', 'T', 'force', null], ['m', 'm', 'mass', 2], ['R', 'R', 'len', 0.5], ['w', '\\omega', 'omega', 100]], v => v.m * v.R * v.w ** 2 / (2 * Math.PI), 'Thin uniform ring, no gravity.'),
  saF('young', 'Mechanics', "Young's modulus: stress F/A, strain ΔL/L₀", 'Y=\\dfrac{F/A}{\\Delta L/L_0}', [['Y', 'Y', 'mod', 200, '+', 'GPa'], ['F', 'F', 'force', 1000], ['A', 'A', 'area', 1, '+', 'mm²'], ['L0', 'L_0', 'len', 2], ['dL', '\\Delta L', 'len', null, '+', 'mm']], v => (v.F / v.A) / (v.dL / v.L0), 'Stress $\\sigma=F/A$, strain $=\\Delta L/L_0$.'),
];

const saUnit = (kind, name) => {
  const u = SA_UNITS[kind] && (SA_UNITS[kind].find(x => x[0] === name) || SA_UNITS[kind][0]);
  return { name: u ? u[0] : kind, k: u ? u[1] : 1, off: (u && u[2]) || 0 };
};

// Roots of g on the variable's domain: sign changes (bisected) and touching roots (sin θ = 1).
// Returns null when g vanishes everywhere, i.e. every value fits.
function saRoots(g, dom) {
  const xs = [];
  if (dom === 'a' || dom === 'c') {
    const max = dom === 'a' ? 180 : 360;
    for (let i = 0; i <= max * 4; i++) xs.push(i / 4);
  } else {
    const pos = [];
    for (let i = -700; i <= 700; i++) pos.push(10 ** (i / 20));
    if (dom === '±') xs.push(...pos.map(x => -x).reverse());
    xs.push(0, ...pos);
  }
  const ys = xs.map(g);
  const finite = ys.filter(Number.isFinite);
  // sin 180° is 1e-16 in floating point: without this, zero torque or force would miss that angle
  if (dom === 'a' || dom === 'c') {
    const eps = 1e-12 * Math.max(...finite.map(Math.abs), 0);
    for (let i = 0; i < ys.length; i++) if (Math.abs(ys[i]) <= eps) ys[i] = 0;
  }
  if (finite.length && finite.filter(y => y === 0).length > finite.length / 2) return null;
  const roots = [];
  const add = x => { if (!roots.some(r => Math.abs(r - x) <= 1e-6 * Math.max(Math.abs(r), Math.abs(x)))) roots.push(x); };
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i];
    if (!Number.isFinite(y)) continue;
    if (y === 0) { add(xs[i]); continue; }
    const y1 = ys[i + 1];
    if (Number.isFinite(y1) && y1 !== 0 && (y < 0) !== (y1 < 0)) {
      let lo = xs[i], hi = xs[i + 1], glo = y;
      for (let k = 0; k < 200; k++) {
        const m = lo > 0 && hi > 2 * lo ? Math.sqrt(lo * hi) : (lo + hi) / 2;
        if (m === lo || m === hi) break;
        const gm = g(m);
        if (gm === 0) { lo = hi = m; break; }
        if ((gm < 0) === (glo < 0)) { lo = m; glo = gm; } else hi = m;
      }
      const x = (lo + hi) / 2;
      if (Math.abs(g(x)) <= 1e-6 * Math.max(Math.abs(y), Math.abs(y1))) add(x); // a pole also flips sign
    }
    const yp = ys[i - 1];
    if (i && Number.isFinite(yp) && Number.isFinite(y1) && Math.abs(y) < Math.abs(yp) && Math.abs(y) < Math.abs(y1) && (yp < 0) === (y < 0) && (y < 0) === (y1 < 0)) {
      let lo = xs[i - 1], hi = xs[i + 1];
      for (let k = 0; k < 200; k++) {
        const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
        if (Math.abs(g(a)) < Math.abs(g(b))) hi = b; else lo = a;
      }
      const x = (lo + hi) / 2;
      if (Math.abs(g(x)) <= 1e-9 * Math.max(Math.abs(yp), Math.abs(y1))) add(x);
    }
  }
  return roots;
}

// si: SI values with exactly the unknown missing (NaN). Returns {key, sols: [SI values]} or {err}.
function saSolve(f, si) {
  const blank = f.vars.filter(v => !isNum(si[v[0]]));
  if (blank.length !== 1) return { err: `Leave exactly one field blank (now ${blank.length}).` };
  const [key, , , , dom = '+'] = blank[0];
  for (const v of f.vars) {
    if (v !== blank[0] && (v[4] || '+') === '+' && si[v[0]] < 0) return { err: tex(v[1]) + ' cannot be negative.' };
    if (v !== blank[0] && v[4] === 'c' && !(si[v[0]] >= 0 && si[v[0]] <= 360)) return { err: tex(v[1]) + ' must be between 0° and 360°.' };
  }
  const lhs = f.vars[0][0];
  const g = x => { const s = { ...si, [key]: x }; return f.expr(s) - s[lhs]; };
  let sols;
  if (key === lhs) {
    const y = f.expr(si);
    sols = isNum(y) && (dom !== '+' || y >= 0) ? [y] : [];
  } else sols = saRoots(g, dom);
  if (sols === null) return { err: 'Every value satisfies the equation — the given numbers do not fix this quantity.' };
  if (!sols.length) return { err: 'No physical solution for these numbers (check signs and units' + (f.vars.some(v => v[4] === 'a') ? '; $\\sin\\theta$ and $\\cos\\theta$ cannot exceed 1' : '') + ').' };
  return { key, sols };
}

function saCurrent() { return SOLVE_ANY.find(f => f.id === $('saF').value) || SOLVE_ANY[0]; }

function saRender() {
  const f = saCurrent();
  $('saFields').innerHTML = f.vars.map(([key, sym, kind, ex, , exUnit]) => {
    const units = SA_UNITS[kind];
    const u = units ? saUnit(kind, exUnit) : null;
    const val = ex == null ? '' : +ex.toPrecision(6);
    const input = `<input id="sa_${key}" type="number" step="any" value="${val}" placeholder="blank = solve" oninput="calcSolveAny()" />`;
    const sel = units ? `<select id="sa_${key}_u" onchange="calcSolveAny()">${units.map(x => `<option${x[0] === u.name ? ' selected' : ''}>${x[0]}</option>`).join('')}</select>` : '';
    return `<div class="field"><label>${tex(sym)}${units ? '' : ` <span class="unit">${kind}</span>`}</label>${units ? `<div class="input-unit-row">${input}${sel}</div>` : input}</div>`;
  }).join('');
  renderMath($('saFields'));
  calcSolveAny();
}

function calcSolveAny() {
  const f = saCurrent(), si = {};
  for (const [key, , kind] of f.vars) {
    const u = saUnit(kind, $(`sa_${key}_u`)?.value);
    si[key] = num(`sa_${key}`) * u.k + u.off;
  }
  const res = saSolve(f, si);
  if (res.err) { setOut('saOut', res.err, 'err'); return; }
  const [, sym, kind] = f.vars.find(v => v[0] === res.key);
  const u = saUnit(kind, $(`sa_${res.key}_u`)?.value);
  const unit = u.name === '0–1' ? '' : u.name;
  const rows = res.sols.slice(0, 4).map((x, i) => {
    const shown = `${fmt((x - u.off) / u.k)} ${unit}`;
    const siName = SA_UNITS[kind] ? SA_UNITS[kind][0][0] : '';
    return [`${tex(sym)}${res.sols.length > 1 ? ` — solution ${i + 1}` : ''}`, siName && siName !== u.name ? `${shown} = ${fmt(x)} ${siName}` : shown, true];
  });
  rows.push(['Formula', tex(f.tex)]);
  if (res.key === 'e' && res.sols.some(x => x > 1)) rows.push(['Warning', 'Emissivity above 1 is not physical.']);
  setOut('saOut', resGrid(rows) + (f.note ? `<div class="f-note">${f.note}</div>` : ''), res.sols.length > 1 ? 'warn' : 'ok');
}

function saSelect(id) { $('saF').value = id; saRender(); }

function saInit() {
  const topics = [...new Set(SOLVE_ANY.map(f => f.topic))];
  $('saF').innerHTML = topics.map(t => `<optgroup label="${t}">${SOLVE_ANY.filter(f => f.topic === t).map(f => `<option value="${f.id}">${f.name}</option>`).join('')}</optgroup>`).join('');
  saRender();
}

// Scroll a card into view from the keyword search
function showCard(mod, outId) {
  switchMod(mod);
  $(outId).closest('.card').scrollIntoView({ block: 'start' });
}
function openSolveAny(id) { saSelect(id); showCard('mod-overview', 'saOut'); }
