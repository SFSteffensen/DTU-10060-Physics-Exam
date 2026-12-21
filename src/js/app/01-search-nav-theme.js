const SEARCH_INDEX = [
  { title: 'Visual Diagram Studio: 2D Charges & V/E, Wires B-Field, B-Trajectory, Angular Mom., Disk Torque, FBD, Pulley, Orbit, Lenz', tags: 'draw diagram sketchpad visual q19 q20 q21 q22 q9 q10 q6 q5 q3 q26 triangle square compass rose fbd', mod: 'mod-diagrams', cat: 'Diagrams' },
  { title: 'EM Week 1–6 Extras: 1D Equilibrium, Closest Approach, HVDC, Metal n, Synchrotron eV, Dipole Flip, Mutual Induction', tags: 'hvdc synchrotron dipole flip mutual induction conduction electron density equilibrium closest approach', mod: 'mod-mag', cat: 'EM W1–W6' },
  { title: 'Constants, SI Prefixes, Unit Converter (16 Categories) & Searchable 80-Term Danish-English Glossary', tags: 'konstanter enheder glossary ordliste force power area bfield charge density time frequency rpm g R kB eps0 mu0 NA ME RE MS AU mn u', mod: 'mod-overview', cat: 'Overview' },
  { title: '1D Kinematics (Unit-Aware SUVAT km/h↔m/s + Constant Force F=ma), a(t)→v(t)→x(t) Distance Integrator & Catch-Up', tags: 'kinematik acceleration velocity displacement distance a-t graph area km/h catch up constant force newton N kraft masse mass pushed car F=ma 2025 Q2 Q7', mod: 'mod-kinematics', cat: 'L1–L2' },
  { title: '2D Projectile Motion, Circular & Relative Velocity', tags: 'skrå kast projektil cirkelbevægelse relativ bevægelse 2025 Q3', mod: 'mod-kinematics', cat: 'L2' },
  { title: 'Inverse Projectile Target-Finder, Multi-Trajectory Family Matcher, River Round-Trip & 3D Vectors', tags: 'inverse projectile target range height multi trajectory family overlay v0 list angle matcher river boat current crosswind 3D vector dot cross product June 2025 Q5 Summer 2024 Q5 Training 2025 Q4', mod: 'mod-kinematics', cat: 'L2' },
  { title: 'Error Propagation (Independent/Dependent, % Relative & Unknown ?) + DTU 1-2-3 Rounding & Errata', tags: 'usikkerhed fejlophobning procent percent unknown relative uncertainties errata booklet typo 2024 Q2 2025 Q4', mod: 'mod-uncertainty', cat: 'L3' },
  { title: 'Multi-Instrument Comparator, Signed std_score (vs ufloat), OLS Residuals, Coverage & Target-SDOM N_req', tags: 'måleserie sammenlign readings systematic random standardafvigelse power law fit ols residual curvature sdom coverage sample size n_req std_score ufloat sign 2025 Q5', mod: 'mod-uncertainty', cat: 'L3–L4' },
  { title: '4D Dimensional Analysis (M,L,T,I) & Natural Scales Matrix Solver', tags: 'naturlige skalaer dimensionsanalyse matrix I_moi p_mom L_ang EM current B mu0 Q3', mod: 'mod-uncertainty', cat: 'L4' },
  { title: 'Inclined Plane (Angled/Horizontal Force φ), Static/Kinetic Friction, Table-Pulley, Atwood & Elevator', tags: 'kræfter gnidning skråplan angled force phi horizontal push liftoff trisse static hold stop time newton elevator lift elevatorkabine kabel snorkraft cable tension 2024 Q5 Q6 2025 Q6', mod: 'mod-forces', cat: 'L5–L6' },
  { title: 'Springs (Hooke Solve-Any & Vertical Equilibrium y_eq), Air Drag, Terminal Velocity, Conical Pendulum & Rotor', tags: 'fjeder hooke vertical equilibrium y_eq mg/k luftmodstand stokes drag terminal hastighed konisk pendul Q7', mod: 'mod-forces', cat: 'L6' },
  { title: '2- & 3-Block Stacked Friction Solver (FBD Force Count, Stick/Slip) & Two Boxes + Movable Pulley', tags: 'klodser ovenpå hinanden stacked blocks 3 block m1 m2 m3 fbd force count friktion slip slide top middle bottom movable pulley trisse to kasser 202405 Q8 Q9 Q10 2025 June Q8 training Q9', mod: 'mod-forces', cat: 'L5–L6' },
  { title: 'Banked Curve (Ideal & Friction), Stokes Linear Drag (6πηrv) & Inverse Incline', tags: 'banked curve doseret sving stokes drag viscosity viskositet inverse incline skier air resistance Training 2025 Q8 June 2025 Q9', mod: 'mod-forces', cat: 'L6' },
  { title: 'Circular Motion: Radius from rpm & a_c (Centrifuge, "8500 g")', tags: 'centrifuge centrifuge omdrejninger rpm centripetal acceleration radius rotor cirkelbevægelse June 2025 Q7', mod: 'mod-kinematics', cat: 'L2' },
  { title: 'Pendulum Launched with Speed v₀: Tension at Angle, Vertical Loop & Slack String', tags: 'pendul snorkraft tension string horizontal vertical circle loop slack v0 June 2025 Q10', mod: 'mod-energy', cat: 'L8–L9' },
  { title: 'Two-Body Explosion / Fusion / Decay / Spring Release KE Split (kg/g/u, J/eV/MeV)', tags: 'fjeder spring release explosion fusion alpha decay eV MeV mass ratio blocks pushed apart impuls momentum K1/E 202506 Q12 June 2025 Q11', mod: 'mod-energy', cat: 'L10' },
  { title: 'Ballistic Pendulum Solver (Bullet + Block Swing-Up h_max, θ_max)', tags: 'ballistic pendulum bullet block swing up h_max theta_max inelastic impact L10 Slide 31', mod: 'mod-energy', cat: 'L10' },
  { title: 'Hanging Mass + Massive Pulley or Rolling Cylinder on Incline (a, v, ω ∝ √y)', tags: 'trisse med masse massive pulley falling box omega graph rolling cylinder incline rope axle energy Summer 2024 Q12 training Q11', mod: 'mod-rotation', cat: 'L11–L12' },
  { title: 'Whirling Mass on Rod: Tension, Stress σ = F/A & Minimum Diameter', tags: 'spænding stress carbon fibre fiber diameter tension centripetal mv2/R break Summer 2024 Q14', mod: 'mod-rotation', cat: 'L13' },
  { title: 'Numerical RK4 / Euler ODE Solver, Damped/Driven Oscillator (Q-Factor), Physical Pendulum & RK4 Drag Projectile', tags: 'bevægelsesligninger euler rk4 solve_ivp pendul physical pendulum mgd damped driven q-factor svingninger resonans drag projectile landing height yf apex impact angle Q4', mod: 'mod-ode', cat: 'L7' },
  { title: 'Work, Energy Conservation (w/ ½Iω² & Direct Drag ΔT), Double-Block Bullet, Lennard-Jones & 1D Collisions', tags: 'arbejde energi rotational KE drag warming delta T double block bullet penetration impuls stød kollision elastisk uelastisk sammenstød crash lock together stick perfectly inelastic restitution docking 2024 Q8 2025 Q8 Training 2025 Q13', mod: 'mod-energy', cat: 'L8–L10' },
  { title: '2D Vector Impulse–Momentum, Mechanical Power (Fv cosφ) & General 1D Potential U(x) / ∫F(x)dx', tags: 'impulse 2D average force power work integral variable force potential energy equilibrium stability thermal ski jumper cyclist Dec 2025 Q8 Training 2025 Q6', mod: 'mod-energy', cat: 'L8–L10' },
  { title: 'Composite Moment of Inertia, Parallel-Axis Theorem & Hole Subtraction', tags: 'inertimoment parallelaksesætningen cylinder hul rotation', mod: 'mod-rotation', cat: 'L11' },
  { title: 'Rolling Without Slipping, Torque, Angular Momentum & Flywheel Stress / Volumetric E/V & Operating RPM', tags: 'rulning kraftmoment impulsmoment flywheel svinghjul stress volumetric E/V MJ/m3 JET 225 rpm 2024 Q10 2025 Q9 L13', mod: 'mod-rotation', cat: 'L11–L13' },
  { title: 'Rotational SUVAT (½αt² Erratum), Torque/Work/Power, 3D COM, Rotational Collision Swing-Up, Static Equilibrium & Yo-Yo/Spool', tags: 'rotational suvat erratum 1/2 alpha t^2 angular acceleration torque work power center of mass massecenter rotational collision bullet disk rod swing up static equilibrium beam ladder supports yo-yo spool critical angle arccos arcsin r/R Summer 2024 Q13 Training 2025 Q12 L12', mod: 'mod-rotation', cat: 'L11–L12' },
  { title: 'Ideal Gas Law, Combined Gas Law, Van der Waals Real Gas, Kinetic Theory & Two-Gas Comparator', tags: 'idealgas combined snack bag van der waals vdw CO2 H2O N2 O2 two gas comparator ratio kinetisk gasteori maxwell boltzmann vrms E_int mmHg Torr psi 2024 Q12 2025 Q11 Q12', mod: 'mod-thermo1', cat: 'E1–E2' },
  { title: 'Multi-Phase Calorimetry + Freezer COP, Expansion (α & β), Inverse Conduction (Diameter D) & Radiation', tags: 'temperatur varme faseovergang freezer cop smeltevarme varmeledning inverse conduction diameter D stråling thermal expansion beta 2024 Q11 2025 Q10 202506 Q15', mod: 'mod-thermo1', cat: 'E1' },
  { title: 'Generic Calorimetry (Solve L), Two-Body Thermal Mixing (w/ Phase Change) & Mean Free Path (λ, τ)', tags: 'calorimetry kalorimetri latent heat L mixing blanding ice melt steam condense equilibrium T_eq specific heat mean free path middelfrivejlængde collision time tau vrms', mod: 'mod-thermo1', cat: 'E1–E2' },
  { title: 'Curved & Open/Closed pV-Diagram Process Builder & Adiabatic Ratio-Only (V₂/V₁, %ΔV, γ)', tags: 'curved pv diagram open closed branch isothermal adiabatic ratio percentage gamma carnot training 2025 Q13 202506 Q18', mod: 'mod-thermo2', cat: 'E3–E4' },
  { title: 'Polygon pV-Cycle Diagram with Vertex Temperatures T_i, System Entropy ΔS & Work/Heat Sign Analyzer', tags: 'kredsproces cyklisk pv diagram vertex temperature T_ref arbejde varme entropy entropi delta S 2024 Q14 2025 Q15 202506 Q17', mod: 'mod-thermo2', cat: 'E3–E4' },
  { title: 'Flowchart: Does Gas Temperature Rise or Fall? (Adiabatic / Isothermal / Isobaric / Isochoric)', tags: 'flowchart hotter colder warmer cooler temperature rise fall expand compress insulated no heat adiabatisk isoterm isobar isokor varmere koldere udvidelse kompression notes', mod: 'mod-thermo2', cat: 'E3–E4' },
  { title: 'Heat Engines (Solve-Any, 2nd Law Violation), Otto/Diesel/Stirling Cycles, Carnot, Fridges, Heat Pumps & Phase-Change Entropy', tags: 'anden hovedsætning varmemaskine solve-for-any violation otto diesel stirling compression ratio cutoff rc kølemaskine varmepumpe carnot entropi phase change ice melt cop errata 2024 Q13 Q16 Q17 Q18 2025 Q14', mod: 'mod-thermo2', cat: 'E4–E5' },
  { title: 'Gravitation, Escape Velocity, Schwarzschild Black Hole & Kepler Orbits', tags: 'gravitation kredsløb undvigelseshastighed sort hul kepler ellipse Q9', mod: 'mod-grav', cat: 'E6' },
  { title: 'Circular Orbit Inverter (Any 2 of M, r, v, T, g) & Two-Radius Energy Transfer', tags: 'orbit inverter kepler period days star planet distance two radius energy launch fall transfer Training Q10', mod: 'mod-grav', cat: 'E6' },
  { title: 'Electrostatics (3D Superposition), Charged Ball Falling in Uniform E-Field + Gravity', tags: 'coulomb elektrisk felt potential ladning falling ball uniform E 2024 Q20 2025 Q16 Q17 Q18 Q19', mod: 'mod-elec', cat: 'E7–E8' },
  { title: 'Resistance Ratio, Resistivity R(T) & Inverse ΔT (Ag/Cu/Au/Al/W Presets), Potential/Current/Energy, Ohm & Power', tags: 'modstand resistivitet inverse deltaT Ag Cu Au Al W drifthastighed ohm effekt strøm deltaV current energy electron count Q19', mod: 'mod-elec', cat: 'E8' },
  { title: 'Uniform E-Field Motion (1D/2D Polar Launch + Sheet σ), Charged Pendulum in E-Field, Electric Dipole & Source Forces', tags: 'electric dipole dipol torque pE charged pendulum string tension uniform E 202412 Q20 floor ceiling infinite sheet sigma 2D polar launch apex range current density conductivity June 2025 Q20 Training Q18', mod: 'mod-elec', cat: 'E7–E8' },
  { title: '3D Cross Product & Inverse RHR, Lorentz Force, Velocity Selector, Cyclotron (ω_c, v_max, Arc Time) & Hall Probe', tags: 'højrehåndsregel inverse rhr 3d cross product lorentz magnetfelt cyclotron omega_c v_max arc transit time hall massespektrometer 2024 Q21 Q23 Q24 Q25 2025 Q21 Q22', mod: 'mod-mag', cat: 'E9–E10' },
  { title: '4-Wire Square Zero-B, Loop Near Wire, Finite Solenoid, Coaxial Superposition, Biot-Savart & Booklet Erratum', tags: 'biot savart 4 wires square loop near wire finite solenoid coaxial superposition spole solenoide toroide booklet erratum 2pi r 2024 Q22 2025 Q20', mod: 'mod-mag', cat: 'E10–E11' },
  { title: 'Interactive Lenz 2×2 Matrix, Faraday (dB/dt Coil, Sinusoidal, Linear, Motional EMF), Magnetic Balance & Inhomogeneous B(y) Loop', tags: 'induktion faraday dB/dt sinusoidal linear lenz 2x2 matrix magnetic balance pulley 202412 Q24 inhomogeneous B(y) loop 202506 Q25 generator elektromotor kommutator maxwell 2024 Q26 2025 Q23 Q24', mod: 'mod-mag', cat: 'E11–E12' },
  { title: 'Generic Lorentz/Wire Force (qvB, ILB), Magnetic Dipole (μ, τ, U), Hall/Mass Spec Inverter & 2D Multi-Wire B(P)', tags: 'lorentz qvB ILB sin theta magnetic dipole torque NIA hall probe inverter mass spectrometer m/q multi wire superposition 2D B field', mod: 'mod-mag', cat: 'E9–E10' },
  { title: 'First Law: Q, W, ΔU for any ideal-gas process (given Q → T₂, v_rms)', tags: 'first law termodynamikkens første hovedsætning heat work internal energy isochoric isobaric adiabatic cycle', mod: 'mod-thermo2', cat: 'E03', action: () => showCard('mod-thermo2', 'flOut') },
  { title: 'Flux change → average emf, current and charge (flip / pull out / rotate coil)', tags: 'induktion flux ændring gennemsnitlig ems vend spole ladning faraday', mod: 'mod-mag', cat: 'E11', action: () => showCard('mod-mag', 'flxOut') },
  { title: 'Derivative calculator: x(t) → v, a · θ(t) → ω, α · Φ(t) → emf', tags: 'differentiate differentier afledede velocity acceleration angular', mod: 'mod-kinematics', cat: 'L1', action: () => showCard('mod-kinematics', 'dfOut') },
  { title: 'Accelerate from rest then brake to rest', tags: 'accelerate brake accelererer bremser total time distance max speed', mod: 'mod-kinematics', cat: 'L1', action: () => showCard('mod-kinematics', 'abOut') },
  { title: 'Swinging rigid body: ω, α and pivot force', tags: 'gynge swing physical pendulum bearing force lejekraft falling rod faldende stang', mod: 'mod-rotation', cat: 'L11–L12', action: () => showCard('mod-rotation', 'swgOut') },
  { title: 'Rod on off-centre pivot with applied force: α and pivot force', tags: 'stang trekant omdrejningspunkt vinkelacceleration', mod: 'mod-rotation', cat: 'L12', action: () => showCard('mod-rotation', 'rodOut') },
  { title: 'Weight on two cables / rod held by horizontal force', tags: 'two ropes cables tension snore wire snorkraft hinge finger stick ligevægt', mod: 'mod-forces', cat: 'L5', action: () => showCard('mod-forces', 'tcbOut') },
  ...SOLVE_ANY.map(f => ({ title: `Solve any: ${f.name}`, tags: `solve any blank formula isolate isoler ${f.topic}`, mod: 'mod-overview', cat: 'Solve any', action: () => openSolveAny(f.id) })),
  ...EXAM_2025.map(q => ({ title: `Dec 2025 Q${q.q}: ${q.title}`, tags: `2025 dec exam Q${q.q} ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Dec25 Q${q.q}`, action: q.load })),
  ...EXAM_202506.map(q => ({ title: `June 2025 Q${q.q}: ${q.title}`, tags: `2025 june 202506 exam Q${q.q} ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Jun25 Q${q.q}`, action: q.load })),
  ...EXAM_2025_TRAIN.map(q => ({ title: `2025 Training Q${q.q}: ${q.title}`, tags: `2025 training exam Q${q.q} ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Train Q${q.q}`, action: q.load })),
  ...EXAM_QS.map(q => ({ title: `Dec 2024 Q${q.q}: ${q.title}`, tags: `2024 dec exam Q${q.q} ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Dec24 Q${q.q}`, action: q.load })),
  ...EXAM_202405.map(q => ({ title: `Summer 2024 Q${q.q}: ${q.title}`, tags: `2024 summer may 202405 exam Q${q.q} ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Sum24 Q${q.q}`, action: q.load })),
  ...EXAM_PATTERNS.map(q => ({ title: `Pattern ${q.q}: ${q.title}`, tags: `pattern training 2026 2025 ${q.ans} ${q.steps}`, mod: 'mod-exam', cat: `Pattern ${q.q}`, action: q.load }))
];

