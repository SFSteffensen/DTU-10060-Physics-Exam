// ---------- MODULE 08: THERMODYNAMICS II ----------
function parsePvTargetVal(raw) {
  const s = raw.trim();
  const mC = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*°?c$/i);
  if (mC) return parseFloat(mC[1]) + 273.15;
  return parseFloat(s);
}

function calcPvBuilder() {
  const d = parseFloat($('pvbD').value);
  const nIn = num('pvbN');
  const n = isNum(nIn) && nIn > 0 ? nIn : 1;
  const name0 = ($('pvbName0').value || 'A').trim();
  let V0 = num('pvbV0'), p0 = num('pvbP0'), T0 = num('pvbT0');
  const autoClose = $('pvbClose').checked;
  const gamma = (d + 2) / d;

  let nR = n * PHYS.R;
  if (isNum(p0) && isNum(V0) && !isNum(T0)) T0 = p0 * V0 / nR;
  else if (isNum(V0) && isNum(T0) && !isNum(p0)) p0 = nR * T0 / V0;
  else if (isNum(p0) && isNum(T0) && !isNum(V0)) V0 = nR * T0 / p0;
  else if (isNum(p0) && isNum(V0) && isNum(T0)) nR = p0 * V0 / T0;
  if (![p0, V0, T0].every(x => isNum(x) && x > 0)) {
    setOut('pvbOut', 'Provide positive Start State values: at least 2 of (V₀, p₀, T₀).', 'err');
    return;
  }

  const states = {};
  const stateOrder = [name0];
  states[name0] = { V: V0, p: p0, T: T0 };

  const rawLines = $('pvbSegs').value.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  if (!rawLines.length) { setOut('pvbOut', 'Enter at least one segment line (e.g. A -> B, isothermal, V=3.0).', 'err'); return; }

  const segDefs = [];
  for (const line of rawLines) {
    const parts = line.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) { setOut('pvbOut', `Cannot parse line: "${line}". Use: From -> To, type, target=value`, 'err'); return; }
    const arrowM = parts[0].match(/^([^\->→]+?)\s*(?:->|→)\s*([^\->→]+)$/);
    if (!arrowM) { setOut('pvbOut', `Expected "From -> To" in "${parts[0]}".`, 'err'); return; }
    const from = arrowM[1].trim(), to = arrowM[2].trim();
    const tRaw = parts[1].toLowerCase().replace(/[^a-z]/g, '');
    let type = '';
    if (tRaw.startsWith('isobar') || tRaw === 'p') type = 'isobaric';
    else if (tRaw.startsWith('isochor') || tRaw.startsWith('isovol') || tRaw === 'v') type = 'isochoric';
    else if (tRaw.startsWith('isotherm') || tRaw === 't') type = 'isothermal';
    else if (tRaw.startsWith('adiab') || tRaw === 'q0') type = 'adiabatic';
    else if (tRaw.startsWith('lin') || tRaw.startsWith('str')) type = 'linear';
    else { setOut('pvbOut', `Unknown process type "${parts[1]}". Use isobaric, isochoric, isothermal, adiabatic, or linear.`, 'err'); return; }

    const targets = {};
    for (let k = 2; k < parts.length; k++) {
      const kv = parts[k].split('=');
      if (kv.length === 2) {
        const key = kv[0].trim().toUpperCase();
        const val = parsePvTargetVal(kv[1]);
        if (isNum(val)) targets[key] = val;
      }
    }
    segDefs.push({ from, to, type, targets });
  }

  const col = getCanvasColors();
  const segPalette = [col.accent, col.ok, col.warn, col.err, '#0284c7', '#0f766e'];
  const solvedSegs = [];
  let lastTo = name0;

  const evalSegment = (def) => {
    const s1 = states[def.from];
    if (!s1) throw new Error(`Start state "${def.from}" is not defined yet! Define it in an earlier line or as Start State.`);
    const t = def.targets;
    const existing = states[def.to];
    let p2 = isNum(t.P) ? t.P : NaN;
    let V2 = isNum(t.V) ? t.V : NaN;
    let T2 = isNum(t.T) ? t.T : NaN;

    // If destination state already exists and no explicit target was supplied, target it!
    if (!isNum(p2) && !isNum(V2) && !isNum(T2) && existing) {
      if (def.type === 'isobaric' || def.type === 'isothermal' || def.type === 'adiabatic') V2 = existing.V;
      else if (def.type === 'isochoric') p2 = existing.p;
      else if (def.type === 'linear') { V2 = existing.V; p2 = existing.p; }
    }

    if (def.type === 'isobaric') {
      p2 = s1.p;
      if (isNum(V2)) T2 = p2 * V2 / nR;
      else if (isNum(T2)) V2 = nR * T2 / p2;
    } else if (def.type === 'isochoric') {
      V2 = s1.V;
      if (isNum(p2)) T2 = p2 * V2 / nR;
      else if (isNum(T2)) p2 = nR * T2 / V2;
    } else if (def.type === 'isothermal') {
      T2 = s1.T;
      if (isNum(V2)) p2 = s1.p * s1.V / V2;
      else if (isNum(p2)) V2 = s1.p * s1.V / p2;
    } else if (def.type === 'adiabatic') {
      if (isNum(V2)) { p2 = s1.p * Math.pow(s1.V / V2, gamma); T2 = s1.T * Math.pow(s1.V / V2, gamma - 1); }
      else if (isNum(p2)) { V2 = s1.V * Math.pow(s1.p / p2, 1 / gamma); T2 = p2 * V2 / nR; }
      else if (isNum(T2)) { V2 = s1.V * Math.pow(s1.T / T2, 1 / (gamma - 1)); p2 = nR * T2 / V2; }
    } else if (def.type === 'linear') {
      if (isNum(V2) && isNum(p2)) T2 = p2 * V2 / nR;
      else if (isNum(V2) && isNum(T2)) p2 = nR * T2 / V2;
      else if (isNum(p2) && isNum(T2)) V2 = nR * T2 / p2;
    }

    if (![p2, V2, T2].every(x => isNum(x) && x > 0)) {
      throw new Error(`Segment ${def.from}→${def.to} (${def.type}) needs a valid positive target (V=..., p=..., or T=...).`);
    }
    if (!states[def.to]) stateOrder.push(def.to);
    states[def.to] = { V: V2, p: p2, T: T2 };
    lastTo = def.to;

    const dE = 0.5 * d * (p2 * V2 - s1.p * s1.V);
    let W = 0, Q = 0;
    if (def.type === 'isobaric') { W = s1.p * (V2 - s1.V); Q = dE + W; }
    else if (def.type === 'isochoric') { W = 0; Q = dE; }
    else if (def.type === 'isothermal') { W = s1.p * s1.V * Math.log(V2 / s1.V); Q = W; }
    else if (def.type === 'adiabatic') { Q = 0; W = -dE; }
    else if (def.type === 'linear') { W = 0.5 * (s1.p + p2) * (V2 - s1.V); Q = dE + W; }

    const dS_nR = def.type === 'adiabatic' ? 0 : (0.5 * d * Math.log(T2 / s1.T) + Math.log(V2 / s1.V));
    const dS = nR * dS_nR;

    // Generate smooth curve points
    const pts = [];
    const Npts = (def.type === 'isothermal' || def.type === 'adiabatic') ? 44 : 16;
    for (let i = 0; i <= Npts; i++) {
      const f = i / Npts;
      if (def.type === 'isothermal') {
        const V = s1.V + f * (V2 - s1.V);
        pts.push([V, s1.p * s1.V / V]);
      } else if (def.type === 'adiabatic') {
        const V = s1.V + f * (V2 - s1.V);
        pts.push([V, s1.p * Math.pow(s1.V / V, gamma)]);
      } else {
        pts.push([s1.V + f * (V2 - s1.V), s1.p + f * (p2 - s1.p)]);
      }
    }
    return { ...def, s1, s2: { V: V2, p: p2, T: T2 }, W, dE, Q, dS, dS_nR, pts };
  };

  try {
    for (const def of segDefs) solvedSegs.push(evalSegment(def));
    if (autoClose && lastTo !== name0) {
      solvedSegs.push(evalSegment({ from: lastTo, to: name0, type: 'linear', targets: { V: V0, p: p0 } }));
    }
  } catch (err) {
    setOut('pvbOut', err.message, 'err');
    return;
  }

  // Check if chained closed cycle
  let isChained = solvedSegs.length >= 2;
  for (let i = 1; i < solvedSegs.length; i++) {
    if (solvedSegs[i].from !== solvedSegs[i - 1].to) { isChained = false; break; }
  }
  const isClosedCycle = isChained && solvedSegs[0].from === solvedSegs[solvedSegs.length - 1].to;

  let Wtot = 0, dEtot = 0, Qin = 0, Qout = 0, dStot = 0;
  const sgn = (x, sym) => Math.abs(x) < 1e-9 ? `${sym}=0` : x > 0 ? `${sym}>0` : `${sym}<0`;

  let rows = '';
  solvedSegs.forEach((sg, idx) => {
    Wtot += sg.W; dEtot += sg.dE; dStot += sg.dS;
    if (sg.Q > 0) Qin += sg.Q; else Qout += sg.Q;
    const badgeCol = segPalette[idx % segPalette.length];
    const verdict = `${sgn(sg.W, 'W')}, ${sgn(sg.dE, 'ΔE')}, ${sgn(sg.Q, 'Q')}, ${sgn(sg.dS_nR, 'ΔS')}`;
    rows += `<tr class="mono">
      <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${badgeCol};margin-right:5px"></span><strong>${sg.from}→${sg.to}</strong></td>
      <td style="font-family:inherit;font-size:12px">${sg.type}</td>
      <td>${fmt(sg.W, 4)}</td>
      <td>${fmt(sg.dE, 4)}</td>
      <td>${fmt(sg.Q, 4)}</td>
      <td>${fmt(sg.dS, 4)} <span style="color:var(--ink-muted);font-size:11px">(${fmt(sg.dS_nR, 3)} nR)</span></td>
      <td style="font-family:inherit;font-size:11.5px;font-weight:600">${verdict}</td>
    </tr>`;
  });

  const summaryItems = [];
  if (isClosedCycle) {
    const eff = Qin > 0 ? (Wtot / Qin) * 100 : 0;
    const copR = Wtot < 0 ? Math.abs(Qin / Wtot) : NaN;
    summaryItems.push(['Topology', `CLOSED CYCLE (${Wtot >= 0 ? 'CW = Heat Engine' : 'CCW = Refrigerator / Heat Pump'})`, true]);
    summaryItems.push(['Net Work $W_{\\text{net}} = Q_{\\text{net}}$', `${fmt(Wtot, 5)} J (Q_in = ${fmt(Qin, 5)} J)`, true]);
    summaryItems.push([Wtot >= 0 ? 'Thermal Efficiency $e = W_{\\text{net}}/Q_{\\text{in}}$' : 'Fridge COP $K_R = Q_{\\text{in}}/|W_{\\text{net}}|$', Wtot >= 0 ? `${fmt(eff, 4)}%` : fmt(copR, 4), true]);
    summaryItems.push(['Cycle Checks ($\\Delta E_{\\text{cyc}}, \\Delta S_{\\text{cyc}}$)', `ΔE = ${fmt(dEtot, 3)} J | ΔS = ${fmt(dStot, 3)} J/K`]);
  } else {
    summaryItems.push(['Topology', isChained ? 'OPEN CHAIN (non-looping path)' : 'BRANCHING / COMPARISON PATHS (e.g. Dec 2025 Q13!)', true]);
    summaryItems.push(['Start State ' + name0, `V=${fmt(V0, 4)} m³, p=${fmt(p0, 4)} Pa, T=${fmt(T0, 4)} K`]);
    if (isChained) {
      summaryItems.push(['Total Path Work / Heat', `W = ${fmt(Wtot, 5)} J | Q = ${fmt(Qin + Qout, 5)} J`, true]);
      summaryItems.push(['Total Path $\\Delta E$ / $\\Delta S$', `ΔE = ${fmt(dEtot, 5)} J | ΔS = ${fmt(dStot, 4)} J/K`]);
    } else {
      summaryItems.push(['Adiabatic $\\gamma$ & Gas $d$', `d = ${d}, γ = ${fmt(gamma, 4)} (steepest curve = Adiabatic!)`]);
    }
  }

  let stateRows = stateOrder.map(k => {
    const st = states[k];
    return `<span><strong>${k}</strong>(V=${fmt(st.V, 4)}, p=${fmt(st.p, 4)}, T=${fmt(st.T, 4)} K)</span>`;
  }).join(' &nbsp;•&nbsp; ');

  let html = resGrid(summaryItems);
  html += `<div style="font-size:11.5px;color:var(--ink-2);margin-top:6px;line-height:1.5"><strong>States:</strong> ${stateRows}</div>`;
  html += `<div class="tbl-wrap" style="margin-top:8px"><table class="data-tbl"><thead><tr><th>Leg</th><th>Process</th><th>W (J)</th><th>ΔE (J)</th><th>Q (J)</th><th>ΔS (J/K)</th><th>Signs</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  setOut('pvbOut', html, 'ok');

  const plotSeries = solvedSegs.map((sg, idx) => ({
    name: `${sg.from}→${sg.to} (${sg.type.slice(0, 4)})`,
    pts: sg.pts,
    color: segPalette[idx % segPalette.length],
    midArrow: true,
    labels: idx === solvedSegs.length - 1 ? stateOrder.map(k => [states[k].V, states[k].p, k]) : undefined
  }));
  drawPlot('pvbCanvas', plotSeries, { xlabel: 'Volume V (m³)', ylabel: 'Pressure p (Pa)' });
}

function presetPvb2025Q13() {
  $('pvbD').value = '5'; $('pvbN').value = '1'; $('pvbName0').value = 'A';
  $('pvbV0').value = '1.0'; $('pvbP0').value = '2.0'; $('pvbT0').value = '';
  $('pvbClose').checked = false;
  $('pvbSegs').value = 'A -> B, isobaric, V=3.0\nA -> C, isothermal, V=3.0\nA -> D, adiabatic, V=3.0';
  calcPvBuilder();
}
function presetPvbTrain() {
  $('pvbD').value = '3'; $('pvbN').value = '1.3'; $('pvbName0').value = 'a';
  $('pvbV0').value = '0.00110'; $('pvbP0').value = ''; $('pvbT0').value = '350.15';
  $('pvbClose').checked = false;
  $('pvbSegs').value = 'a -> b, isochoric, T=290.15\nb -> c, isobaric, T=335.15\nc -> d, adiabatic, T=350.15\nd -> a, isothermal';
  calcPvBuilder();
}
function presetPvbCarnot() {
  $('pvbD').value = '3'; $('pvbN').value = '1'; $('pvbName0').value = '1';
  $('pvbV0').value = '0.01'; $('pvbP0').value = ''; $('pvbT0').value = '600';
  $('pvbClose').checked = false;
  $('pvbSegs').value = '1 -> 2, isothermal, V=0.02\n2 -> 3, adiabatic, T=300\n3 -> 4, isothermal, V=0.028284\n4 -> 1, adiabatic';
  calcPvBuilder();
}

function calcThermoProcess() {
  const type = $('tpType').value, d = parseFloat($('tpD').value);
  const n = num('tpN');
  let p1 = num('tpP1'), V1 = num('tpV1'), T1 = num('tpT1');
  let p2 = num('tpP2'), V2 = num('tpV2'), T2 = num('tpT2');
  const CV = 0.5 * d * PHYS.R, CP = CV + PHYS.R, gamma = CP / CV;
  if (!isNum(n) || n <= 0) { setOut('tpOut', 'Enter positive moles n.', 'err'); return; }

  // Complete state 1 via ideal gas law
  if (isNum(p1) && isNum(V1) && !isNum(T1)) T1 = p1 * V1 / (n * PHYS.R);
  if (isNum(p1) && isNum(T1) && !isNum(V1)) V1 = n * PHYS.R * T1 / p1;
  if (isNum(V1) && isNum(T1) && !isNum(p1)) p1 = n * PHYS.R * T1 / V1;
  if (![p1, V1, T1].every(isNum)) { setOut('tpOut', 'Provide at least 2 of (p₁, V₁, T₁).', 'err'); return; }

  // Apply process constraint to state 2
  if (type === 'isobaric') {
    p2 = p1;
    if (isNum(V2) && !isNum(T2)) T2 = p2 * V2 / (n * PHYS.R);
    else if (isNum(T2) && !isNum(V2)) V2 = n * PHYS.R * T2 / p2;
  } else if (type === 'isochoric') {
    V2 = V1;
    if (isNum(p2) && !isNum(T2)) T2 = p2 * V2 / (n * PHYS.R);
    else if (isNum(T2) && !isNum(p2)) p2 = n * PHYS.R * T2 / V2;
  } else if (type === 'isothermal') {
    T2 = T1;
    if (isNum(V2) && !isNum(p2)) p2 = p1 * V1 / V2;
    else if (isNum(p2) && !isNum(V2)) V2 = p1 * V1 / p2;
  } else if (type === 'adiabatic') {
    if (isNum(V2)) { p2 = p1 * Math.pow(V1 / V2, gamma); T2 = T1 * Math.pow(V1 / V2, gamma - 1); }
    else if (isNum(p2)) { V2 = V1 * Math.pow(p1 / p2, 1 / gamma); T2 = p2 * V2 / (n * PHYS.R); }
    else if (isNum(T2)) { V2 = V1 * Math.pow(T1 / T2, 1 / (gamma - 1)); p2 = n * PHYS.R * T2 / V2; }
  }
  if (![p2, V2, T2].every(isNum)) { setOut('tpOut', 'Provide at least 1 final state variable (p₂, V₂, or T₂).', 'err'); return; }

  const dE = n * CV * (T2 - T1);
  let W = 0, Q = 0;
  if (type === 'isobaric') { W = p1 * (V2 - V1); Q = n * CP * (T2 - T1); }
  else if (type === 'isochoric') { W = 0; Q = dE; }
  else if (type === 'isothermal') { W = n * PHYS.R * T1 * Math.log(V2 / V1); Q = W; }
  else if (type === 'adiabatic') { Q = 0; W = -dE; }
  const dS = n * CV * Math.log(T2 / T1) + n * PHYS.R * Math.log(V2 / V1);

  setOut('tpOut', resGrid([
    ['Heat Added $Q$', `${fmt(Q, 5)} J (${fmt(Q / 1e3, 4)} kJ)`, true],
    ['Work BY Gas $W$', `${fmt(W, 5)} J (${fmt(W / 1e3, 4)} kJ)`, true],
    ['Internal Energy $\\Delta E$', `${fmt(dE, 5)} J (${fmt(dE / 1e3, 4)} kJ)`],
    ['Entropy Change $\\Delta S$', `${fmt(dS, 4)} J/K`],
    ['State 1 ($p_1, V_1, T_1$)', `${fmt(p1, 3)} Pa, ${fmt(V1, 3)} m³, ${fmt(T1, 4)} K`],
    ['State 2 ($p_2, V_2, T_2$)', `${fmt(p2, 3)} Pa, ${fmt(V2, 3)} m³, ${fmt(T2, 4)} K`]
  ]), 'ok');
}
function presetQ15() {
  $('tpType').value = 'isobaric'; $('tpD').value = '5'; $('tpN').value = '0.78';
  $('tpP1').value = '1500'; $('tpV1').value = ''; $('tpT1').value = '347.15';
  $('tpP2').value = ''; $('tpV2').value = '0.85'; $('tpT2').value = '';
  calcThermoProcess();
}

function calcPvCycle() {
  const d = parseFloat($('cycD').value);
  const nOpt = num('cycN');
  const hasN = isNum(nOpt) && nOpt > 0;
  const closeLoop = !$('cycClose') || $('cycClose').value === '1';
  const lines = $('cycPts').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const verts = [];
  for (const l of lines) {
    const p = l.split(/[,\s]+/);
    if (p.length >= 3 && isNum(+p[1]) && isNum(+p[2]) && +p[1] > 0 && +p[2] > 0) {
      verts.push({ lbl: p[0], V: +p[1], p: +p[2] });
    }
  }
  const minV = closeLoop ? 3 : 2;
  if (verts.length < minV) { setOut('cycOut', `Enter at least ${minV} vertices with positive V, p: Label, V, p`, 'err'); return; }

  const legCount = closeLoop ? verts.length : verts.length - 1;
  let Wnet = 0, dEnet = 0, Qin = 0, Qout = 0, dSnet_nR = 0;
  let rows = '';
  for (let i = 0; i < legCount; i++) {
    const a = verts[i], b = verts[(i + 1) % verts.length];
    const W = 0.5 * (a.p + b.p) * (b.V - a.V);
    const dE = 0.5 * d * (b.p * b.V - a.p * a.V); // since nRT = pV => ΔE = (d/2) Δ(pV)
    const Q = dE + W;
    // Ideal gas system entropy change: ΔS/(nR) = (d/2)ln(p2/p1) + ((d+2)/2)ln(V2/V1)
    const dS_nR = 0.5 * d * Math.log(b.p / a.p) + 0.5 * (d + 2) * Math.log(b.V / a.V);
    Wnet += W; dEnet += dE; dSnet_nR += dS_nR;
    if (Q > 0) Qin += Q; else Qout += Q;
    const wTxt = Math.abs(W) < 1e-12 ? 'W=0' : W > 0 ? 'W>0' : 'W<0';
    const qTxt = Math.abs(Q) < 1e-12 ? 'Q=0' : Q > 0 ? 'Q>0' : 'Q<0';
    const sTxt = Math.abs(dS_nR) < 1e-12 ? 'ΔS=0' : dS_nR > 0 ? 'ΔS>0' : 'ΔS<0';
    const dSdisp = hasN ? `${fmt(nOpt * PHYS.R * dS_nR, 4)} J/K` : `${fmt(dS_nR, 4)} nR`;
    rows += `<tr class="mono"><td><strong>${a.lbl}→${b.lbl}</strong></td><td>${fmt(W, 4)}</td><td>${fmt(dE, 4)}</td><td>${fmt(Q, 4)}</td><td>${dSdisp}</td><td style="font-family:inherit;font-size:11.5px;font-weight:600">${wTxt} • ${qTxt} • ${sTxt}</td></tr>`;
  }
  const eff = Qin > 0 ? (Wnet / Qin) * 100 : 0;
  const dSnetDisp = hasN ? `${fmt(nOpt * PHYS.R * dSnet_nR, 4)} J/K` : `${fmt(dSnet_nR, 4)} nR`;
  const summary = closeLoop ? [
    ['Net Work $W_{\\text{net}} = Q_{\\text{net}}$', `${fmt(Wnet, 5)} J (${Wnet > 0 ? 'CW = Engine' : 'CCW = Fridge'})`, true],
    ['Heat Absorbed $Q_{\\text{in}}$', `${fmt(Qin, 5)} J`],
    ['Cycle Efficiency / Type', Wnet >= 0 ? `e = ${fmt(eff, 4)}%` : `CCW Fridge (K_R = ${fmt(Math.abs(Qin / Wnet), 3)})`, true],
    ['Net Cycle $\\Delta E$ & $\\Delta S_{\\text{sys}}$', `ΔE = ${fmt(dEnet, 3)} J | ΔS_sys = ${dSnetDisp} (0 = state fn!)`]
  ] : [
    ['Open Path Total Work $W$', `${fmt(Wnet, 5)} J`, true],
    ['Total $\\Delta E$ / Total $Q$', `ΔE = ${fmt(dEnet, 5)} J | Q = ${fmt(Qin + Qout, 5)} J`],
    ['Net System Entropy $\\Delta S_{\\text{sys}}$', `${dSnetDisp} (${Math.abs(dSnet_nR) < 1e-12 ? '0' : dSnet_nR > 0 ? 'INCREASES > 0' : 'DECREASES < 0'})`, true]
  ];
  let html = resGrid(summary);
  html += `<div class="tbl-wrap" style="margin-top:8px"><table class="data-tbl"><thead><tr><th>Leg</th><th>W (J)</th><th>ΔE (J)</th><th>Q (J)</th><th>ΔS_sys</th><th>Signs (2024 Q14 &amp; 2025 Q15!)</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  setOut('cycOut', html, 'ok');

  const plotPts = (closeLoop ? [...verts, verts[0]] : verts).map(v => [v.V, v.p]);
  const labels = verts.map(v => [v.V, v.p, v.lbl]);
  drawPlot('cycCanvas', [{ name: closeLoop ? 'pV Cycle' : 'Open pV Path', pts: plotPts, arrows: true, labels }], { xlabel: 'Volume V (m³)', ylabel: 'Pressure p (Pa)' });
}
function presetQ14() {
  $('cycClose').value = '1'; $('cycN').value = '';
  $('cycPts').value = 'A, 2, 4\nB, 6, 5\nC, 6, 3\nD, 2, 2';
  calcPvCycle();
}
function preset2025Q15() {
  $('cycClose').value = '1'; $('cycN').value = '';
  $('cycPts').value = 'A, 1, 1\nB, 3, 1\nC, 3, 3\nD, 1, 3';
  calcPvCycle();
}

