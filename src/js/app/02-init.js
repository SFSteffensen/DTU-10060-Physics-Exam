// ---------- INITIALIZATION ----------
// Global gravity selector (incl. custom g): update badge and re-run every g-dependent solver
function updateGravity() {
  const custom = $('globalG').value === 'custom';
  const inp = $('globalGCustom');
  inp.style.display = custom ? '' : 'none';
  const raw = parseFloat(inp.value);
  const bad = custom && !(Number.isFinite(raw) && raw > 0);
  inp.classList.toggle('invalid', bad);
  $('gBadge').textContent = bad ? 'invalid → 9.82 m/s²' : `${fmt(PHYS.g, 6)} m/s²`;
  [renderConstants, calcSuvat, calcProjectile, calcInvProj, calcCircular,
   calcIncline, calcPulley, calcDrag, calcConical, calcSpring, calcStacked, calcMovPulley, calcBanked,
   calcPhysPend, runDragProj, calcEnergy, calcPendLaunch, calcBallisticPend,
   calcRolling, calcHangRot, calcStaticEq, calcSpool,
   calcEFieldFall, calcEFieldMotion, calcChargedPendulum,
   calcMagBalance, calcInhomLoop,
   calcSolveAny, calcSwing, calcRodPivot, calcCables,
   runOde1D, calcGraphIntegral, calcRotColl, calcErrorProp, calcGenPotWork, calcDeriv].forEach(fn => fn());
  if ($('projFamOut')?.innerHTML) calcProjectileFamily();
  if ($('mod-diagrams')?.classList.contains('active')) drawActiveDiagram();
}

