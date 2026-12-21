// ---------- 11. E-FIELD LINES & THERMO DEVICE SCHEMATIC VALIDATOR ----------
function drawDgEfield() {
  const pc = prepCanvas('dgEfCanvas', 460, 220);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const pat = $('dgEfPat').value, dir = $('dgEfDir').value;
  const cy = h / 2, x0 = 36, x1 = w - 36;
  // as in the June 2025 figure: uniform left part, transition in the middle, uniform right part
  const gapL = pat === 'conv_r' ? 34 : pat === 'div_r' ? 14 : 24;
  const gapR = pat === 'conv_r' ? 14 : pat === 'div_r' ? 34 : 24;
  const xa = x0 + (x1 - x0) * 0.4, xb = x0 + (x1 - x0) * 0.62, xm = (xa + xb) / 2;
  const toRight = dir === 'right';
  [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach(k => {
    const yL = cy + k * gapL, yR = cy + k * gapR;
    ctx.strokeStyle = col.warn; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, yL); ctx.lineTo(xa, yL);
    ctx.bezierCurveTo(xm, yL, xm, yR, xb, yR); ctx.lineTo(x1, yR); ctx.stroke();
    const ax = x0 + (x1 - x0) * 0.88;
    drawVecArrow(ctx, ax - (toRight ? 10 : -10), yR, ax + (toRight ? 12 : -12), yR, col.warn, 2.2, false, 7);
  });
  // A above B at the same x, C between them and slightly right, D in the right part; all inside one channel
  const at = f => x0 + (x1 - x0) * f;
  [['A', at(0.14), cy - gapL * 0.25], ['B', at(0.14), cy + gapL * 0.25], ['C', at(0.3), cy], ['D', at(0.76), cy]].forEach(([l, px, py]) => {
    ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(l, px + 5, py + (l === 'A' ? -1 : l === 'B' ? 10 : 4));
  });
  const eCD = pat === 'conv_r' ? '<' : pat === 'div_r' ? '>' : '=';
  setOut('dgEfOut', resGrid([
    ['$|E|$ at A, B (same $x$, same spacing)', '$E_A = E_B$', true],
    ['$|E|$ at C, D (denser lines = stronger)', `$E_C ${eCD === '<' ? '\\lt' : eCD === '>' ? '\\gt' : '='} E_D$`, true],
    ['Potential (drops along $\\vec{E}$)', `$V_C ${toRight ? '\\gt' : '\\lt'} V_D$, and $V_A = V_B$`, true],
    ['Force on $+q$ / $-q$', `+q accelerates ${dir.toUpperCase()} • −q accelerates ${toRight ? 'LEFT' : 'RIGHT'}`]
  ]) + '<div class="callout" style="margin:8px 0 0">Direction: a $+q$ released from rest moves along $\\vec{E}$. June 2025 Q22: it moves right from P, so the field points right.</div>', 'ok');
}

function drawDgThermo() {
  const pc = prepCanvas('dgThCanvas', 460, 220);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const dev = $('dgThDev').value, TH = num('dgThTH'), TC = num('dgThTC');
  let QH = num('dgThQH'), QC = num('dgThQC'), W = num('dgThW');
  if (!isNum(QC) && isNum(QH) && isNum(W)) QC = QH - W;
  const cx = w / 2, cy = h / 2;
  ctx.strokeStyle = col.err; ctx.lineWidth = 2; ctx.strokeRect(cx - 58, 12, 116, 30);
  ctx.strokeStyle = col.accent; ctx.strokeRect(cx - 58, h - 42, 116, 30);
  ctx.strokeStyle = col.ink; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = col.ink; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Hot T_H = ${TH} K`, cx, 31); ctx.fillText(`Cold T_C = ${TC} K`, cx, h - 23);
  ctx.fillText(dev === 'engine' ? 'ENG' : 'HP/FR', cx, cy + 4);
  if (dev === 'engine') {
    drawVecArrow(ctx, cx, 42, cx, cy - 26, col.err, 2.5, false, 8);
    drawVecArrow(ctx, cx, cy + 26, cx, h - 42, col.accent, 2.5, false, 8);
    drawVecArrow(ctx, cx + 26, cy, cx + 92, cy, col.ok, 2.8, false, 8);
  } else {
    drawVecArrow(ctx, cx, h - 42, cx, cy + 26, col.accent, 2.5, false, 8);
    drawVecArrow(ctx, cx, cy - 26, cx, 42, col.err, 2.5, false, 8);
    drawVecArrow(ctx, cx + 92, cy, cx + 26, cy, col.ok, 2.8, false, 8);
  }
  ctx.textAlign = 'left'; ctx.fillText(`Q_H=${QH}`, cx + 10, 62); ctx.fillText(`Q_C=${QC}`, cx + 10, h - 52); ctx.fillText(`W=${W}`, cx + 96, cy + 4);
  const law1 = Math.abs(QH - (QC + W)) < 1e-3;
  const dSuniv = dev === 'engine' ? (QC / TC - QH / TH) : (QH / TH - QC / TC);
  const ok2 = dSuniv >= -1e-6, rev = Math.abs(dSuniv) < 1e-4;
  const metric = dev === 'engine'
    ? `e = ${fmt(W / QH * 100, 3)}% (Carnot max ${fmt((1 - TC / TH) * 100, 3)}%)`
    : `K_R = ${fmt(QC / W, 3)} (Carnot ${fmt(TC / (TH - TC), 3)}) | K_P = ${fmt(QH / W, 3)}`;
  setOut('dgThOut', resGrid([
    ['1st Law (Q_H = Q_C + W)', law1 ? 'SATISFIED ✓' : `VIOLATED! (${QH} ≠ ${QC}+${W})`, law1],
    ['2nd Law (ΔS_univ ≥ 0)', ok2 ? (rev ? 'REVERSIBLE CARNOT (ΔS=0)' : `POSSIBLE (ΔS=${fmt(dSuniv, 4)} kJ/K)`) : `IMPOSSIBLE! (ΔS=${fmt(dSuniv, 4)} < 0)`, ok2],
    ['Efficiency / COP', metric]
  ].concat(dev === 'engine' ? [] : [['Heat pump / fridge signs', '$Q_H = Q_C + W$ ⇒ $Q_H \\gt Q_C$ and $Q_H \\gt W$ always; $Q_C$ vs $W$ can be $\\lt$, $=$ or $\\gt$']])), (law1 && ok2) ? 'ok' : 'err');
}

