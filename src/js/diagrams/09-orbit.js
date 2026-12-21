// ---------- 9. ELLIPTICAL ORBIT FOCUS DEDUCE ----------
function drawDgOrbit() {
  const pc = prepCanvas('dgOrbCanvas', 540, 360);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const orient = $('dgOrbOrient').value, fast = $('dgOrbFast').value;
  const e = isNum(num('dgOrbE')) ? num('dgOrbE') : 0.55;
  if (e < 0 || e >= 1) { setOut('dgOrbOut', 'An ellipse needs 0 ≤ e &lt; 1.', 'err'); return; }
  if (e > 0 && (orient === 'horiz') !== (fast === 'left' || fast === 'right')) {
    setOut('dgOrbOut', orient === 'horiz' ? 'With a horizontal major axis the longest arrows are on the Left or Right side. Change one of the two choices.'
      : 'With a vertical major axis the longest arrows are on the Top or Bottom side. Change one of the two choices.', 'err');
    return;
  }
  const eDraw = e === 0 ? 0 : Math.min(0.75, Math.max(0.1, e));   // drawing only
  const ccw = $('dgOrbDir').value === 'ccw';
  // a nearly round horizontal ellipse must still fit the canvas height
  const a = orient === 'horiz' ? Math.min(w * 0.37, 190, h * 0.45 / Math.sqrt(1 - eDraw * eDraw)) : Math.min(h * 0.36, 130);
  const b = a * Math.sqrt(1 - eDraw * eDraw), cF = a * eDraw, cx = w / 2, cy = h / 2;

  ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(cx, cy, orient === 'horiz' ? a : b, orient === 'horiz' ? b : a, 0, 0, Math.PI * 2); ctx.stroke();

  const fSign = (orient === 'horiz' ? (fast === 'right' ? 1 : -1) : (fast === 'top' ? -1 : 1));
  const fx = cx + (orient === 'horiz' ? fSign * cF : 0);
  const fy = cy + (orient === 'horiz' ? 0 : fSign * cF);
  const pts = orient === 'horiz'
    ? [['A', cx, cy - b * 0.72], ['B', cx - cF, cy], ['C', cx, cy], ['D', cx + cF, cy], ['E', cx, cy + b * 0.72]]
    : [['A', cx, cy - cF], ['B', cx - b * 0.72, cy], ['C', cx, cy], ['D', cx + b * 0.72, cy], ['E', cx, cy + cF]];
  let earthLbl = 'D';
  if (e === 0) { earthLbl = 'C'; pts.splice(0, pts.length, ['C', cx, cy]); }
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

  const ratio = ['Speed Ratio v_perigee / v_apogee', `${fmt((1 + e) / (1 - e), 4)}  (= (1+e)/(1−e))`, true];
  const clamped = eDraw !== e ? [['Drawing', `Drawn with e = ${eDraw} to stay readable; the numbers use e = ${e}.`]] : [];
  setOut('dgOrbOut', resGrid(e === 0 ? [
    ['Earth Location', 'Centre C (circle: both foci coincide)', true], ratio,
    ['Longest Arrows', 'None: the speed is the same everywhere on a circular orbit.']
  ] : [
    ['Earth Location (Kepler 1st & 2nd)', `Focus ${earthLbl}`, true], ratio,
    ['Why Not Center / Minor Axis?', 'Center (C) and minor-axis points violate Kepler 1; satellite is fastest closest to the occupied focus!'],
    ...clamped
  ]), 'ok');
}
function presetDgOrb2024Q9() {
  $('dgOrbOrient').value = 'horiz'; $('dgOrbFast').value = 'right'; $('dgOrbE').value = '0.55'; $('dgOrbDir').value = 'ccw'; drawDgOrbit();
}