function switchMod(modId) {
  document.querySelectorAll('.module').forEach(m => m.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const target = $(modId);
  if (target) target.classList.add('active');
  const btn = document.querySelector(`.nav-btn[data-mod="${modId}"]`);
  if (btn) btn.classList.add('active');
  $('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'instant' });
  redrawVisibleCanvases(modId);
}

function redrawVisibleCanvases(modId) {
  if (modId === 'mod-kinematics') { calcSuvat(); calcGraphIntegral(); calcProjectile(); }
  else if (modId === 'mod-uncertainty') { calcCurveFit(); }
  else if (modId === 'mod-ode') { runOde1D(); runDragProj(); }
  else if (modId === 'mod-energy') { calcLJ(); calcGenPotWork(); }
  else if (modId === 'mod-thermo1') { calcHeatCurve(); }
  else if (modId === 'mod-thermo2') { calcPvBuilder(); calcPvCycle(); }
  else if (modId === 'mod-grav') { calcElliptical(); }
  else if (modId === 'mod-rotation') { calcHangRot(); }
  else if (modId === 'mod-diagrams') { drawActiveDiagram(); }
}

// Typing re-runs the search 150 ms after the last keystroke, so a long paste is analysed once.
let searchTimer = 0;
function scheduleSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(runSearch, 150);
}

// Closing the results (Escape, click outside) also drops a search still waiting to run, so it cannot reopen them.
function closeSearch() {
  clearTimeout(searchTimer);
  $('searchResults').classList.remove('open');
}

function runSearch() {
  const raw = $('globalSearch').value;
  const q = raw.trim().toLowerCase();
  const box = $('searchResults');
  if (!q) { box.classList.remove('open'); return; }
  // A pasted question, or a short physics problem ("rms speed O2 300K"), goes to the question router
  // (03-question-router.js); so does any input the keyword search has no entry for.
  if (QRUI.isQuestion(q)) { QRUI.render(raw, box); return; }
  const terms = q.split(/\s+/);
  const hits = SEARCH_INDEX.filter(it => {
    const hay = (it.title + ' ' + it.tags + ' ' + it.cat).toLowerCase();
    return terms.every(t => hay.includes(t));
  }).slice(0, 10);
  if (!hits.length) { QRUI.render(raw, box); return; }
  box.innerHTML = hits.map((h, i) => `
    <div class="sr-item" data-idx="${i}">
      <div><div class="sr-title">${h.title}</div><div class="sr-meta">${h.tags.slice(0, 72)}</div></div>
      <span class="sr-tag">${h.cat}</span>
    </div>`).join('');
  box.querySelectorAll('.sr-item').forEach((el, idx) => {
    el.addEventListener('click', () => {
      const hit = hits[idx];
      box.classList.remove('open');
      $('globalSearch').value = '';
      if (hit.action) hit.action(); else switchMod(hit.mod);
    });
  });
  box.classList.add('open');
}

function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  html.setAttribute('data-theme', next);
  $('themeToggleBtn').textContent = next === 'light' ? 'Dark' : 'Light';
  const activeMod = document.querySelector('.module.active')?.id;
  if (activeMod) redrawVisibleCanvases(activeMod);
}