document.addEventListener('DOMContentLoaded', () => {
  renderConstants();
  populateUnits();
  populateDrawerUnits();
  renderGlossary();
  renderExam('all');

  document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => switchMod(b.dataset.mod)));
  $('menuToggleBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  $('themeToggleBtn').addEventListener('click', toggleTheme);
  $('openScratchBtn').addEventListener('click', openDrawer);
  $('closeScratchBtn').addEventListener('click', closeDrawer);
  $('drawerBackdrop').addEventListener('click', closeDrawer);
  $('scrInput').addEventListener('keydown', e => { if (e.key === 'Enter') evalScratch(); });

  $('ucCat').addEventListener('change', populateUnits);
  $('ucVal').addEventListener('input', updateUnitConv);
  $('ucFrom').addEventListener('change', updateUnitConv);
  $('ucTo').addEventListener('change', updateUnitConv);

  $('globalG').addEventListener('change', updateGravity);
  $('globalGCustom').addEventListener('input', updateGravity);

  $('globalSearch').addEventListener('input', scheduleSearch);
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) closeSearch();
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault(); $('globalSearch').focus(); $('globalSearch').select();
    } else if (e.key === 'Escape') {
      closeSearch(); closeDrawer();
    }
  });

  // Pre-compute defaults so every module opens with immediate live results
  calcSuvat(); calcGraphIntegral(); calcMeet1D(); calcProjectile(); calcCircular(); calcRelative(); calcInvProj(); calcRiverRel(); calcVec3D();
  calcErrorProp(); calcStats(); calcCompare(); calcMultiInst(); calcCurveFit(); calcDimCheck(); calcNaturalScale();
  calcIncline(); calcPulley(); calcDrag(); calcConical(); calcSpring(); calcStacked(); calcMovPulley(); calcBanked();
  runOde1D(); calcOscillator(); calcPhysPend(); runDragProj();
  calcEnergy(); calcCollision(); calcDoubleBlock(); calcLJ(); calcPendLaunch(); calcSpringRelease(); calcBallisticPend(); calcImpulse2D(); calcWorkPower(); calcGenPotWork();
  presetMoiHole(); calcRolling(); calcAngCons(); calcAngParticles(); calcFlywheel(); calcHangRot(); calcWhirlStress(); calcRotSuvat(); calcCom3D(); calcRotColl(); calcStaticEq(); calcSpool();
  calcIdealGas(); calcCombinedGas(); calcKineticGas(); calcVanDerWaals(); calcTwoGas(); calcWaterHeating(); calcHeatCurve(); calcExpansion(); calcHeatTransfer(); calcGenCal(); calcThermalMix(); calcMfp();
  calcPvBuilder(); calcThermoProcess(); calcPvCycle(); calcEngines(); calcEngineCycle(); calcCascaded(); calcEntropy();
  calcGrav(); calcElliptical(); calcOrbInv(); calcGravEnergy();
  calcCharges(); calcFieldDist(); calcEFieldFall(); calcResRatio(); calcWire(); calcOhm(); calcResNet(); calcEFieldMotion(); calcElecDipole(); calcChargedPendulum(); calcPotCurEnergy();
  calcRHR(); calcVelSelector(); calcBField(); calcLenz(); calcFaraday(); calcFourWires(); calcLoopWire(); calcMagForceDipole(); calcHallSpec(); calcMultiWireB(); calcMagBalance(); calcInhomLoop();
  calcEmW1(); calcHvdc(); calcMetalN(); calcEmW3(); calcEmW5(); calcEmW6();
  calcFirstLaw(); calcFluxChange(); calcDeriv(); calcAccelBrake(); calcSwing(); calcRodPivot(); calcCables();
  // Index authored DOM before KaTeX replaces math delimiters with MathML + HTML spans.
  if (typeof QRUI !== 'undefined') QRUI.build();
  saInit(); // after build: the router reads only the static card, the fields change with the formula
  renderMath(document.body);
  drawDgElec();

  const snap = v => Math.round(v * 4) / 4;
  $('dgElecCanvas').addEventListener('click', e => {
    const c = $('dgElecCanvas'), xf = c._xform; if (!xf) return;
    const rect = c.getBoundingClientRect();
    const wx = snap(xf.invX(e.clientX - rect.left)), wy = snap(xf.invY(e.clientY - rect.top));
    const mode = $('dgElecClick').value, qMag = Math.abs(num('dgElecQ') || 1);
    if (mode === 'pos' || mode === 'neg') {
      const qv = mode === 'pos' ? qMag : -qMag;
      const cur = $('dgElecList').value.trim();
      $('dgElecList').value = (cur ? cur + '\n' : '') + `${qv}, ${wx}, ${wy}`;
    } else if (mode === 'probe') {
      const { probes } = parseDgElec();
      const lbl = 'P' + (probes.length + 1);
      const cur = $('dgElecProbes').value.trim();
      $('dgElecProbes').value = (cur ? cur + '\n' : '') + `${lbl}, ${wx}, ${wy}`;
    } else if (mode === 'del') {
      const { charges } = parseDgElec();
      if (charges.length) {
        let best = 0, bd = 1e9;
        charges.forEach((ch, i) => { const d = Math.hypot(ch.x - wx, ch.y - wy); if (d < bd) { bd = d; best = i; } });
        charges.splice(best, 1);
        $('dgElecList').value = charges.map(ch => `${ch.q}, ${ch.x}, ${ch.y}`).join('\n');
      }
    }
    drawDgElec();
  });

  $('dgWireCanvas').addEventListener('click', e => {
    const c = $('dgWireCanvas'), rect = c.getBoundingClientRect();
    const lx = e.clientX - rect.left, ly = e.clientY - rect.top;
    if ($('dgWireMode').value === 'inplane' && c._wireHit) {
      const { cx, cy, half } = c._wireHit;
      const dists = [
        ['dgW1', Math.abs(lx - (cx - half))],
        ['dgW2', Math.abs(lx - (cx + half))],
        ['dgW3', Math.abs(ly - (cy - half))],
        ['dgW4', Math.abs(ly - (cy + half))]
      ].sort((a, b) => a[1] - b[1]);
      if (dists[0][1] < 28) {
        const inp = $(dists[0][0]);
        if (isNum(parseFloat(inp.value))) inp.value = -parseFloat(inp.value);
        drawDgWires();
      }
      return;
    }
    if (!c._xform) return;
    const wx = snap(c._xform.invX(lx)), wy = snap(c._xform.invY(ly));
    const act = $('dgWirePerpClick').value, Im = Math.abs(num('dgWirePerpI') || 1);
    if (act === 'probe') $('dgWireProbe').value = `${wx}, ${wy}`;
    else if (act === 'in' || act === 'out') {
      const cur = $('dgWirePerpList').value.trim();
      $('dgWirePerpList').value = (cur ? cur + '\n' : '') + `${act === 'out' ? Im : -Im}, ${wx}, ${wy}`;
    } else if (act === 'del') {
      const lines = $('dgWirePerpList').value.trim().split('\n').filter(Boolean).map(l => { const p = l.split(/[,\s]+/).map(Number); return { I: p[0], x: p[1], y: p[2] }; });
      if (lines.length) {
        let best = 0, bd = 1e9;
        lines.forEach((wr, i) => { const d = Math.hypot(wr.x - wx, wr.y - wy); if (d < bd) { bd = d; best = i; } });
        lines.splice(best, 1);
        $('dgWirePerpList').value = lines.map(wr => `${wr.I}, ${wr.x}, ${wr.y}`).join('\n');
      }
    }
    drawDgWires();
  });

  $('dgAngCanvas').addEventListener('click', e => {
    const c = $('dgAngCanvas'), xf = c._xform; if (!xf) return;
    const rect = c.getBoundingClientRect();
    const wx = snap(xf.invX(e.clientX - rect.left)), wy = snap(xf.invY(e.clientY - rect.top));
    if ($('dgAngMode').value === 'del') {
      const lines = $('dgAngList').value.trim().split('\n').filter(Boolean);
      if (lines.length) {
        let best = 0, bd = 1e9;
        lines.forEach((l, i) => { const p = l.split(/[,\s]+/); const d = Math.hypot(+p[2] - wx, +p[3] - wy); if (d < bd) { bd = d; best = i; } });
        lines.splice(best, 1); $('dgAngList').value = lines.join('\n'); drawDgAng();
      }
      return;
    }
    if (!dgAngPending) {
      dgAngPending = { x: wx, y: wy };
      $('dgAngHint').textContent = `Particle placed at (${wx}, ${wy}) — now click where its velocity arrow points!`;
      drawDgAng();
    } else {
      const vx = snap(wx - dgAngPending.x), vy = snap(wy - dgAngPending.y);
      const count = $('dgAngList').value.trim().split('\n').filter(Boolean).length;
      const lbl = String.fromCharCode(65 + (count % 26));
      const cur = $('dgAngList').value.trim();
      $('dgAngList').value = (cur ? cur + '\n' : '') + `${lbl}, 1, ${dgAngPending.x}, ${dgAngPending.y}, ${vx}, ${vy}`;
      dgAngPending = null;
      $('dgAngHint').textContent = 'Click grid to place a particle position (snaps to 0.25), then click velocity arrow tip.';
      drawDgAng();
    }
  });
});
