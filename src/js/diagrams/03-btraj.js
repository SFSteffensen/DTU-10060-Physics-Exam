// ---------- 3. CHARGED PARTICLE TRAJECTORY IN 1- OR 2-REGION B-FIELDS ----------
// Curvature inputs are the particle's own turn (driver's view), so they rotate with the entry velocity:
// F = q v × B  ⇒  q > 0 circles CCW (a LEFT turn) in ⊗ and CW (a RIGHT turn) in ⊙; q < 0 reverses both.
// The scene is drawn in a local frame where v points up, then rotated onto the page to match dgBtV.
const DG_BT_DIRS = {
  up:    { ang: 0,            name: 'UP (+y)',    leftOnPage: 'LEFT',  rightOnPage: 'RIGHT' },
  right: { ang: Math.PI / 2,  name: 'RIGHT (+x)', leftOnPage: 'UP',    rightOnPage: 'DOWN' },
  down:  { ang: Math.PI,      name: 'DOWN (−y)',  leftOnPage: 'RIGHT', rightOnPage: 'LEFT' },
  left:  { ang: -Math.PI / 2, name: 'LEFT (−x)',  leftOnPage: 'DOWN',  rightOnPage: 'UP' },
};
function drawDgBtraj() {
  const pc = prepCanvas('dgBtCanvas', 540, 370);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const dirKey = DG_BT_DIRS[$('dgBtV').value] ? $('dgBtV').value : 'up';
  const dir = DG_BT_DIRS[dirKey];
  const know = $('dgBtKnow').value;
  const c1 = $('dgBtC1').value, c2 = $('dgBtC2').value, rad = $('dgBtRad').value;
  const bend1 = (c1 === 'left' || c1 === 'spiral_in_left' || c1 === 'ccw_circle') ? 1 : -1; // +1 = left turn (CCW)
  let qSign = 0, b1Sign = 0;
  if (know === 'B1_in') { b1Sign = -1; qSign = bend1; }
  else if (know === 'B1_out') { b1Sign = +1; qSign = -bend1; }
  else if (know === 'q_pos') { qSign = +1; b1Sign = -bend1; }
  else { qSign = -1; b1Sign = bend1; }

  let b2Sign = 0;
  if (c2 !== 'none') b2Sign = -(c2 === 'left' ? 1 : -1) * qSign;

  // Local frame (v points to local −y). Horizontal entry: the frame is rotated 90°, so size it to fit.
  const horiz = dirKey === 'left' || dirKey === 'right';
  const s = horiz ? Math.min(1, h / w) : 1;
  const W = horiz ? h / s : w, H = horiz ? w / s : h;
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(dir.ang); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  const labels = [];

  const splitY = H * 0.48, hasR2 = c2 !== 'none';
  ctx.fillStyle = b1Sign > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(59,130,246,0.08)';
  ctx.fillRect(14, hasR2 ? splitY : 14, W - 28, hasR2 ? H - splitY - 14 : H - 28);
  if (hasR2) {
    ctx.fillStyle = b2Sign > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(59,130,246,0.08)';
    ctx.fillRect(14, 14, W - 28, splitY - 14);
    ctx.strokeStyle = col.axis; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(14, splitY); ctx.lineTo(W - 14, splitY); ctx.stroke();
    ctx.setLineDash([]);
  }
  const drawSymbols = (y0, y1, sym) => {
    for (let x = 44; x < W - 30; x += 62) {
      for (let y = y0 + 28; y < y1 - 14; y += 54) drawFieldSymbol(ctx, x, y, sym, col.axis, 7.5);
    }
  };
  drawSymbols(hasR2 ? splitY : 14, H - 14, b1Sign > 0 ? 'out' : 'in');
  if (hasR2) drawSymbols(14, splitY, b2Sign > 0 ? 'out' : 'in');

  const r1Mid = hasR2 ? (splitY + H - 14) / 2 : H * 0.72;
  labels.push([`Region 1: B₁ ${b1Sign > 0 ? '⊙ OUT' : '⊗ INTO'}`, 96, r1Mid]);
  if (hasR2) labels.push([`Region 2: B₂ ${b2Sign > 0 ? '⊙ OUT' : '⊗ INTO'}`, 96, (14 + splitY) / 2]);

  const cx = W / 2;
  ctx.strokeStyle = col.err; ctx.lineWidth = 3.0; ctx.beginPath();
  if (c1 === 'spiral_in_right' || c1 === 'spiral_in_left') {
    const sd = c1 === 'spiral_in_right' ? 1 : -1;
    for (let i = 0; i <= 180; i++) {
      const th = i * 0.085, r = Math.max(8, 120 * Math.exp(-th * 0.14));
      const x = cx + sd * (120 - r * Math.cos(th)), y = H / 2 + 40 - r * Math.sin(th);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    drawVecArrow(ctx, cx, H / 2 + 100, cx, H / 2 + 50, col.accent, 2.5, false, 8);
  } else if (c1 === 'ccw_circle') {
    ctx.arc(cx, H / 2, 92, 0, Math.PI * 2); ctx.stroke();
    drawVecArrow(ctx, cx + 92, H / 2 + 12, cx + 92, H / 2 - 34, col.accent, 2.5, false, 8);
    drawVecArrow(ctx, cx + 92, H / 2, cx + 44, H / 2, col.ok, 2.3, false, 8);
  } else {
    const r2 = rad === 'r2_lt_r1' ? 50 : rad === 'r2_gt_r1' ? 132 : 96;
    const s1 = bend1 > 0 ? -1 : 1, startY = H - 34, midX = cx + s1 * Math.max(48, H * (hasR2 ? 0.13 : 0.2)), midY = hasR2 ? splitY : 44;
    ctx.moveTo(cx, startY);
    ctx.quadraticCurveTo(cx, (startY + midY) / 2, midX, midY);
    if (hasR2) {
      const s2 = c2 === 'left' ? -1 : 1;
      ctx.quadraticCurveTo(midX + s2 * r2 * 0.05, Math.max(26, midY - r2 * 1.15), midX + s2 * r2 * 0.85, Math.max(26, midY - r2 * 1.15));
    }
    ctx.stroke();
    drawVecArrow(ctx, cx, startY, cx, startY - 46, col.accent, 2.6, false, 9);
    labels.push(['v', cx + 14, startY - 30]);
  }

  // Labels: counter-rotate so text stays upright on the page.
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [txt, x, y] of labels) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-dir.ang); ctx.scale(1 / s, 1 / s);
    const tw = ctx.measureText(txt).width;
    ctx.fillStyle = col.bg; ctx.globalAlpha = 0.85; ctx.fillRect(-tw / 2 - 4, -9, tw + 8, 18); ctx.globalAlpha = 1;
    ctx.fillStyle = col.ink; ctx.fillText(txt, 0, 0);
    ctx.restore();
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

  const turn1 = bend1 > 0 ? 'LEFT' : 'RIGHT';
  const page1 = bend1 > 0 ? dir.leftOnPage : dir.rightOnPage;
  const pathTxt = c1 === 'ccw_circle' ? 'Counterclockwise circle (↺) on the page'
    : `Enters heading ${dir.name}, bends toward the page's ${page1} (a ${turn1} turn for the particle${c1.startsWith('spiral_in') ? ', spiralling inward' : ''})`;
  const cmpB = rad === 'r2_lt_r1' ? '|B₁| < |B₂|  (tighter radius = stronger B!)' : rad === 'r2_gt_r1' ? '|B₁| > |B₂|' : '|B₁| = |B₂|';
  const items = [
    ['Deduced Charge Sign q', qSign > 0 ? 'POSITIVE (q > 0)' : 'NEGATIVE (q < 0 / e⁻)', true],
    ['Region 1 Field B₁', b1Sign > 0 ? 'OUT of page (⊙, +z)' : 'INTO page (⊗, −z)', true],
    ['Path on the Page', pathTxt]
  ];
  if (hasR2) {
    items.push(['Region 2 Field B₂', b2Sign > 0 ? 'OUT of page (⊙, +z)' : 'INTO page (⊗, −z)', true]);
    items.push(['Field Strength Comparison', cmpB, true]);
  }
  if (c1 === 'ccw_circle') items.push(['Other field that gives this circle', `A fixed ${qSign > 0 ? 'NEGATIVE' : 'POSITIVE'} point charge (opposite sign to q) at the centre also works: the Coulomb force points to the centre. A uniform $E$ field or an infinite charged plane cannot (their force has a fixed direction).`]);
  if (c1.startsWith('spiral_in')) items.push(['Time-Varying |B(t)|', 'INCREASING with time (r = mv/(qB) shrinks!)', true]);
  items.push(['Rule (F = qv×B)', 'q > 0: ⊗ → CCW (left turn), ⊙ → CW (right turn). q < 0 reverses both. Left/right = the particle\'s own turn, so the deduced sign does not depend on the entry direction.']);
  setOut('dgBtOut', resGrid(items), 'ok');
  calcBBox();
}
// Ion enters mid-height on the left edge moving right. Circle: x = r sinθ, |y| = r(1 − cosθ); the first edge reached wins.
function calcBBox() {
  const m = num('dgBoxM') * PHYS.u, v = num('dgBoxV'), B = num('dgBoxB');
  const [W, H] = $('dgBoxWH').value.split(/[,\s]+/).filter(Boolean).map(x => Number(x) / 100);
  if (![m, v, B, W, H].every(x => x > 0)) { setOut('dgBoxOut', 'Enter mass, speed, $B$ and box $W$, $H$ (all positive).', 'err'); return; }
  const r = m * v / (PHYS.e * B);
  const way = ($('dgBoxQ').value === 'neg' ? -1 : 1) * ($('dgBoxBd').value === 'in' ? 1 : -1) > 0 ? 'UP' : 'DOWN';
  const cm = x => `${fmt(x * 100, 3)} cm`;
  const thFar = r > W ? Math.asin(W / r) : Infinity;
  const thSide = 2 * r > H / 2 ? Math.acos(1 - H / (2 * r)) : Infinity;
  let edge, where;
  if (thSide === Infinity && thFar === Infinity) {
    edge = 'ENTRY (left) edge, after a half circle';
    where = `$2r =$ ${cm(2 * r)} ${way === 'UP' ? 'above' : 'below'} the entry point`;
  } else if (thSide < thFar) {
    edge = way === 'UP' ? 'TOP edge' : 'BOTTOM edge';
    const x = r * Math.sin(thSide);
    where = `$x =$ ${cm(x)} from the entry edge; straight-line distance from entry ${cm(Math.hypot(x, H / 2))}`;
  } else {
    edge = 'FAR (right) edge';
    const y = r * (1 - Math.cos(thFar));
    where = `$y =$ ${cm(y)} ${way === 'UP' ? 'above' : 'below'} entry height; straight-line distance from entry ${cm(Math.hypot(W, y))}`;
  }
  setOut('dgBoxOut', resGrid([
    ['Cyclotron Radius $r = mv/(eB)$', `${fmt(r * 100, 4)} cm`, true],
    ['Bends', `${way} (entering to the right)`, true],
    ['Leaves through', edge, true],
    ['Exit point', where, true]
  ]), 'ok');
}
function presetDgBt2025Q21() {
  $('dgBtV').value = 'up'; $('dgBtKnow').value = 'B1_in'; $('dgBtC1').value = 'left';
  $('dgBtC2').value = 'right'; $('dgBtRad').value = 'r2_lt_r1'; drawDgBtraj();
}
function presetDgBt2024Q25() {
  $('dgBtV').value = 'up'; $('dgBtKnow').value = 'q_neg'; $('dgBtC1').value = 'spiral_in_right';
  $('dgBtC2').value = 'none'; drawDgBtraj();
}
function presetDgBt2024Q21() {
  $('dgBtV').value = 'up'; $('dgBtKnow').value = 'q_neg'; $('dgBtC1').value = 'ccw_circle';
  $('dgBtC2').value = 'none'; drawDgBtraj();
}
function presetDgBtTrainQ20() {
  $('dgBtV').value = 'right'; $('dgBtKnow').value = 'q_neg'; $('dgBtC1').value = 'right';
  $('dgBtC2').value = 'none';
  $('dgBoxQ').value = 'neg'; $('dgBoxBd').value = 'in';
  $('dgBoxM').value = '35'; $('dgBoxV').value = '2.76e4'; $('dgBoxB').value = '1.0'; $('dgBoxWH').value = '5, 10';
  drawDgBtraj();
}

