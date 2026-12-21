// ---------- 5. 2D DISK TORQUE & RIGID-BODY MOI / PENDULUM ----------
function toggleDgTqMode() {
  const m = $('dgTqMode').value;
  $('dgTqDiskBox').style.display = m === 'disk' ? 'block' : 'none';
  $('dgTqMoiBox').style.display = m === 'moi' ? 'block' : 'none';
}
function drawSingleDisk(canvas, forces, labelText) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 150, h = canvas.clientHeight || 112;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const col = getCanvasColors();
  ctx.fillStyle = col.bg; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.27;
  ctx.strokeStyle = col.ink; ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = col.axis; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();

  let tauSum = 0;
  forces.forEach(f => {
    const rad = f.ang * Math.PI / 180;
    tauSum += f.px * f.F * Math.sin(rad) - f.py * f.F * Math.cos(rad);
    const sx = cx + f.px * R, sy = cy - f.py * R;
    const aLen = R * 0.78 * f.F;
    drawVecArrow(ctx, sx, sy, sx + aLen * Math.cos(rad), sy - aLen * Math.sin(rad), col.accent, 2.2, false, 7);
    ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  });
  if (labelText) {
    ctx.fillStyle = col.ink; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(labelText, 7, 15);
  }
  return tauSum;
}
function drawDgTorque() {
  if ($('dgTqMode').value === 'disk') {
    const forces = $('dgTqForces').value.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const p = l.split(',').map(s => s.trim());
      if (p.length < 4) return null;
      return { px: evalMath(p[0]), py: evalMath(p[1]), F: evalMath(p[2]), ang: evalMath(p[3]) };
    }).filter(Boolean);
    const pc = prepCanvas('dgTqCanvas', 540, 330);
    if (!pc) return;
    const tau = drawSingleDisk(pc.c, forces, '');
    const dir = Math.abs(tau) < 1e-4 ? 'ZERO (0)' : tau > 0 ? 'CCW (↺, +z)' : 'CW (↻, −z)';
    drawSingleDisk(pc.c, forces, `|τ_net| = ${fmt(Math.abs(tau), 4)} R·F  (${dir})`);
    const rows = forces.map((f, i) => {
      const rad = f.ang * Math.PI / 180;
      const t = f.px * f.F * Math.sin(rad) - f.py * f.F * Math.cos(rad);
      return `<tr class="mono"><td>F${i + 1}</td><td>(${fmt(f.px, 2)}, ${fmt(f.py, 2)})</td><td>${fmt(f.F, 3)} @ ${fmt(f.ang, 4)}°</td><td><strong>${fmt(t, 4)} RF</strong></td></tr>`;
    }).join('');
    setOut('dgTqOut', `${resGrid([['Net Torque τ_net', `${fmt(tau, 4)} R·F`, true], ['|τ_net| & Sense', `${fmt(Math.abs(tau), 4)} R·F • ${dir}`, true]])}<div class="tbl-wrap" style="margin-top:6px"><table class="data-tbl"><thead><tr><th>#</th><th>Point (R)</th><th>Force</th><th>τ_z</th></tr></thead><tbody>${rows}</tbody></table></div>`, 'ok');
    return;
  }

  const pc = prepCanvas('dgMoiCanvas', 540, 330);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const pv = $('dgMoiPivot').value.split(/[,\s]+/).filter(Boolean).map(Number);
  const px0 = pv[0] || 0, py0 = pv[1] || 0;
  const els = $('dgMoiList').value.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const p = l.split(',').map(s => s.trim());
    const t = p[0].toLowerCase();
    if (t === 'mass' && p.length >= 4) return { t, m: +p[1], x: +p[2], y: +p[3] };
    if (t === 'rod' && p.length >= 6) return { t, m: +p[1], x1: +p[2], y1: +p[3], x2: +p[4], y2: +p[5] };
    return null;
  }).filter(Boolean);

  const coords = els.flatMap(e => e.t === 'mass' ? [Math.abs(e.x), Math.abs(e.y)] : [Math.abs(e.x1), Math.abs(e.y1), Math.abs(e.x2), Math.abs(e.y2)]);
  const lim = Math.max(1.5, Math.ceil((Math.max(1, ...coords) + 0.3) * 2) / 2);
  const xf = drawGrid2D(ctx, w, h, lim, col);

  let Mtot = 0, Mx = 0, My = 0, I = 0;
  els.forEach(e => {
    Mtot += e.m;
    if (e.t === 'mass') {
      Mx += e.m * e.x; My += e.m * e.y;
      I += e.m * ((e.x - px0) ** 2 + (e.y - py0) ** 2);
      ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(xf.sx(e.x), xf.sy(e.y), 7, 0, Math.PI * 2); ctx.fill();
    } else {
      const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
      const cx = (e.x1 + e.x2) / 2, cy = (e.y1 + e.y2) / 2;
      Mx += e.m * cx; My += e.m * cy;
      I += (e.m * len * len) / 12 + e.m * ((cx - px0) ** 2 + (cy - py0) ** 2);
      ctx.strokeStyle = col.accent; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(xf.sx(e.x1), xf.sy(e.y1)); ctx.lineTo(xf.sx(e.x2), xf.sy(e.y2)); ctx.stroke();
    }
  });
  const cmx = Mx / Mtot, cmy = My / Mtot, dcm = Math.hypot(cmx - px0, cmy - py0);
  drawFieldSymbol(ctx, xf.sx(px0), xf.sy(py0), 'out', col.err, 8);
  ctx.fillStyle = col.ok; ctx.beginPath(); ctx.arc(xf.sx(cmx), xf.sy(cmy), 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col.ok; ctx.font = 'bold 11px sans-serif'; ctx.fillText('CM', xf.sx(cmx) + 8, xf.sy(cmy) + 4);
  const ratio = dcm > 1e-6 ? I / (Mtot * dcm) : NaN;
  setOut('dgMoiOut', resGrid([
    ['Moment of Inertia I_pivot', `${fmt(I, 5)} m·L²`, true],
    ['Total Mass & CM distance d', `M = ${fmt(Mtot, 3)} m  |  d_cm = ${fmt(dcm, 4)} L`],
    ['Pendulum Factor I/(M·d)', isNum(ratio) ? `${fmt(ratio, 5)} L  (T = 2π√(${fmt(ratio, 4)}·L/g))` : '∞ (balanced at CM)', true]
  ]), 'ok');
}
function presetDgTq2025Q9() {
  $('dgTqMode').value = 'disk'; toggleDgTqMode();
  const s2 = Math.SQRT2;
  const defs = [
    ['A', [{ px: -1, py: 0, F: 1, ang: 90 }, { px: 0, py: 0, F: 1, ang: -90 }]],
    ['B', [{ px: -1, py: 0, F: 1, ang: 90 }, { px: 1, py: 0, F: 1, ang: -90 }]],
    ['C', [{ px: -1, py: 0, F: 1, ang: 90 }, { px: 1, py: 0, F: 1, ang: 90 }]],
    ['D', [{ px: 0, py: 1, F: s2, ang: 45 }, { px: 1, py: 0, F: 1, ang: -90 }]],
    ['E', [{ px: 0, py: 1, F: 1, ang: 0 }, { px: 0, py: -1, F: 1, ang: 180 }]],
    ['F', [{ px: 0, py: 0, F: s2, ang: 225 }, { px: 1, py: 0, F: 1, ang: -90 }]],
    ['G', [{ px: 0, py: 1, F: 1, ang: 90 }, { px: 1, py: 0, F: 1, ang: -90 }]],
    ['H', [{ px: 0, py: 1, F: 1, ang: 0 }, { px: 1, py: 0, F: 1, ang: -90 }]]
  ];
  const taus = defs.map(([, fs]) => Math.abs(fs.reduce((a, f) => a + f.px * f.F * Math.sin(f.ang * Math.PI / 180) - f.py * f.F * Math.cos(f.ang * Math.PI / 180), 0)));
  const maxT = Math.max(...taus);
  $('dgTqGallery').innerHTML = defs.map(([lbl], i) => {
    const win = Math.abs(taus[i] - maxT) < 1e-3;
    return `<div class="mini-card ${win ? 'winner' : ''}"><canvas id="tqGal${lbl}"></canvas><strong>${lbl}) |τ| = ${fmt(taus[i], 3)} RF</strong>${win ? ' <span class="badge-dir ok">MAX</span>' : ''}</div>`;
  }).join('');
  defs.forEach(([lbl, fs]) => drawSingleDisk($(`tqGal${lbl}`), fs, lbl));
  drawDgTorque();
}
function presetDgMoi2017() {
  $('dgTqMode').value = 'moi'; toggleDgTqMode();
  $('dgMoiPivot').value = '0, 0';
  $('dgMoiList').value = 'rod, 1, 0, 0, 0, -1\nrod, 1, -0.5, -1, 0.5, -1';
  drawDgTorque();
}
function presetDgMoi2026() {
  $('dgTqMode').value = 'moi'; toggleDgTqMode();
  $('dgMoiPivot').value = '0, 0';
  $('dgMoiList').value = 'mass, 1, 1, 0\nmass, 1, -1, 0\nmass, 1, 0, 1\nmass, 1, 0, -1';
  drawDgTorque();
}

