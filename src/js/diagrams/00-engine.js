// ============================================================================
//  VISUAL DIAGRAM STUDIO ENGINE (11 INTERACTIVE SKETCHPADS) & EM W1–W6 EXTRAS
// ============================================================================
function prepCanvas(canvasId, fallbackW = 540, fallbackH = 340) {
  const c = $(canvasId);
  if (!c) return null;
  const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth || fallbackW;
  const h = c.clientHeight || fallbackH;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const col = getCanvasColors();
  ctx.fillStyle = col.bg;
  ctx.fillRect(0, 0, w, h);
  return { c, ctx, w, h, col };
}

function drawVecArrow(ctx, x1, y1, x2, y2, color, width = 2.4, dashed = false, head = 9) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawFieldSymbol(ctx, x, y, type, color, r = 9) {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  if (type === 'in') {
    const d = r * 0.56;
    ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function compassLabel(vx, vy) {
  const m = Math.hypot(vx, vy);
  if (m < 1e-3) return 'ZERO (0)';
  let deg = Math.atan2(vy, vx) * 180 / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = [
    [0, 'Right (→, 0°)'], [45, 'Up-Right (↗, 45°)'], [90, 'Up (↑, 90°)'],
    [135, 'Up-Left (↖, 135°)'], [180, 'Left (←, 180°)'], [225, 'Down-Left (↙, 225°)'],
    [270, 'Down (↓, 270°)'], [315, 'Down-Right (↘, 315°)'], [360, 'Right (→, 0°)']
  ];
  let best = dirs[0];
  for (const d of dirs) if (Math.abs(deg - d[0]) < Math.abs(deg - best[0])) best = d;
  const off = Math.abs(deg - best[0]);
  if (off < 0.05) return best[1];
  // Near a compass direction: keep its word and arrow, but print the true angle
  const exact = `${Number(deg.toFixed(1))}°`;
  return off < 12 ? best[1].replace(/\d+°/, exact) : exact;
}

function drawGrid2D(ctx, w, h, lim, col) {
  const side = Math.min(w - 56, h - 46);
  const scale = side / (2 * lim);
  const cx = w / 2, cy = h / 2;
  const sx = x => cx + x * scale;
  const sy = y => cy - y * scale;
  ctx.strokeStyle = col.grid; ctx.lineWidth = 1;
  ctx.fillStyle = col.axis; ctx.font = '10.5px ui-monospace, Menlo, monospace';
  const step = lim <= 2.2 ? 0.5 : 1;
  for (let v = -lim; v <= lim + 1e-9; v += step) {
    const px = sx(v), py = sy(v);
    ctx.beginPath(); ctx.moveTo(px, sy(lim)); ctx.lineTo(px, sy(-lim)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx(-lim), py); ctx.lineTo(sx(lim), py); ctx.stroke();
    if (Math.abs(v - Math.round(v)) < 1e-6 || (lim <= 2 && Math.abs(v * 2 - Math.round(v * 2)) < 1e-6)) {
      ctx.textAlign = 'center'; ctx.fillText(fmt(v, 2), px, sy(-lim) + 14);
      if (Math.abs(v) > 1e-6) { ctx.textAlign = 'right'; ctx.fillText(fmt(v, 2), sx(-lim) - 5, py + 4); }
    }
  }
  ctx.strokeStyle = col.axis; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx(-lim), cy); ctx.lineTo(sx(lim), cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, sy(lim)); ctx.lineTo(cx, sy(-lim)); ctx.stroke();
  return { sx, sy, cx, cy, scale, lim, invX: px => (px - cx) / scale, invY: py => (cy - py) / scale };
}

let activeDiagPane = 'dg-elec';
function switchDiagramTab(paneId, btn) {
  activeDiagPane = paneId;
  document.querySelectorAll('#mod-diagrams .diag-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('#diagTabBar .pill-btn').forEach(b => b.classList.remove('active'));
  const target = $(paneId);
  if (target) target.classList.add('active');
  const b = btn || document.querySelector(`#diagTabBar .pill-btn[data-pane="${paneId}"]`);
  if (b) b.classList.add('active');
  drawActiveDiagram();
}
function openDiagram(paneId) {
  switchMod('mod-diagrams');
  switchDiagramTab(paneId);
}
function drawActiveDiagram() {
  const fnMap = {
    'dg-elec': drawDgElec, 'dg-wires': drawDgWires, 'dg-btraj': drawDgBtraj,
    'dg-ang': drawDgAng, 'dg-torque': drawDgTorque, 'dg-fbd': drawDgFbd,
    'dg-kin': drawDgKin, 'dg-pulley': drawDgPulley, 'dg-orbit': drawDgOrbit,
    'dg-induct': drawDgInduct, 'dg-efield': () => { drawDgEfield(); drawDgThermo(); }
  };
  if (fnMap[activeDiagPane]) fnMap[activeDiagPane]();
}

