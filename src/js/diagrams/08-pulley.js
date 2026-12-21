// ---------- 8. PULLEY REVERSAL & F(t)=kt BREAKAWAY a(t) GRAPH ----------
function toggleDgPulMode() { $('dgPulTableOpts').style.display = $('dgPulMode').value === 'table' ? 'grid' : 'none'; }
function drawDgPulley() {
  const pc = prepCanvas('dgPulCanvas', 540, 370);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const mode = $('dgPulMode').value, g = PHYS.g;
  const m1 = num('dgPulM1'), m2 = num('dgPulM2');
  const muk = num('dgPulMuk'), mus = num('dgPulMus');
  const fail = msg => setOut('dgPulOut', msg, 'err');
  if (!(m1 > 0 && m2 > 0)) return fail(mode === 'table' ? 'Enter masses $m_1 \\gt 0$ and $m_2 \\gt 0$.' : 'Enter a mass $m_1 \\gt 0$ and a force rate $k \\gt 0$.');
  if (!(muk >= 0 && mus >= 0)) return fail('Enter $\\mu_k$ and $\\mu_s$ (0 = frictionless).');
  if (mode !== 'table' && mus < muk) return fail('Static friction must satisfy $\\mu_s \\ge \\mu_k$.');

  if (mode === 'table') {
    const side = $('dgPulSide').value, axis = $('dgPulAxis').value, init = $('dgPulInit').value;
    const pullSign = (side === 'left' ? -1 : 1) * (axis === 'right' ? 1 : -1);
    const aAway = pullSign * (m2 * g + muk * m1 * g) / (m1 + m2);
    const aToward = pullSign * (m2 * g - muk * m1 * g) / (m1 + m2);
    // After it stops, static friction may hold it. A block already moving toward the pulley never turns back.
    const holds = m2 <= Math.max(mus, muk) * m1;
    const a1 = init === 'away' ? aAway : aToward;
    const a2 = init === 'away' ? (holds ? 0 : aToward) : (m2 >= muk * m1 ? aToward : 0);

    ctx.strokeStyle = col.ink; ctx.lineWidth = 2.4;
    const tx0 = side === 'left' ? 110 : 60, tx1 = side === 'left' ? w - 60 : w - 110;
    ctx.beginPath(); ctx.moveTo(tx0, 92); ctx.lineTo(tx1, 92); ctx.stroke();
    ctx.fillStyle = col.bg; ctx.fillRect(w / 2 - 28, 52, 56, 40); ctx.strokeRect(w / 2 - 28, 52, 56, 40);
    ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('m₁', w / 2, 76);
    const px = side === 'left' ? tx0 : tx1;
    ctx.beginPath(); ctx.arc(px, 86, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = col.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w / 2 + (side === 'left' ? -28 : 28), 72); ctx.lineTo(px, 74); ctx.lineTo(px, 130); ctx.stroke();
    ctx.fillStyle = col.bg; ctx.strokeStyle = col.ink; ctx.fillRect(px - 15, 130, 30, 26); ctx.strokeRect(px - 15, 130, 30, 26); ctx.fillStyle = col.ink; ctx.fillText('m₂', px, 147);

    const gy0 = 185, gy1 = h - 32, gx0 = 56, gx1 = w - 28;
    const amax = Math.max(Math.abs(a1), Math.abs(a2), 1) * 1.35;
    const sy = a => gy1 - (a + amax) / (2 * amax) * (gy1 - gy0);
    ctx.strokeStyle = col.grid; ctx.strokeRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
    ctx.strokeStyle = col.axis; ctx.beginPath(); ctx.moveTo(gx0, sy(0)); ctx.lineTo(gx1, sy(0)); ctx.stroke();
    const xm = (gx0 + gx1) / 2;
    ctx.strokeStyle = col.err; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gx0, sy(a1)); ctx.lineTo(xm, sy(a1)); ctx.lineTo(xm, sy(a2)); ctx.lineTo(gx1, sy(a2)); ctx.stroke();
    ctx.fillStyle = col.ink; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`a(t) [${axis === 'right' ? '+x → right' : '+x ← left'}]`, gx0 + 8, gy0 + 16);
    ctx.fillText(`t < t_stop: a₁ = ${fmt(a1, 3)}`, gx0 + 10, sy(a1) + (a1 < 0 ? 15 : -7));
    ctx.fillText(`t > t_stop: a₂ = ${fmt(a2, 3)}`, xm + 8, sy(a2) + (a2 < 0 ? 15 : -7));

    // Moving toward the pulley with m₂ ≥ μ_k m₁ it never stops
    const shape = init !== 'away' && m2 >= muk * m1 ? (a1 === 0 ? 'a = 0: constant speed, it never stops' : 'Constant a: it speeds up toward the pulley and never stops')
      : a2 === 0 ? (a1 === 0 ? 'a = 0: stays at rest' : 'a₂ = 0: it stays at rest after the stop')
      : `${a1 < 0 && a2 < 0 ? 'Both negative' : a1 > 0 && a2 > 0 ? 'Both positive' : 'Different signs'}, ${Math.abs(a1) > Math.abs(a2) ? 'smaller' : Math.abs(a1) < Math.abs(a2) ? 'larger' : 'same'} |a| after the stop`;
    setOut('dgPulOut', resGrid([
      ['Before Reversal (t < t_stop)', `a₁ = ${fmt(a1, 4)} m/s²`, true],
      ['After Reversal (t > t_stop)', `a₂ = ${fmt(a2, 4)} m/s²`, true],
      ['Graph shape', shape]
    ]), 'ok');
    return;
  }

  const k = m2, tStar = mus * m1 * g / k, aJump = (mus - muk) * g;
  const tmax = tStar > 0 ? tStar * 2.2 : 4, aEnd = (k * tmax - muk * m1 * g) / m1;
  const gy0 = 130, gy1 = h - 34, gx0 = 56, gx1 = w - 28;
  const sx = t => gx0 + (t / tmax) * (gx1 - gx0);
  const sy = a => gy1 - (a / (aEnd * 1.15)) * (gy1 - gy0);
  ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Box (m=${m1} kg) on Rough Floor Pulled by F(t) = ${k}·t  (μ_s=${mus} > μ_k=${muk})`, w / 2, 34);
  ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(60, 96); ctx.lineTo(w - 60, 96); ctx.stroke();
  ctx.fillStyle = col.bg; ctx.fillRect(w / 2 - 26, 60, 52, 36); ctx.strokeRect(w / 2 - 26, 60, 52, 36);
  drawVecArrow(ctx, w / 2 + 26, 78, w / 2 + 95, 78, col.warn, 2.8, false, 9);
  ctx.fillStyle = col.warn; ctx.textAlign = 'left'; ctx.fillText('F(t) = kt', w / 2 + 100, 82);
  ctx.strokeStyle = col.grid; ctx.strokeRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
  ctx.strokeStyle = col.err; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx(0), sy(0)); ctx.lineTo(sx(tStar), sy(0)); ctx.lineTo(sx(tStar), sy(aJump)); ctx.lineTo(sx(tmax), sy(aEnd)); ctx.stroke();
  ctx.fillStyle = col.ok; ctx.fillText(`Jump: a₀ = (μ_s−μ_k)g = ${fmt(aJump, 3)} m/s²`, sx(tStar) + 8, sy(aJump) - 8);
  setOut('dgPulOut', resGrid([
    ['Breakaway Time t* = μ_s m g / k', `${fmt(tStar, 4)} s`, true],
    ['Instant Jump at t*: (μ_s−μ_k)g', `${fmt(aJump, 4)} m/s²`, true],
    ['Slope after t*: da/dt = k / m', `${fmt(k / m1, 4)} m/s³`]
  ]), 'ok');
}
function presetDgPul2024Q5() {
  $('dgPulMode').value = 'table'; toggleDgPulMode();
  $('dgPulSide').value = 'left'; $('dgPulAxis').value = 'right'; $('dgPulInit').value = 'away';
  $('dgPulM1').value = '2'; $('dgPulM2').value = '1'; $('dgPulMuk').value = '0.2'; drawDgPulley();
}
function presetDgPul2026Q7() {
  $('dgPulMode').value = 'rampF'; toggleDgPulMode();
  $('dgPulM1').value = '2'; $('dgPulM2').value = '4'; $('dgPulMuk').value = '0.25'; $('dgPulMus').value = '0.45'; drawDgPulley();
}

