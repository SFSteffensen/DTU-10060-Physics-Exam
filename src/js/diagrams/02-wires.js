// ---------- 2. 2D STRAIGHT WIRES & MAGNETIC FIELD SKETCHPAD ----------
function toggleDgWireMode() {
  const m = $('dgWireMode').value;
  $('dgWireInplaneBox').style.display = m === 'inplane' ? 'block' : 'none';
  $('dgWirePerpBox').style.display = m === 'perp' ? 'block' : 'none';
}
function drawDgWires() {
  const pc = prepCanvas('dgWireCanvas', 540, 370);
  if (!pc) return;
  const { c, ctx, w, h, col } = pc;
  const mode = $('dgWireMode').value;
  const tv = $('dgWireTestV').value;

  const evalLorentz = (Bz) => {
    if (tv === 'none') return null;
    const isE = tv.startsWith('e_');
    const q = isE ? -1 : 1;
    const d = tv.replace('e_', '');
    const vMap = { up: [0, 1], down: [0, -1], right: [1, 0], left: [-1, 0] };
    const [vx, vy] = vMap[d];
    return { q, vx, vy, Fx: q * vy * Bz, Fy: -q * vx * Bz };
  };

  if (mode === 'inplane') {
    const I1 = num('dgW1') || 0, I2 = num('dgW2') || 0, I3 = num('dgW3') || 0;
    const I4raw = num('dgW4');
    const I4 = isNum(I4raw) ? I4raw : (I1 - I2 + I3);
    const solvedForZero = !isNum(I4raw);
    const Bz = -I1 + I2 - I3 + I4;

    const sq = Math.min(w, h) * 0.44;
    const cx = w / 2, cy = h / 2, half = sq / 2, ext = 52;
    c._wireHit = { cx, cy, half };

    ctx.strokeStyle = col.ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - half, cy - half - ext); ctx.lineTo(cx - half, cy + half + ext);
    ctx.moveTo(cx + half, cy - half - ext); ctx.lineTo(cx + half, cy + half + ext);
    ctx.moveTo(cx - half - ext, cy - half); ctx.lineTo(cx + half + ext, cy - half);
    ctx.moveTo(cx - half - ext, cy + half); ctx.lineTo(cx + half + ext, cy + half);
    ctx.stroke();

    const drawCur = (x1, y1, x2, y2, val, cHex) => {
      if (Math.abs(val) < 1e-9) return;
      if (val > 0) drawVecArrow(ctx, x1, y1, x2, y2, cHex, 3.0, false, 9);
      else drawVecArrow(ctx, x2, y2, x1, y1, cHex, 3.0, false, 9);
    };
    drawCur(cx - half - 18, cy + 28, cx - half - 18, cy - 28, I1, col.accent);
    drawCur(cx + half + 18, cy + 28, cx + half + 18, cy - 28, I2, col.accent);
    drawCur(cx - 28, cy - half - 18, cx + 28, cy - half - 18, I3, col.accent);
    drawCur(cx - 28, cy + half + 18, cx + 28, cy + half + 18, I4, solvedForZero ? col.ok : col.accent);

    ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(`#1: ${fmt(Math.abs(I1), 3)} A ${I1 >= 0 ? '↑' : '↓'}`, cx - half - 26, cy + 4);
    ctx.textAlign = 'left'; ctx.fillText(`#2: ${fmt(Math.abs(I2), 3)} A ${I2 >= 0 ? '↑' : '↓'}`, cx + half + 26, cy + 4);
    ctx.textAlign = 'center';
    ctx.fillText(`#3: ${fmt(Math.abs(I3), 3)} A ${I3 >= 0 ? '→' : '←'}`, cx, cy - half - 28);
    ctx.fillStyle = solvedForZero ? col.ok : col.ink;
    ctx.fillText(`#4: ${fmt(Math.abs(I4), 3)} A ${I4 >= 0 ? '→' : '←'}${solvedForZero ? ' (solved!)' : ''}`, cx, cy + half + 36);

    ctx.strokeStyle = col.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 5, cy - 5); ctx.lineTo(cx + 5, cy + 5); ctx.moveTo(cx + 5, cy - 5); ctx.lineTo(cx - 5, cy + 5); ctx.stroke();
    if (Math.abs(Bz) > 1e-9) drawFieldSymbol(ctx, cx, cy - 28, Bz > 0 ? 'out' : 'in', col.warn, 10);
    const Lf = evalLorentz(Bz);
    if (Lf && Math.hypot(Lf.Fx, Lf.Fy) > 1e-9) {
      drawVecArrow(ctx, cx, cy, cx + 42 * Math.sign(Lf.Fx), cy - 42 * Math.sign(Lf.Fy), col.ok, 2.8, false, 9);
    }

    const zLbl = x => Math.abs(x) < 1e-9 ? '0' : `${fmt(Math.abs(x), 3)} ${x > 0 ? '⊙ OUT' : '⊗ INTO'}`;
    const i4Dir = Math.abs(I4) < 1e-9 ? '0 A' : `${fmt(Math.abs(I4), 4)} A directed ${I4 > 0 ? 'RIGHT (→)' : 'LEFT (←)'}`;
    setOut('dgWireOut', resGrid([
      ['Contributions at Center ×', `#1: ${zLbl(-I1)} | #2: ${zLbl(I2)} | #3: ${zLbl(-I3)}`],
      [solvedForZero ? 'Solved Wire #4 for B = 0' : 'Net B at Center ×', solvedForZero ? i4Dir : zLbl(Bz), true],
      ...(Lf ? [['Force on Moving Charge', compassLabel(Lf.Fx, Lf.Fy), true]] : [])
    ]), 'ok');
    return;
  }

  const lines = $('dgWirePerpList').value.trim().split('\n').map(l => l.trim()).filter(Boolean);
  const parsed = lines.map(l => parseNumLine(l, 3));
  const prArr = parseNumLine($('dgWireProbe').value, 2);
  const bad = parsed.indexOf(null);
  if (bad >= 0 || !prArr) {
    c._xform = drawGrid2D(ctx, w, h, 1.5, col);
    setOut('dgWireOut', bad >= 0 ? badLineMsg(lines[bad], '3 values I, x, y') : badLineMsg($('dgWireProbe').value, '2 values x, y for the probe'), 'err');
    return;
  }
  const wires = parsed.map(p => ({ I: p[0], x: p[1], y: p[2] }));
  const pr = { x: prArr[0], y: prArr[1] };
  const maxC = Math.max(1.5, Math.abs(pr.x), Math.abs(pr.y), ...wires.flatMap(w2 => [Math.abs(w2.x), Math.abs(w2.y)]));
  const lim = Math.ceil((maxC + 0.35) * 2) / 2;
  const xf = drawGrid2D(ctx, w, h, lim, col);
  c._xform = xf;

  let Bx = 0, By = 0;
  wires.forEach(wr => {
    const dx = pr.x - wr.x, dy = pr.y - wr.y;
    const r2 = dx * dx + dy * dy;
    if (r2 > 1e-6) {
      Bx += wr.I * (-dy) / r2;
      By += wr.I * dx / r2;
    }
    const px = xf.sx(wr.x), py = xf.sy(wr.y);
    drawFieldSymbol(ctx, px, py, wr.I >= 0 ? 'out' : 'in', wr.I >= 0 ? col.ok : col.err, 11);
    ctx.fillStyle = col.ink; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${fmt(Math.abs(wr.I), 2)}A`, px, py - 15);
  });

  const ppx = xf.sx(pr.x), ppy = xf.sy(pr.y);
  ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(ppx - 6, ppy - 6); ctx.lineTo(ppx + 6, ppy + 6); ctx.moveTo(ppx + 6, ppy - 6); ctx.lineTo(ppx - 6, ppy + 6); ctx.stroke();
  if (Math.abs(Bx) < 1e-5) Bx = 0; if (Math.abs(By) < 1e-5) By = 0;
  const Bmag = Math.hypot(Bx, By);
  if (Bmag > 1e-3) {
    const u = 50 / Bmag;
    drawVecArrow(ctx, ppx, ppy, ppx + Bx * u, ppy - By * u, col.accent, 2.8, false, 9);
  }
  setOut('dgWireOut', resGrid([
    ['Net B at Probe ×', `(${fmt(Bx, 4)}, ${fmt(By, 4)}) × μ₀/(2π) — |B| = ${fmt(Bmag, 4)}`, true],
    ['Net B Direction', compassLabel(Bx, By), true],
    ['Probe Location', `(${fmt(pr.x, 3)}, ${fmt(pr.y, 3)})`]
  ]), 'ok');
}
function presetDgWire2025Q20() {
  $('dgWireMode').value = 'inplane'; toggleDgWireMode();
  $('dgW1').value = '7'; $('dgW2').value = '13'; $('dgW3').value = '5'; $('dgW4').value = '';
  $('dgWireTestV').value = 'none'; drawDgWires();
}
function presetDgWireW4Ex3() {
  $('dgWireMode').value = 'perp'; toggleDgWireMode();
  $('dgWirePerpList').value = '-1, 0, 1\n-1, -0.8660254, -0.5\n-1, 0.8660254, -0.5';
  $('dgWireProbe').value = '0, 0'; drawDgWires();
}
function presetDgWireW4Ex4() {
  $('dgWireMode').value = 'inplane'; toggleDgWireMode();
  $('dgW1').value = '0'; $('dgW2').value = '0'; $('dgW3').value = '0'; $('dgW4').value = '2.7';
  $('dgWireTestV').value = 'e_right'; drawDgWires();
}
function presetDgWireW4Ex6() {
  $('dgWireMode').value = 'perp'; toggleDgWireMode();
  $('dgWirePerpList').value = '1, -1, 0\n-1, 1, 0';
  $('dgWireProbe').value = '0, 0'; drawDgWires();
}

