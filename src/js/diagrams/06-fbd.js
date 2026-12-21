// ---------- 6. INTERACTIVE FBD & 8-ARROW COMPASS ROSE (A–H) ----------
// Letters are printed per exam figure; the same letter means different directions in different years.
const DG_FBD_KEYS = {
  dec2025: { up: 'A', upslope: 'B', right: 'C', into: 'D', down: 'E', downslope: 'F', left: 'G', normal: 'H' },
  s2024: { up: 'A', upslope: 'B', right: 'C', down: 'D', downslope: 'E', left: 'F', normal: 'G' },
  none: {}
};
const DG_FBD_DIRS = {
  up: '↑ up', upslope: 'up-slope', right: '→ right', into: 'into the slope (⊥)',
  down: '↓ down', downslope: 'down-slope', left: '← left', normal: 'out of the slope (⊥)'
};
function drawDgFbd() {
  const pc = prepCanvas('dgFbdCanvas', 540, 360);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const mot = $('dgFbdMot').value, ball = mot === 'roll_down';
  const surf = ball ? 'horiz' : $('dgFbdSurf').value;   // the bowling ball is on a floor
  const angIn = num('dgFbdAng');
  const thetaDeg = surf === 'horiz' ? 0 : (isNum(angIn) ? angIn : 22);
  const th = thetaDeg * Math.PI / 180;
  const rough = $('dgFbdRough').value === 'rough';
  const ext = ball ? 'none' : $('dgFbdExt').value;
  const key = DG_FBD_KEYS[$('dgFbdKey').value] || DG_FBD_KEYS.none;

  const slopeAng = surf === 'slope_dl' ? thetaDeg : surf === 'slope_dr' ? -thetaDeg : 0;
  const upAng = surf === 'slope_dr' ? 180 - thetaDeg : slopeAng;
  const angles = surf === 'horiz'
    ? { up: 90, right: 0, down: -90, left: 180 }
    : { up: 90, upslope: upAng, right: 0, into: slopeAng - 90, down: -90, downslope: upAng + 180, left: 180, normal: slopeAng + 90 };
  const flat = surf === 'horiz' ? { upslope: 'right', downslope: 'left', normal: 'up' } : {};

  const included = {};
  const add = (id, txt) => {
    const d = flat[id] || id;
    included[d] = included[d] ? `${included[d]} + ${txt}` : txt;
  };
  add('down', 'Weight mg (always vertically down)');
  add('normal', 'Normal force N (⊥ surface, pushing away)');
  if (ext !== 'none') add(ext, `External force F_ext`);
  if (rough) {
    if (mot === 'down') add('upslope', 'Kinetic friction f_k (opposes sliding down/left)');
    else if (mot === 'rest') add('upslope', 'Static friction f_s (opposes the tendency to slide down/left)');
    else if (mot === 'up') add('downslope', 'Kinetic friction f_k (opposes sliding up/right)');
    else if (ball) add('left', 'Kinetic friction f_k (opposes sliding right)');
  }

  const lx = w * 0.27, ly = h * 0.54;
  ctx.save();
  ctx.strokeStyle = col.accent; ctx.lineWidth = 2.5;
  if (surf === 'horiz') {
    ctx.beginPath(); ctx.moveTo(24, ly + 22); ctx.lineTo(w * 0.5, ly + 22); ctx.stroke();
    ctx.fillStyle = col.bg; ctx.strokeStyle = col.ink; ctx.lineWidth = 2;
    if (ball) {
      ctx.beginPath(); ctx.arc(lx, ly - 4, 26, 0, Math.PI * 2); ctx.stroke();
      drawVecArrow(ctx, lx - 26, ly - 46, lx + 30, ly - 46, col.accent, 2.6, false, 8);
      ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif'; ctx.fillText('v', lx + 36, ly - 42);
    } else {
      ctx.fillRect(lx - 26, ly - 30, 52, 52); ctx.strokeRect(lx - 26, ly - 30, 52, 52);
    }
  } else {
    const dir = surf === 'slope_dl' ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(lx - dir * 105, ly + 52); ctx.lineTo(lx + dir * 105, ly - 35);
    ctx.lineTo(lx + dir * 105, ly + 52); ctx.closePath(); ctx.stroke();
    ctx.translate(lx, ly + 8); ctx.rotate(surf === 'slope_dl' ? -th : th);
    ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2;
    ctx.fillStyle = col.bg; ctx.fillRect(-24, -44, 48, 44); ctx.strokeRect(-24, -44, 48, 44);
  }
  ctx.restore();
  if (ext !== 'none') {
    const rad = angles[flat[ext] || ext] * Math.PI / 180;
    drawVecArrow(ctx, lx, ly - 24, lx + 56 * Math.cos(rad), ly - 24 - 56 * Math.sin(rad), col.warn, 2.6, false, 8);
  }
  ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Physical Setup', w * 0.27, 26);

  const rx = w * 0.74, ry = h * 0.54, R = 88;
  ctx.fillText('Force directions', rx, 26);
  // an exam rose only has the arrows its key names
  const shown = Object.keys(angles).filter(id => !Object.keys(key).length || key[id] || included[id]);
  shown.forEach(id => {
    const ang = angles[id];
    const rad = ang * Math.PI / 180;
    const ex = rx + R * Math.cos(rad), ey = ry - R * Math.sin(rad);
    const on = !!included[id];
    drawVecArrow(ctx, rx, ry, ex, ey, on ? col.ok : col.axis, on ? 3.2 : 1.3, !on, on ? 10 : 6);
    ctx.fillStyle = on ? col.ok : col.axis;
    ctx.font = on ? 'bold 13px sans-serif' : '11px sans-serif';
    ctx.textAlign = 'center';
    const lbl = key[id] || ({ into: '⊥ into', normal: '⊥ out' })[id] || DG_FBD_DIRS[id];
    ctx.fillText(lbl, rx + (R + 20) * Math.cos(rad), ry - (R + 20) * Math.sin(rad) + 4);
  });

  const dirName = id => surf === 'horiz' && id === 'up' ? '↑ up (⊥ floor)' : DG_FBD_DIRS[id];
  const ids = shown.slice().sort((a, b) => (key[a] || '').localeCompare(key[b] || ''));
  const on = ids.filter(id => included[id]), off = ids.filter(id => !included[id]);
  const tag = id => key[id] ? `${key[id]} (${dirName(id)})` : dirName(id);
  const head = on.map(id => key[id] || dirName(id)).join(', ');
  const listHtml = on.map(id => `<li><strong>${tag(id)}:</strong> ${included[id]}</li>`).join('');
  const ballHtml = !ball ? '' : `<div class="callout" style="margin:8px 0 0;padding:7px 10px;font-size:12.5px">${rough
    ? '<strong>While it still slides:</strong> $a \\lt 0$ (friction opposes the motion) • angular acceleration $\\alpha$ is clockwise, the rolling sense (positive in the June 2025 figure) • friction is <strong>kinetic</strong> • $v = r\\omega$ does <strong>not</strong> hold until slipping stops.<br>June 2025 Q13 statements (not force arrows): <strong>B, C, F, I</strong>.'
    : 'Smooth floor: no friction, so $a = 0$, $\\alpha = 0$ and the ball keeps sliding without spin.'}</div>`;
  setOut('dgFbdOut', `<div class="callout ok" style="margin:0 0 8px;padding:7px 10px"><strong>Include Forces:</strong> <span style="font-family:var(--mono);font-size:14px">${head}</span></div><ul style="margin:4px 0 0 18px;font-size:12.5px;line-height:1.5">${listHtml}</ul><div style="font-size:12px;color:var(--ink-muted);margin-top:4px">No force along: ${off.map(tag).join(', ')}</div>${ballHtml}<div style="font-size:11.5px;color:var(--ink-muted);margin-top:6px">Letters differ per exam: match by direction. Do NOT include "ma", "centripetal force", or velocity arrows in an FBD!</div>`, 'ok');
}
function presetDgFbd2025Q6() {
  $('dgFbdSurf').value = 'slope_dl'; $('dgFbdAng').value = '22'; $('dgFbdRough').value = 'rough';
  $('dgFbdExt').value = 'left'; $('dgFbdMot').value = 'down'; $('dgFbdKey').value = 'dec2025'; drawDgFbd();
}
function presetDgFbd2024Q7() {
  $('dgFbdSurf').value = 'slope_dl'; $('dgFbdAng').value = '25'; $('dgFbdRough').value = 'smooth';
  $('dgFbdExt').value = 'upslope'; $('dgFbdMot').value = 'up'; $('dgFbdKey').value = 's2024'; drawDgFbd();
}
function presetDgFbd2025Jun13() {
  $('dgFbdSurf').value = 'horiz'; $('dgFbdRough').value = 'rough';
  $('dgFbdExt').value = 'none'; $('dgFbdMot').value = 'roll_down'; $('dgFbdKey').value = 'none'; drawDgFbd();
}