function calcEngines() {
  const TcR = num('engTc'), ThR = num('engTh');
  let Tc = isNum(TcR) ? ($('engTcu').value === 'C' ? TcR + 273.15 : TcR) : NaN;
  let Th = isNum(ThR) ? ($('engThu').value === 'C' ? ThR + 273.15 : ThR) : NaN;
  const u = $('engUnit') ? $('engUnit').value : 'W';
  let Qh = num('engQh'), Qc = num('engQc'), W = num('engW');
  const metricVal = num('engKp');
  const metricType = $('engMetricType') ? $('engMetricType').value : 'kp';
  const isCarnot = $('engCarnot') ? $('engCarnot').checked : false;

  // 1. Validate raw inputs
  if (isNum(Tc) && Tc <= 0) { setOut('engOut', 'T_cold must be > 0 K (−273.15 °C).', 'err'); return; }
  if (isNum(Th) && Th <= 0) { setOut('engOut', 'T_hot must be > 0 K (−273.15 °C).', 'err'); return; }
  if (isNum(Tc) && isNum(Th) && Th <= Tc) { setOut('engOut', 'T_hot must be strictly greater than T_cold.', 'err'); return; }
  if (isNum(Qh) && Qh <= 0) { setOut('engOut', '|Q_H| must be > 0.', 'err'); return; }
  if (isNum(Qc) && Qc <= 0) { setOut('engOut', '|Q_C| must be > 0.', 'err'); return; }
  if (isNum(W) && W <= 0) { setOut('engOut', '|W| must be > 0.', 'err'); return; }

  // Convert known performance metric to universal ratio r = |Q_C| / |Q_H| in (0, 1)
  let rMetric = NaN;
  if (isNum(metricVal)) {
    if (metricType === 'kp') {
      if (metricVal <= 1) { setOut('engOut', 'Heat pump K_P must be > 1 (since K_R = K_P − 1 > 0).', 'err'); return; }
      rMetric = 1 - 1 / metricVal;
    } else if (metricType === 'kr') {
      if (metricVal <= 0) { setOut('engOut', 'Refrigerator K_R must be > 0.', 'err'); return; }
      rMetric = metricVal / (metricVal + 1);
    } else if (metricType === 'e') {
      if (metricVal <= 0 || metricVal >= 1) { setOut('engOut', 'Engine efficiency e (fraction) must be between 0 and 1.', 'err'); return; }
      rMetric = 1 - metricVal;
    } else if (metricType === 'epct') {
      if (metricVal <= 0 || metricVal >= 100) { setOut('engOut', 'Engine efficiency e (%) must be between 0% and 100%.', 'err'); return; }
      rMetric = 1 - metricVal / 100;
    }
  }

  // 2. Check and complete energy/power triad |Q_H| = |Q_C| + |W|
  const relClose = (a, b) => Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(a), Math.abs(b));
  if (isNum(Qh) && isNum(Qc) && isNum(W)) {
    if (!relClose(Qh, Qc + W)) {
      setOut('engOut', `Conflicting energy/power inputs: |Q_H| (${fmt(Qh, 4)}) ≠ |Q_C| + |W| (${fmt(Qc + W, 4)}). Leave one blank to solve.`, 'err');
      return;
    }
  } else if (isNum(Qc) && isNum(W)) {
    Qh = Qc + W;
  } else if (isNum(Qh) && isNum(W)) {
    if (Qh <= W) { setOut('engOut', '|Q_H| must be strictly greater than |W| (since |Q_C| = |Q_H| − |W| > 0).', 'err'); return; }
    Qc = Qh - W;
  } else if (isNum(Qh) && isNum(Qc)) {
    if (Qh <= Qc) { setOut('engOut', '|Q_H| must be strictly greater than |Q_C| (since |W| = |Q_H| − |Q_C| > 0).', 'err'); return; }
    W = Qh - Qc;
  }

  let rEnergy = (isNum(Qh) && isNum(Qc)) ? Qc / Qh : NaN;
  if (isNum(rEnergy) && isNum(rMetric) && !relClose(rEnergy, rMetric)) {
    setOut('engOut', `Conflicting inputs: entered energy flows give |Q_C|/|Q_H| = ${fmt(rEnergy, 4)} (e = ${fmt((1 - rEnergy) * 100, 3)}%), but entered metric gives ${fmt(rMetric, 4)} (e = ${fmt((1 - rMetric) * 100, 3)}%).`, 'err');
    return;
  }

  // 3. Determine actual ratio r and Carnot ratio rC
  let rActual = isNum(rEnergy) ? rEnergy : rMetric;
  let rCarnot = (isNum(Tc) && isNum(Th)) ? Tc / Th : NaN;

  // In Carnot (reversible) mode, couple temperatures <-> performance ratio r
  let solvedTc = false, solvedTh = false;
  if (isCarnot) {
    if (isNum(rCarnot) && isNum(rActual) && !relClose(rCarnot, rActual)) {
      setOut('engOut', `Conflicting Carnot inputs: T_C/T_H = ${fmt(rCarnot, 4)} (e_C = ${fmt((1 - rCarnot) * 100, 3)}%), but entered flows/metric give |Q_C|/|Q_H| = ${fmt(rActual, 4)} (e = ${fmt((1 - rActual) * 100, 3)}%). Uncheck Carnot for a real (irreversible) machine.`, 'err');
      return;
    }
    if (!isNum(rActual) && isNum(rCarnot)) rActual = rCarnot;
    if (!isNum(rCarnot) && isNum(rActual)) {
      rCarnot = rActual;
      if (isNum(Tc) && !isNum(Th)) { Th = Tc / rCarnot; solvedTh = true; }
      else if (isNum(Th) && !isNum(Tc)) { Tc = Th * rCarnot; solvedTc = true; }
    }
  }

  // 4. Complete energy/power triad if 1 energy + rActual are known
  if (isNum(rActual) && !(isNum(Qh) && isNum(Qc) && isNum(W))) {
    if (isNum(Qh)) { Qc = rActual * Qh; W = (1 - rActual) * Qh; }
    else if (isNum(Qc)) { Qh = Qc / rActual; W = Qc * (1 - rActual) / rActual; }
    else if (isNum(W)) { Qh = W / (1 - rActual); Qc = W * rActual / (1 - rActual); }
  }

  // 5. Assemble outputs
  const items = [];
  const hasTemps = isNum(Tc) && isNum(Th);
  const hasActual = isNum(rActual);
  const hasEnergy = isNum(Qh) && isNum(Qc) && isNum(W);

  if (!hasTemps && !hasActual) {
    setOut('engOut', 'Enter at least: both temperatures (T_C, T_H), any 2 of (|Q_H|, |Q_C|, |W|), a performance metric (e, K_R, or K_P), or 1 temperature + metric with Carnot checked.', 'err');
    return;
  }

  if (solvedTc) items.push(['Solved $T_{\\text{cold}}$ (Carnot)', `${fmt(Tc, 4)} K (${fmt(Tc - 273.15, 3)} °C)`, true]);
  if (solvedTh) items.push(['Solved $T_{\\text{hot}}$ (Carnot)', `${fmt(Th, 4)} K (${fmt(Th - 273.15, 3)} °C)`, true]);

  if (hasEnergy) {
    items.push(['Hot Side $|Q_H|$', `${fmt(Qh, 5)} ${u}`, true]);
    items.push(['Cold Side $|Q_C|$', `${fmt(Qc, 5)} ${u}`, true]);
    items.push(['Work / Power $|W|$', `${fmt(W, 5)} ${u}`, true]);
  }

  let eC = NaN, krC = NaN, kpC = NaN;
  if (hasTemps) {
    eC = 1 - Tc / Th;
    krC = Tc / (Th - Tc);
    kpC = Th / (Th - Tc);
    items.push(['Carnot Engine $e_{\\text{Carnot}}$', `${fmt(eC * 100, 4)}% (${fmt(eC, 4)})`]);
    items.push(['Carnot Fridge $K_{R,\\text{Carnot}}$', fmt(krC, 4)]);
    items.push(['Carnot Heat Pump $K_{P,\\text{Carnot}}$', fmt(kpC, 4)]);
  }

  let secondLawMsg = '';
  let secondLawViolation = false;
  if (hasActual) {
    const eReal = 1 - rActual;
    const krReal = rActual / (1 - rActual);
    const kpReal = 1 / (1 - rActual);
    const pctE = hasTemps ? ` (${fmt(eReal / eC * 100, 3)}% of Carnot)` : '';
    const pctKr = hasTemps ? ` (${fmt(krReal / krC * 100, 3)}% of Carnot)` : '';
    const pctKp = hasTemps ? ` (${fmt(kpReal / kpC * 100, 3)}% of Carnot)` : '';

    items.push(['Engine Efficiency $e = |W|/|Q_H|$', `${fmt(eReal * 100, 4)}% (${fmt(eReal, 4)})${pctE}`, !isCarnot]);
    items.push(['Fridge COP $K_R = |Q_C|/|W|$', `${fmt(krReal, 4)}${pctKr}`, true]);
    items.push(['Heat Pump COP $K_P = |Q_H|/|W| = K_R + 1$', `${fmt(kpReal, 4)}${pctKp}`, true]);
    items.push(['Heat Ratio $|Q_C| / |Q_H|$', fmt(rActual, 5)]);

    if (hasTemps) {
      if (Math.abs(rActual - rCarnot) <= 1e-6) {
        items.push(['2nd Law Check', 'At Carnot (reversible) limit ($\\Delta S_{\\text{univ}} = 0$)']);
      } else if (rActual < rCarnot) {
        items.push(['2nd Law Check', 'Valid Fridge / Heat Pump ($K \\le K_{\\text{Carnot}}$); impossible as Heat Engine ($e \\gt e_{\\text{Carnot}}$)']);
        if (isNum(metricVal) && (metricType === 'e' || metricType === 'epct')) {
          secondLawViolation = true;
          secondLawMsg = `Entered Heat Engine efficiency e = ${fmt(eReal * 100, 3)}% exceeds Carnot limit e_C = ${fmt(eC * 100, 3)}% for T_C = ${fmt(Tc, 2)} K, T_H = ${fmt(Th, 2)} K.`;
        }
      } else {
        items.push(['2nd Law Check', 'Valid Heat Engine ($e \\le e_{\\text{Carnot}}$); impossible as Fridge / Heat Pump ($K \\gt K_{\\text{Carnot}}$)']);
        if (isNum(metricVal) && (metricType === 'kr' || metricType === 'kp')) {
          secondLawViolation = true;
          secondLawMsg = `Entered COP (K_R = ${fmt(krReal, 3)}, K_P = ${fmt(kpReal, 3)}) exceeds Carnot limit (K_R,C = ${fmt(krC, 3)}, K_P,C = ${fmt(kpC, 3)}) for T_C = ${fmt(Tc, 2)} K, T_H = ${fmt(Th, 2)} K.`;
        }
      }
    }
  }

  let html = resGrid(items);
  if (secondLawViolation) {
    html = `<div class="callout trap" style="margin-bottom:8px"><strong>2nd Law Violation (Impossible Machine!):</strong> ${secondLawMsg}</div>` + html;
  }
  setOut('engOut', html, secondLawViolation ? 'warn' : 'ok');
}
function clearEngines() {
  clearInputs(['engTc', 'engTh', 'engQh', 'engQc', 'engW', 'engKp']);
  if ($('engCarnot')) $('engCarnot').checked = false;
  setOut('engOut', 'Cleared — enter any consistent subset of temperatures, flows, or performance metric.', 'warn');
}
function presetQ13() {
  $('engTc').value = '-18'; $('engTcu').value = 'C';
  $('engTh').value = '23'; $('engThu').value = 'C';
  if ($('engUnit')) $('engUnit').value = 'W';
  $('engQh').value = ''; $('engQc').value = '192'; $('engW').value = '60'; $('engKp').value = '';
  if ($('engCarnot')) $('engCarnot').checked = false;
  calcEngines();
}
function presetQ17() {
  clearInputs(['engTc', 'engTh', 'engQh', 'engQc', 'engW']);
  if ($('engMetricType')) $('engMetricType').value = 'kp';
  $('engKp').value = '4.3';
  if ($('engCarnot')) $('engCarnot').checked = false;
  calcEngines();
}
function presetCarnotTh() {
  $('engTc').value = '20'; $('engTcu').value = 'C';
  $('engTh').value = ''; $('engThu').value = 'C';
  if ($('engUnit')) $('engUnit').value = 'W';
  $('engQh').value = ''; $('engQc').value = ''; $('engW').value = '500';
  if ($('engMetricType')) $('engMetricType').value = 'epct';
  $('engKp').value = '40';
  if ($('engCarnot')) $('engCarnot').checked = true;
  calcEngines();
}

