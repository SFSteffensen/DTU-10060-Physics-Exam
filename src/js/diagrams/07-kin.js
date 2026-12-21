// ---------- 7. KINEMATICS Δv, STACKED x/v/a & 2D COLLISION ----------
function toggleDgKinMode() {
  const m = $('dgKinMode').value;
  $('dgKinDvBox').style.display = m === 'dv' ? 'block' : 'none';
  $('dgKinXvaBox').style.display = m === 'xva' ? 'block' : 'none';
  $('dgKinColBox').style.display = m === 'col2d' ? 'block' : 'none';
}
function drawDgKin() {
  const mode = $('dgKinMode').value;
  const pc = prepCanvas('dgKinCanvas', 540, 370);
  if (!pc) return;
  const { ctx, w, h, col } = pc;

  if (mode === 'dv') {
    const sub = $('dgDvSub').value;
    const or1 = x => isNum(x) ? x : 1;   // 0 is a real speed / tangential acceleration
    const a1 = num('dgDvA1') || 0, m1 = or1(num('dgDvM1'));
    const a2 = num('dgDvA2') || 0, m2 = or1(num('dgDvM2'));
    const r1 = a1 * Math.PI / 180, r2 = a2 * Math.PI / 180;
    const cx = w / 2, cy = h / 2, sc = 78;
    ctx.strokeStyle = col.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, sc, 0, Math.PI * 2); ctx.stroke();

    if (sub === 'va') {
      // angle of a measured from v: the perpendicular part turns the car, the parallel part changes its speed
      const rel = r2 - r1, apar = m2 * Math.cos(rel), aperp = m2 * Math.sin(rel);
      const tol = 1e-9 * Math.max(1, Math.abs(m2));
      drawVecArrow(ctx, cx, cy, cx + Math.cos(r1) * sc, cy - Math.sin(r1) * sc, col.accent, 2.8, false, 9);
      drawVecArrow(ctx, cx, cy, cx + Math.cos(r2) * sc * Math.sign(m2), cy - Math.sin(r2) * sc * Math.sign(m2), col.err, 2.8, false, 9);
      ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('v', cx + Math.cos(r1) * (sc + 14), cy - Math.sin(r1) * (sc + 14));
      ctx.fillStyle = col.err; ctx.fillText('a', cx + Math.cos(r2) * (sc + 14) * Math.sign(m2), cy - Math.sin(r2) * (sc + 14) * Math.sign(m2));
      setOut('dgKinOut', resGrid([
        ['Does it turn?', Math.abs(aperp) <= tol ? 'No: it drives straight on' : `Yes, it turns ${aperp > 0 ? 'LEFT' : 'RIGHT'}`, true],
        ['Speed', Math.abs(apar) <= tol ? 'constant at this instant' : apar > 0 ? 'increasing (speeding up)' : 'decreasing (braking)', true],
        ['$a_\\parallel$ (along $v$) / $a_\\perp$ (+ left)', `${fmt(Math.abs(apar) <= tol ? 0 : apar, 3)} / ${fmt(Math.abs(aperp) <= tol ? 0 : aperp, 3)}`],
        ['All cases', '$a \\parallel v$: straight, speeds up<br>$a$ opposite $v$: straight, brakes<br>$a \\perp v$ to the left / right: turns left / right, speed constant<br>$a$ at an acute angle: turns and speeds up<br>$a$ at an obtuse angle: turns and brakes']
      ]), 'ok');
    } else if (sub === 'turn') {
      const v1x = m1 * Math.cos(r1), v1y = m1 * Math.sin(r1);
      const v2x = m2 * Math.cos(r2), v2y = m2 * Math.sin(r2);
      const dvx = v2x - v1x, dvy = v2y - v1y;
      drawVecArrow(ctx, cx, cy, cx + v1x * sc, cy - v1y * sc, col.accent, 2.8, false, 9);
      drawVecArrow(ctx, cx, cy, cx + v2x * sc, cy - v2y * sc, col.ok, 2.8, false, 9);
      drawVecArrow(ctx, cx, cy, cx + dvx * sc * 0.72, cy - dvy * sc * 0.72, col.err, 3.2, false, 10);
      ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('v₁', cx + v1x * sc * 1.15, cy - v1y * sc * 1.15);
      ctx.fillText('v₂', cx + v2x * sc * 1.15, cy - v2y * sc * 1.15);
      ctx.fillStyle = col.err; ctx.fillText('Δv = v₂−v₁', cx + dvx * sc * 0.85, cy - dvy * sc * 0.85);
      setOut('dgKinOut', resGrid([
        ['Δv = v₂ − v₁ Direction', compassLabel(dvx, dvy), true],
        ['Components & Magnitude', `(${fmt(dvx, 3)}, ${fmt(dvy, 3)}) | |Δv| = ${fmt(Math.hypot(dvx, dvy), 4)}`]
      ]), 'ok');
    } else {
      const acx = Math.cos(r2), acy = Math.sin(r2);
      const atx = m2 * Math.cos(r1), aty = m2 * Math.sin(r1);
      const ax = acx + atx, ay = acy + aty;
      drawVecArrow(ctx, cx, cy, cx + Math.cos(r1) * sc, cy - Math.sin(r1) * sc, col.accent, 2.6, false, 9);
      drawVecArrow(ctx, cx, cy, cx + acx * sc, cy - acy * sc, col.ok, 2.0, true, 7);
      drawVecArrow(ctx, cx, cy, cx + atx * sc, cy - aty * sc, col.warn, 2.0, true, 7);
      drawVecArrow(ctx, cx, cy, cx + ax * sc * 0.85, cy - ay * sc * 0.85, col.err, 3.2, false, 10);
      ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('v', cx + Math.cos(r1) * (sc + 14), cy - Math.sin(r1) * (sc + 14));
      ctx.fillStyle = col.err; ctx.fillText('a_tot', cx + ax * sc * 0.95, cy - ay * sc * 0.95);
      setOut('dgKinOut', resGrid([
        ['Total Acceleration a = a_c + a_t', compassLabel(ax, ay), true],
        ['Physical Meaning', m2 < 0 ? 'Braking on curve → points INWARD + BACKWARD!' : m2 > 0 ? 'Speeding up → points INWARD + FORWARD!' : 'Constant speed → pure centripetal INWARD!']
      ]), 'ok');
    }
    return;
  }

  if (mode === 'xva') {
    const lines = $('dgXvaPts').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
    const pts = lines.map(l => parseNums(l, 2));
    const badLine = pts.indexOf(null);
    if (badLine >= 0) { setOut('dgKinOut', `Cannot read the vertex "${lines[badLine]}". Write one "t, v" per line (decimal comma needs a space: "0,5 2").`, 'err'); return; }
    if (pts.length < 2) { setOut('dgKinOut', 'Enter at least 2 (t, v) vertices.', 'err'); return; }
    const xs = [[pts[0][0], 0]], as = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [t1, v1] = pts[i], [t2, v2] = pts[i + 1];
      const dt = t2 - t1; if (dt <= 0) continue;
      const a = (v2 - v1) / dt;
      as.push([t1, a], [t2, a]);
      for (let k = 1; k <= 10; k++) {
        const f = k / 10, t = t1 + f * dt;
        xs.push([t, xs[xs.length - 1][1] + (v1 + a * (f - 0.05) * dt) * (dt / 10)]);
      }
    }
    const panelH = (h - 28) / 3;
    const drawBand = (arr, rowIdx, title, color) => {
      const y0 = 10 + rowIdx * (panelH + 4), y1 = y0 + panelH - 12;
      const tmin = pts[0][0], tmax = pts[pts.length - 1][0];
      const ys = arr.map(p => p[1]);
      let ymin = Math.min(0, ...ys), ymax = Math.max(0, ...ys);
      if (ymax - ymin < 1e-6) { ymin -= 1; ymax += 1; }
      const pad = (ymax - ymin) * 0.14; ymin -= pad; ymax += pad;
      const sx = t => 54 + (t - tmin) / (tmax - tmin) * (w - 72);
      const sy = y => y1 - (y - ymin) / (ymax - ymin) * (y1 - y0 - 16);
      ctx.strokeStyle = col.grid; ctx.strokeRect(54, y0, w - 72, y1 - y0);
      ctx.strokeStyle = col.axis; ctx.beginPath(); ctx.moveTo(54, sy(0)); ctx.lineTo(w - 18, sy(0)); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.beginPath();
      arr.forEach((p, i) => i === 0 ? ctx.moveTo(sx(p[0]), sy(p[1])) : ctx.lineTo(sx(p[0]), sy(p[1])));
      ctx.stroke();
      ctx.fillStyle = col.ink; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(title, 60, y0 + 13);
    };
    drawBand(xs, 0, 'Position x(t) [integral of v]', col.ok);
    drawBand(pts, 1, 'Velocity v(t) [input]', col.accent);
    drawBand(as, 2, 'Acceleration a(t) [slope dv/dt]', col.err);
    setOut('dgKinOut', `<strong>Stacked x(t), v(t), a(t) Generated!</strong> Final position Δx ≈ <code>${fmt(xs[xs.length - 1][1], 4)}</code>.`, 'ok');
    return;
  }

  const [masses, vAi, vBi, vAf] = ['dgColM', 'dgColVai', 'dgColVbi', 'dgColVaf'].map(id => parseNums($(id).value, 2));
  if (!masses || !vAi || !vBi || !vAf || !(masses[0] > 0 && masses[1] > 0)) {
    setOut('dgKinOut', 'Enter two positive masses "mA, mB" and each velocity as "x, y" (with decimal commas, separate by a space: "1,5 2").', 'err');
    return;
  }
  const [mA, mB] = masses;
  const pxTot = mA * vAi[0] + mB * vBi[0], pyTot = mA * vAi[1] + mB * vBi[1];
  const vBf = [(pxTot - mA * vAf[0]) / mB, (pyTot - mA * vAf[1]) / mB];
  const maxV = Math.max(2, ...[vAi, vBi, vAf, vBf].flatMap(v => [Math.abs(v[0]), Math.abs(v[1])]));
  const xf = drawGrid2D(ctx, w, h, Math.ceil(maxV + 0.5), col);
  drawVecArrow(ctx, xf.cx, xf.cy, xf.sx(vAi[0]), xf.sy(vAi[1]), col.accent, 2.2, true, 7);
  drawVecArrow(ctx, xf.cx, xf.cy, xf.sx(vBi[0]), xf.sy(vBi[1]), col.warn, 2.2, true, 7);
  drawVecArrow(ctx, xf.cx, xf.cy, xf.sx(vAf[0]), xf.sy(vAf[1]), col.accent, 3.0, false, 9);
  drawVecArrow(ctx, xf.cx, xf.cy, xf.sx(vBf[0]), xf.sy(vBf[1]), col.ok, 3.2, false, 10);
  setOut('dgKinOut', resGrid([
    ['Solved Final v_B,f', `(${fmt(vBf[0], 4)}, ${fmt(vBf[1], 4)}) | |v|=${fmt(Math.hypot(...vBf), 4)}`, true],
    ['Direction of v_B,f', compassLabel(vBf[0], vBf[1]), true]
  ]), 'ok');
}
function presetDgKin2025Q3() {
  $('dgKinMode').value = 'dv'; toggleDgKinMode(); $('dgDvSub').value = 'turn';
  $('dgDvA1').value = '0'; $('dgDvM1').value = '1'; $('dgDvA2').value = '-90'; $('dgDvM2').value = '1'; drawDgKin();
}
function presetDgKin2026Q5() {
  $('dgKinMode').value = 'dv'; toggleDgKinMode(); $('dgDvSub').value = 'circle';
  $('dgDvA1').value = '90'; $('dgDvM1').value = '1'; $('dgDvA2').value = '180'; $('dgDvM2').value = '-0.8'; drawDgKin();
}
function presetDgXvaBird() { $('dgKinMode').value = 'xva'; toggleDgKinMode(); $('dgXvaPts').value = '0, 0\n2, 0\n4, -5\n6, 0\n8, 0'; drawDgKin(); }
function presetDgXvaThrow() { $('dgKinMode').value = 'xva'; toggleDgKinMode(); $('dgXvaPts').value = '0, 10\n1, 0\n2, -10'; drawDgKin(); }

