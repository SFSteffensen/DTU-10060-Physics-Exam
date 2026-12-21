// ---------- 9. ELLIPTICAL ORBIT FOCUS DEDUCE ----------
function drawDgOrbit() {
  const pc = prepCanvas('dgOrbCanvas', 540, 360);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const orient = $('dgOrbOrient').value, fast = $('dgOrbFast').value;
  const e = Math.min(0.75, Math.max(0.1, isNum(num('dgOrbE')) ? num('dgOrbE') : 0.55));
  const ccw = $('dgOrbDir').value === 'ccw';
  const a = orient === 'horiz' ? Math.min(w * 0.37, 190) : Math.min(h * 0.36, 130);
  const b = a * Math.sqrt(1 - e * e), cF = a * e, cx = w / 2, cy = h / 2;

  ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(cx, cy, orient === 'horiz' ? a : b, orient === 'horiz' ? b : a, 0, 0, Math.PI * 2); ctx.stroke();

  const fSign = (orient === 'horiz' ? (fast === 'right' ? 1 : -1) : (fast === 'top' ? -1 : 1));
  const fx = cx + (orient === 'horiz' ? fSign * cF : 0);
  const fy = cy + (orient === 'horiz' ? 0 : fSign * cF);
  const pts = orient === 'horiz'
    ? [['A', cx, cy - b * 0.72], ['B', cx - cF, cy], ['C', cx, cy], ['D', cx + cF, cy], ['E', cx, cy + b * 0.72]]
    : [['A', cx, cy - cF], ['B', cx - b * 0.72, cy], ['C', cx, cy], ['D', cx + b * 0.72, cy], ['E', cx, cy + cF]];
  let earthLbl = 'D';
  pts.forEach(([lbl, px, py]) => {
    const isE = Math.hypot(px - fx, py - fy) < 3;
    if (isE) earthLbl = lbl;
    ctx.fillStyle = isE ? col.ok : col.err;
    ctx.beginPath(); ctx.arc(px, py, isE ? 9 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col.ink; ctx.font = isE ? 'bold 13px sans-serif' : '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(lbl + (isE ? ' (Earth!)' : ''), px, py + (isE ? 23 : 18));
  });

  [0.45, 1.45, 2.35, 3.14, 4.15, 5.4].forEach(th => {
    const ex = orient === 'horiz' ? a * Math.cos(th) : b * Math.cos(th);
    const ey = orient === 'horiz' ? -b * Math.sin(th) : -a * Math.sin(th);
    const px = cx + ex, py = cy + ey, r = Math.hypot(px - fx, py - fy);
    const v = Math.sqrt(Math.max(0.05, 2 / r - 1 / a)) * Math.sqrt(a);
    let tx = orient === 'horiz' ? -a * Math.sin(th) : -b * Math.sin(th);
    let ty = orient === 'horiz' ? -b * Math.cos(th) : -a * Math.cos(th);
    if (!ccw) { tx = -tx; ty = -ty; }
    const tl = Math.hypot(tx, ty);
    ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
    drawVecArrow(ctx, px, py, px + (tx / tl) * v * 36, py + (ty / tl) * v * 36, col.accent, 2.2, false, 8);
  });

  setOut('dgOrbOut', resGrid([
    ['Earth Location (Kepler 1st & 2nd)', `Focus ${earthLbl}`, true],
    ['Speed Ratio v_perigee / v_apogee', `${fmt((1 + e) / (1 - e), 4)}  (= (1+e)/(1−e))`, true],
    ['Why Not Center / Minor Axis?', 'Center (C) and minor-axis points violate Kepler 1; satellite is fastest closest to the occupied focus!']
  ]), 'ok');
}
function presetDgOrb2024Q9() {
  $('dgOrbOrient').value = 'horiz'; $('dgOrbFast').value = 'right'; $('dgOrbE').value = '0.55'; $('dgOrbDir').value = 'ccw'; drawDgOrbit();
}

