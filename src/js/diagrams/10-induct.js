// ---------- 10. FARADAY & LENZ B(t) <-> I(t) GRAPH DEDUCE ----------
function drawDgInduct() {
  const pc = prepCanvas('dgIndCanvas', 540, 370);
  if (!pc) return;
  const { ctx, w, h, col } = pc;
  const preset = $('dgIndPreset').value, outPos = $('dgIndSign').value === 'out';
  const N = 160, ts = [], Bs = [], Is = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N * 4; ts.push(t);
    if (preset === 'sin2024') { Bs.push(Math.sin(Math.PI * t / 2)); Is.push(-Math.cos(Math.PI * t / 2) * (outPos ? 1 : -1)); }
    else if (preset === 'pulse2025') {
      // exam figure: tall positive peak, then a smaller trough, so ∫I dt > 0 and B does not return to 0
      const I = Math.exp(-(((t - 1.5) / 0.35) ** 2)) - 0.45 * Math.exp(-(((t - 2.3) / 0.35) ** 2));
      Bs.push(i === 0 ? 0 : Bs[i - 1] - (Is[i - 1] + I) / 2 * (4 / N) * (outPos ? 1 : -1)); Is.push(I);
    } else if (preset === 'ramp2025') { Bs.push(0.4 + 0.6 * t); Is.push(-0.6 * (outPos ? 1 : -1)); }
    else { Bs.push(Math.cos(Math.PI * t / 2)); Is.push(Math.sin(Math.PI * t / 2) * (outPos ? 1 : -1)); }
  }
  // For sin2024, B falls at point B and rises at C; which way that drives I depends on the +B direction.
  const dirB = outPos ? 'CCW ↺' : 'CW ↻', dirC = outPos ? 'CW ↻' : 'CCW ↺';
  const drawBand = (arr, row, title, color, labels) => {
    const y0 = 12 + row * (h / 2 - 4), y1 = y0 + h / 2 - 30;
    const min = Math.min(-0.2, ...arr), max = Math.max(0.2, ...arr), pad = (max - min) * 0.16;
    const sx = t => 54 + (t / 4) * (w - 72);
    const sy = v => y1 - ((v - (min - pad)) / ((max + pad) - (min - pad))) * (y1 - y0 - 14);
    ctx.strokeStyle = col.grid; ctx.strokeRect(54, y0, w - 72, y1 - y0);
    ctx.strokeStyle = col.axis; ctx.beginPath(); ctx.moveTo(54, sy(0)); ctx.lineTo(w - 18, sy(0)); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.beginPath();
    ts.forEach((t, i) => i === 0 ? ctx.moveTo(sx(t), sy(arr[i])) : ctx.lineTo(sx(t), sy(arr[i])));
    ctx.stroke();
    ctx.fillStyle = col.ink; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(title, 60, y0 + 15);
    if (labels) labels.forEach(([t, txt]) => {
      const idx = Math.round(t / 4 * N);
      ctx.fillStyle = col.ink; ctx.textAlign = 'center'; ctx.fillText(txt, sx(t), sy(arr[idx]) - 8);
    });
    if (preset !== 'pulse2025') return;
    // red dot = current minimum, green triangle = final state (as in the exam figure)
    const iMin = Is.indexOf(Math.min(...Is)), iEnd = Math.round(N * 0.92);
    ctx.fillStyle = col.err; ctx.beginPath(); ctx.arc(sx(ts[iMin]), sy(arr[iMin]), 5, 0, Math.PI * 2); ctx.fill();
    const x = sx(ts[iEnd]), y = sy(arr[iEnd]);
    ctx.fillStyle = col.ok; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x - 6, y + 4); ctx.fill();
  };
  drawBand(Bs, 0, `External B(t) [${outPos ? '+ = ⊙ OUT' : '+ = ⊗ INTO'}]`, col.accent, preset === 'sin2024' ? [[1, 'A (peak)'], [2, 'B (B=0!)'], [3.5, 'C (rising)']] : null);
  drawBand(Is, 1, 'Induced Current I(t) [+ = CCW ↺, − = CW ↻]', col.err, preset === 'sin2024' ? [[1, '0'], [2, dirB], [3.5, dirC]] : null);
  const msg = preset === 'sin2024'
    ? `<strong>Dec 2024 Q26</strong> (+B = ${outPos ? 'OUT of' : 'INTO the'} page): A (peak, dB/dt=0) ⇒ <strong>I = 0</strong> • B (dB/dt &lt; 0) ⇒ <strong>${dirB}</strong> • C (dB/dt &gt; 0) ⇒ <strong>${dirC}</strong>!`
    : preset === 'pulse2025'
      ? '<strong>June 2025 Q24</strong> ($I \\gt 0$ is CCW, $B(0) = 0$, so $B_{\\text{out}} \\propto -\\int I\\,dt$):<br>• <strong>Final</strong> (green triangle): the positive area is larger than the negative, so $B \\ne 0$, <strong>INTO</strong> the page ⇒ <strong>B</strong><br>• <strong>Current minimum</strong> (red dot): $B$ still <strong>INTO</strong> the page ⇒ <strong>E</strong>, and $|B|$ is <strong>decreasing</strong> ⇒ <strong>H</strong>'
      : preset === 'ramp2025'
        ? `<strong>Dec 2025 Q23–24:</strong> Linearly increasing B(t) ⇒ CONSTANT induced current I, <strong>${outPos ? 'CW ↻ for +B = OUT (the exam field points INTO the page: select +B = INTO)' : 'CCW ↺ (B into the page)'}</strong>.`
        : '<strong>EM W5 Ex 4:</strong> I(t) = I₀cos(ωt) ⇒ induced EMF is sinusoidal I_ind ∝ sin(ωt) (90° out of phase!).';
  setOut('dgIndOut', `<div class="callout ok" style="margin:0">${msg}</div>`, 'ok');
}
function onDgIndPresetChange() {
  // the Dec 2025 ramp has B into the page, the other graphs are drawn with +B out
  $('dgIndSign').value = $('dgIndPreset').value === 'ramp2025' ? 'in' : 'out';
  drawDgInduct();
}
function presetDgInd2024Q26() { $('dgIndPreset').value = 'sin2024'; $('dgIndSign').value = 'out'; drawDgInduct(); }
function presetDgInd2025Jun24() { $('dgIndPreset').value = 'pulse2025'; $('dgIndSign').value = 'out'; drawDgInduct(); }

