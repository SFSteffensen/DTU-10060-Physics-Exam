// ---------- 1. 2D ELECTROSTATICS CHARGE & MULTI-PROBE SKETCHPAD ----------
function parseDgElec() {
  const charges = $('dgElecList').value.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const p = l.split(/[,\s]+/).filter(Boolean).map(Number);
    return p.length >= 3 && p.every(isNum) ? { q: p[0], x: p[1], y: p[2] } : null;
  }).filter(Boolean);
  const probes = $('dgElecProbes').value.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const p = l.split(/[,\s]+/).filter(Boolean);
    return p.length >= 3 && isNum(+p[1]) && isNum(+p[2]) ? { lbl: p[0], x: +p[1], y: +p[2] } : null;
  }).filter(Boolean);
  return { charges, probes };
}

function drawDgElec() {
  const pc = prepCanvas('dgElecCanvas', 540, 370);
  if (!pc) return;
  const { c, ctx, w, h, col } = pc;
  const { charges, probes } = parseDgElec();
  const q0 = parseFloat($('dgElecTestQ').value || '-1');
  const maxC = Math.max(1.5, ...charges.flatMap(ch => [Math.abs(ch.x), Math.abs(ch.y)]), ...probes.flatMap(p => [Math.abs(p.x), Math.abs(p.y)]));
  const lim = Math.ceil((maxC + 0.35) * 2) / 2;
  const xf = drawGrid2D(ctx, w, h, lim, col);
  c._xform = xf;

  const probeResults = probes.map(pr => {
    let Ex = 0, Ey = 0, V = 0, Emax = 0, Vmax = 0;
    for (const ch of charges) {
      const dx = pr.x - ch.x, dy = pr.y - ch.y;
      const r = Math.hypot(dx, dy);
      if (r < 1e-6) continue;
      const f = ch.q / (r * r * r);
      Ex += f * dx; Ey += f * dy;
      V += ch.q / r;
      Emax = Math.max(Emax, Math.abs(ch.q) / (r * r)); Vmax = Math.max(Vmax, Math.abs(ch.q) / r);
    }
    // "Zero" means cancelled: small next to the largest single contribution, whatever unit q is typed in
    if (Math.abs(Ex) <= 1e-5 * Emax) Ex = 0; if (Math.abs(Ey) <= 1e-5 * Emax) Ey = 0;
    if (Math.abs(V) <= 1e-5 * Vmax) V = 0;
    const Emag = Math.hypot(Ex, Ey);
    return { ...pr, Ex, Ey, Emag, V, Vmax, Fx: q0 * Ex, Fy: q0 * Ey };
  });

  charges.forEach(ch => {
    const px = xf.sx(ch.x), py = xf.sy(ch.y);
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fillStyle = ch.q >= 0 ? '#dc2626' : '#2563eb';
    ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center';
    const lbl = (ch.q >= 0 ? '+' : '−') + (Math.abs(ch.q) === 1 ? 'q' : fmt(Math.abs(ch.q), 2));
    ctx.fillText(lbl, px, py + 4);
  });

  probeResults.forEach(pr => {
    const px = xf.sx(pr.x), py = xf.sy(pr.y);
    ctx.strokeStyle = col.ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(px - 6, py - 6); ctx.lineTo(px + 6, py + 6);
    ctx.moveTo(px + 6, py - 6); ctx.lineTo(px - 6, py + 6); ctx.stroke();
    ctx.fillStyle = col.ink; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(pr.lbl, px + 8, py - 8);
    if (pr.Emag > 0) {
      const u = 46 / pr.Emag;
      drawVecArrow(ctx, px, py, px + pr.Ex * u, py - pr.Ey * u, col.accent, 2.7, false, 9);
      drawVecArrow(ctx, px, py, px - pr.Ex * u * 0.78, py + pr.Ey * u * 0.78, col.warn, 2.0, true, 7);
      const fLen = 38, fAng = Math.atan2(-pr.Fy, pr.Fx);
      drawVecArrow(ctx, px, py, px + fLen * Math.cos(fAng), py + fLen * Math.sin(fAng), col.ok, 2.3, false, 8);
    }
  });

  if (!charges.length || !probeResults.length) {
    setOut('dgElecOut', 'Place at least 1 source charge and 1 probe point ×.', 'warn');
    return;
  }

  // direction from the unit vector, so tiny magnitudes (q typed in coulombs) still get an arrow name
  const dirOf = (x, y) => { const m = Math.hypot(x, y); return m ? compassLabel(x / m, y / m) : compassLabel(0, 0); };
  const vSignText = v => v === 0 ? 'Zero (V = 0)' : v > 0 ? 'Positive (V > 0)' : 'Negative (V < 0)';
  const wText = u => u === 0 ? 'W<sub>ext</sub> = 0 (no work)' : u > 0 ? 'W<sub>ext</sub> > 0 (positive work required)' : 'W<sub>ext</sub> < 0 (negative work / released)';
  const wShort = u => u === 0 ? 'W<sub>ext</sub> = 0' : u > 0 ? 'W<sub>ext</sub> > 0' : 'W<sub>ext</sub> < 0';
  const qLbl = q0 < 0 ? '−q<sub>0</sub> (negative)' : '+q<sub>0</sub> (positive)';
  const qShort = q0 < 0 ? '−q<sub>0</sub>' : '+q<sub>0</sub>';
  const otherShort = q0 < 0 ? '+q<sub>0</sub>' : '−q<sub>0</sub>';

  let rankHtml = '';
  if (probeResults.length >= 2) {
    const sorted = [...probeResults].sort((a, b) => b.V - a.V);
    const parts = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0) parts.push(Math.abs(sorted[i - 1].V - sorted[i].V) <= 1e-4 * Math.max(sorted[i - 1].Vmax, sorted[i].Vmax) ? ' = ' : ' > ');
      parts.push(`V<sub>${sorted[i].lbl}</sub>`);
    }
    rankHtml = `<div class="callout ok" style="margin:0 0 10px;padding:7px 10px;font-size:12.5px"><strong>Potential Ranking:</strong> <code style="font-size:13px">${parts.join('')}</code></div>`;
  }

  if (probeResults.length === 1) {
    const pr = probeResults[0];
    const eZero = pr.Emag === 0;
    const eDir = dirOf(pr.Ex, pr.Ey);
    const gvDir = dirOf(-pr.Ex, -pr.Ey);
    const fSel = q0 < 0 ? gvDir : eDir;
    const fOther = q0 < 0 ? eDir : gvDir;
    const gUSel = q0 < 0 ? eDir : gvDir;
    const gUOther = q0 < 0 ? gvDir : eDir;
    const uSel = q0 * pr.V;
    const uOther = -q0 * pr.V;
    const vBadgeCls = pr.V > 0 ? 'ok' : pr.V < 0 ? 'err' : '';
    const html = `${rankHtml}` + resGrid([
      [`Electric Potential V at ${pr.lbl} (k·q/a)`, `${fmt(pr.V, 4)} <span class="badge-dir ${vBadgeCls}">${vSignText(pr.V)}</span>`, true],
      [`Electric Field <b>E</b> at ${pr.lbl}`, eZero ? 'Zero (|<b>E</b>| = 0)' : `${eDir} <span style="color:var(--ink-muted);font-weight:500">(|<b>E</b>| = ${fmt(pr.Emag, 3)})</span>`, true],
      ['Potential Gradient ∇V (= −<b>E</b>)', eZero ? 'Zero (∇V = 0)' : `${gvDir} <span style="color:var(--ink-muted);font-weight:500">(non-zero)</span>`],
      [`Force <b>F</b> on ${qLbl}`, `${fSel}<div style="font-size:11.5px;color:var(--ink-muted);font-weight:500;margin-top:2px">On ${otherShort}: ${fOther}</div>`, true],
      [`External Work W<sub>ext</sub> to place ${qShort} from ∞`, `${wText(uSel)}<div style="font-size:11.5px;color:var(--ink-muted);font-weight:500;margin-top:2px">Place ${otherShort}: ${wShort(uOther)}</div>`, true],
      [`Potential Energy Gradient ∇U (= −<b>F</b>) for ${qShort}`, `${gUSel}<div style="font-size:11.5px;color:var(--ink-muted);font-weight:500;margin-top:2px">For ${otherShort}: ${gUOther}</div>`, true]
    ]) + '<div style="font-size:11.5px;color:var(--ink-muted);margin-top:6px">Zero reference: V = 0 and U = 0 at ∞. External work W<sub>ext</sub> = U = q<sub>0</sub>·V.</div>';
    setOut('dgElecOut', html, 'ok');
    return;
  }

  let rows = '';
  probeResults.forEach(pr => {
    const eDir = dirOf(pr.Ex, pr.Ey);
    const gvDir = dirOf(-pr.Ex, -pr.Ey);
    const vBadgeCls = pr.V > 0 ? 'ok' : pr.V < 0 ? 'err' : '';
    const fSel = q0 < 0 ? gvDir : eDir;
    const fOther = q0 < 0 ? eDir : gvDir;
    const gUSel = q0 < 0 ? eDir : gvDir;
    const gUOther = q0 < 0 ? gvDir : eDir;
    const uSel = q0 * pr.V;
    const uOther = -q0 * pr.V;
    rows += `<tr class="mono">
      <td><strong>${pr.lbl}</strong></td>
      <td>${fmt(pr.V, 4)}<br><span class="badge-dir ${vBadgeCls}">${vSignText(pr.V)}</span></td>
      <td style="font-family:inherit;font-size:12px"><strong>${eDir}</strong><br><span style="color:var(--ink-muted)">|<b>E</b>| = ${fmt(pr.Emag, 3)}</span></td>
      <td style="font-family:inherit;font-size:12px"><strong>${gvDir}</strong></td>
      <td style="font-family:inherit;font-size:12px">${qShort}: <strong>${fSel}</strong><br><span style="color:var(--ink-muted)">${otherShort}: ${fOther}</span></td>
      <td style="font-family:inherit;font-size:12px">${qShort}: <strong>${wShort(uSel)}</strong><br><span style="color:var(--ink-muted)">${otherShort}: ${wShort(uOther)}</span></td>
      <td style="font-family:inherit;font-size:12px">${qShort}: <strong>${gUSel}</strong><br><span style="color:var(--ink-muted)">${otherShort}: ${gUOther}</span></td>
    </tr>`;
  });
  setOut('dgElecOut', `${rankHtml}<div class="tbl-wrap"><table class="data-tbl"><thead><tr><th>Probe</th><th>Potential V (k·q/a)</th><th>Electric Field <b>E</b></th><th>∇V (= −<b>E</b>)</th><th>Force <b>F</b></th><th>Work W<sub>ext</sub> (from ∞)</th><th>∇U (= −<b>F</b>)</th></tr></thead><tbody>${rows}</tbody></table></div><div style="font-size:11.5px;color:var(--ink-muted);margin-top:6px">Zero reference: V = 0 and U = 0 at ∞. External work W<sub>ext</sub> = U = q<sub>0</sub>·V.</div>`, 'ok');
}
function presetDgElec2025Q19() {
  $('dgElecList').value = '1, 0, 1\n-1, -0.8660254, -0.5\n-1, 0.8660254, -0.5';
  $('dgElecProbes').value = 'X, 0, 0';
  $('dgElecTestQ').value = '-1';
  drawDgElec();
}
function presetDgElecW2Ex1() {
  $('dgElecList').value = '1, -1, 1\n1, 1, 1\n-1, -1, -1\n-1, 1, -1';
  $('dgElecProbes').value = 'A, -1, 0\nB, 0, 1\nC, 0, 0\nD, 0, -1';
  drawDgElec();
}
function presetDgElecW1Ex1() {
  $('dgElecList').value = '1, -1, 1\n-1, 1, 1\n-1, -1, -1\n1, 1, -1';
  $('dgElecProbes').value = 'X, 1, 0';
  drawDgElec();
}
function presetDgElecW2Ex6() {
  $('dgElecList').value = '-4, 0, 0\n0.5, 1, 0\n2, 0.5, 0.866';
  $('dgElecProbes').value = 'V1, 0.5, 0\nV2, 0.75, 0.433\nV3, 0.25, 0.433';
  drawDgElec();
}
function clearDgElec() { $('dgElecList').value = ''; $('dgElecProbes').value = 'X, 0, 0'; drawDgElec(); }