function calcCascaded() {
  const Qh = num('casQh'), Qc = num('casQc'), Qc2 = num('casQc2');
  if (![Qh, Qc, Qc2].every(isNum) || Qh <= 0 || Qc <= 0 || Qc2 < 0 || Qh < Qc || Qc < Qc2) {
    setOut('casOut', 'Enter valid positive heat flows with |Q_h| ≥ |Q_c| ≥ |Q_c2| ≥ 0.', 'err');
    return;
  }
  const W1 = Qh - Qc, W2 = Qc - Qc2, Wtot = W1 + W2, e = Wtot / Qh;
  setOut('casOut', resGrid([
    ['Stage 1 Work $W_1 = Q_h - Q_c$', `${fmt(W1)} J (e₁ = ${fmt(W1 / Qh * 100, 3)}%)`],
    ['Stage 2 Work $W_2 = Q_c - Q_{c2}$', `${fmt(W2)} J (e₂ = ${fmt(W2 / Qc * 100, 3)}%)`],
    ['Combined Efficiency $e = (Q_h - Q_{c2})/Q_h$', `${fmt(e, 5)} = ${fmt(e * 100, 3)}%`, true]
  ]), 'ok');
}

function calcEntropy() {
  const mode = $('entMode').value, a = num('entA'), b = num('entB'), T1 = num('entT1'), T2 = num('entT2'), V1 = num('entV1'), V2 = num('entV2'), rev = $('entRev').value;
  let dS_sys = 0;
  if (mode === 'gas') {
    const CV = 0.5 * b * PHYS.R;
    dS_sys = a * CV * Math.log(T2 / T1) + a * PHYS.R * Math.log(V2 / V1);
  } else if (mode === 'iso') {
    dS_sys = a / T1;
  } else {
    dS_sys = a * b * Math.log(T2 / T1);
  }
  const sysTrend = Math.abs(dS_sys) < 1e-12 ? 'Constant (0)' : dS_sys > 0 ? 'INCREASES (> 0)' : 'DECREASES (< 0)';
  const univTxt = rev === 'rev' ? '0 (CONSTANT — reversible process in eq. with reservoir!)' : '> 0 (INCREASES — irreversible process!)';
  setOut('entOut', resGrid([
    ['$\\Delta S_{\\text{system}}$', `${fmt(dS_sys, 5)} J/K → ${sysTrend}`, true],
    ['$\\Delta S_{\\text{surroundings}}$ (if rev)', `${fmt(-dS_sys, 5)} J/K`],
    ['$\\Delta S_{\\text{universe}}$ (2nd Law)', univTxt, true]
  ]), 'ok');
}

