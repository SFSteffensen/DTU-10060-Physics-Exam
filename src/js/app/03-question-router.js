// ---------- QUESTION ROUTER: paste a whole exam question → most useful solver(s) ----------
// 100% offline, 100% deterministic & algorithmic (zero ML). Pure scoring core (QR) + DOM glue (QRUI).
// The core has no DOM access, so Node can load it (module.exports guard right after QR).

// ---- Solver structural metadata: kind ('calc'|'diag'|'both'), output dimensions, direction capability ----
const QR_META = {
  ucOut: { kind: 'calc', outDims: ['any'] },
  suvOut: { kind: 'calc', outDims: ['vel', 'accel', 'pos', 'time', 'force'] },
  graphOut: { kind: 'both', outDims: ['pos', 'vel', 'accel'] },
  meetOut: { kind: 'calc', outDims: ['time', 'pos', 'vel'] },
  projOut: { kind: 'calc', outDims: ['pos', 'vel', 'time', 'angle'] },
  projFamOut: { kind: 'both', outDims: ['pos', 'vel', 'angle'] },
  ipOut: { kind: 'calc', outDims: ['vel', 'angle', 'pos', 'time'] },
  circOut: { kind: 'calc', outDims: ['pos', 'vel', 'accel', 'time'] },
  relOut: { kind: 'calc', outDims: ['vel', 'angle', 'time'] },
  rvOut: { kind: 'calc', outDims: ['vel', 'angle', 'time', 'ratio'] },
  v3Out: { kind: 'calc', outDims: ['angle', 'torque', 'any'] },
  errOut: { kind: 'calc', outDims: ['uncert', 'ratio'] },
  multiInstOut: { kind: 'both', outDims: ['uncert'] },
  fitOut: { kind: 'calc', outDims: ['uncert', 'ratio', 'any'] },
  statOut: { kind: 'calc', outDims: ['uncert'] },
  cmpOut: { kind: 'both', outDims: ['uncert'] },
  dimCheckOut: { kind: 'both', outDims: ['any'] },
  dimScaleOut: { kind: 'both', outDims: ['any'] },
  incOut: { kind: 'calc', outDims: ['force', 'accel', 'ratio'] },
  pulOut: { kind: 'calc', outDims: ['force', 'accel', 'time'] },
  stkOut: { kind: 'both', outDims: ['force', 'accel'] },
  mpOut: { kind: 'calc', outDims: ['force', 'accel', 'ratio'] },
  drgOut: { kind: 'calc', outDims: ['vel', 'force', 'accel'] },
  conOut: { kind: 'calc', outDims: ['vel', 'angle', 'force', 'time'] },
  bnkOut: { kind: 'calc', outDims: ['vel', 'angle', 'pos', 'ratio'] },
  sprOut: { kind: 'calc', outDims: ['force', 'pos', 'energy'] },
  odeOut: { kind: 'both', outDims: ['pos', 'vel', 'time'] },
  oscOut: { kind: 'calc', outDims: ['time', 'vel', 'accel'] },
  ppOut: { kind: 'calc', outDims: ['time', 'moi', 'pos'] },
  dpOut: { kind: 'calc', outDims: ['pos', 'vel', 'time'] },
  enOut: { kind: 'calc', outDims: ['energy', 'vel', 'pos', 'temp'] },
  colOut: { kind: 'calc', outDims: ['vel', 'energy', 'ratio'] },
  blkOut: { kind: 'calc', outDims: ['vel', 'energy'] },
  ljOut: { kind: 'both', outDims: ['energy', 'pos', 'force'] },
  plOut: { kind: 'calc', outDims: ['force', 'vel', 'pos', 'angle'] },
  srOut: { kind: 'calc', outDims: ['vel', 'energy', 'ratio'] },
  bpOut: { kind: 'calc', outDims: ['vel', 'pos', 'angle', 'energy'] },
  impOut: { kind: 'calc', outDims: ['force', 'vel', 'time'] },
  wpOut: { kind: 'calc', outDims: ['energy', 'power', 'force', 'vel'] },
  pwOut: { kind: 'both', outDims: ['energy', 'force', 'pos'] },
  moiOut: { kind: 'calc', outDims: ['moi'] },
  rollOut: { kind: 'both', outDims: ['accel', 'vel', 'energy'] },
  angConsOut: { kind: 'calc', outDims: ['vel', 'moi', 'ratio', 'energy'] },
  angPartsOut: { kind: 'both', outDims: ['moi', 'vel'] },
  fwOut: { kind: 'calc', outDims: ['energy', 'vel', 'stress', 'pos'] },
  hrOut: { kind: 'calc', outDims: ['accel', 'vel', 'force'] },
  wsOut: { kind: 'calc', outDims: ['stress', 'pos', 'force', 'vel'] },
  rsOut: { kind: 'calc', outDims: ['vel', 'accel', 'torque', 'energy', 'power', 'time'] },
  comOut: { kind: 'calc', outDims: ['pos'] },
  rcOut: { kind: 'calc', outDims: ['vel', 'moi', 'pos', 'angle', 'energy'] },
  eqOut: { kind: 'calc', outDims: ['force', 'torque', 'angle', 'ratio'] },
  spOut: { kind: 'calc', outDims: ['accel', 'force', 'angle'] },
  igOut: { kind: 'calc', outDims: ['press', 'vol', 'temp', 'mol'] },
  cgOut: { kind: 'calc', outDims: ['press', 'vol', 'temp'] },
  ktOut: { kind: 'both', outDims: ['vel', 'energy', 'temp'] },
  tgOut: { kind: 'both', outDims: ['vel', 'press', 'energy', 'ratio'] },
  vdwOut: { kind: 'calc', outDims: ['press', 'temp'] },
  calOut: { kind: 'calc', outDims: ['heat', 'energy', 'temp', 'time', 'power'] },
  gcOut: { kind: 'calc', outDims: ['heat', 'energy', 'temp', 'mass'] },
  hcOut: { kind: 'both', outDims: ['temp', 'time', 'heat'] },
  mixOut: { kind: 'calc', outDims: ['temp', 'heat', 'entropy'] },
  mfpOut: { kind: 'calc', outDims: ['pos', 'time', 'vel'] },
  expOut: { kind: 'calc', outDims: ['pos', 'vol', 'temp'] },
  htOut: { kind: 'calc', outDims: ['power', 'heat', 'pos', 'temp'] },
  pvbOut: { kind: 'both', outDims: ['energy', 'heat', 'press', 'vol', 'temp', 'entropy'] },
  tpOut: { kind: 'calc', outDims: ['energy', 'heat', 'temp', 'press', 'vol', 'entropy'] },
  cycOut: { kind: 'both', outDims: ['energy', 'heat', 'temp', 'entropy', 'eff'] },
  engOut: { kind: 'calc', outDims: ['eff', 'energy', 'heat', 'power', 'temp'] },
  ocOut: { kind: 'calc', outDims: ['eff', 'temp', 'energy', 'ratio'] },
  casOut: { kind: 'calc', outDims: ['eff', 'energy', 'heat'] },
  entOut: { kind: 'calc', outDims: ['entropy', 'heat', 'energy', 'temp'] },
  grOut: { kind: 'calc', outDims: ['vel', 'pos', 'time', 'accel', 'force'] },
  ellOut: { kind: 'calc', outDims: ['vel', 'pos', 'time'] },
  oiOut: { kind: 'calc', outDims: ['pos', 'vel', 'time', 'mass', 'accel'] },
  geOut: { kind: 'calc', outDims: ['pos', 'vel', 'energy'] },
  chgOut: { kind: 'calc', outDims: ['force', 'efield', 'energy'], dir: true },
  edOut: { kind: 'calc', outDims: ['efield', 'pos'] },
  efOut: { kind: 'calc', outDims: ['pos', 'vel', 'time', 'accel', 'efield'] },
  emOut: { kind: 'calc', outDims: ['pos', 'vel', 'time', 'accel', 'efield'] },
  cpOut: { kind: 'calc', outDims: ['force', 'vel', 'angle'] },
  dpDipOut: { kind: 'calc', outDims: ['torque', 'energy', 'efield'] },
  rrOut: { kind: 'calc', outDims: ['resist', 'ratio'] },
  wrOut: { kind: 'calc', outDims: ['resist', 'temp', 'vel', 'current'] },
  ohmOut: { kind: 'calc', outDims: ['efield', 'current', 'resist', 'power'] },
  pceOut: { kind: 'calc', outDims: ['efield', 'current', 'energy', 'power'] },
  resNetOut: { kind: 'calc', outDims: ['resist', 'current', 'power'] },
  hvOut: { kind: 'calc', outDims: ['power', 'current', 'resist', 'ratio'] },
  mnOut: { kind: 'calc', outDims: ['ratio', 'any'] },
  ew1Out: { kind: 'calc', outDims: ['pos', 'charge', 'energy'] },
  rhrOut: { kind: 'both', outDims: ['force', 'bfield'], dir: true },
  vsOut: { kind: 'calc', outDims: ['bfield', 'vel', 'pos', 'time', 'efield'] },
  bfOut: { kind: 'calc', outDims: ['bfield', 'current', 'force', 'pos'] },
  lenzOut: { kind: 'both', outDims: ['efield', 'current'], dir: true },
  farOut: { kind: 'calc', outDims: ['efield', 'current', 'power', 'force'] },
  sqWOut: { kind: 'both', outDims: ['bfield', 'current'], dir: true },
  lwOut: { kind: 'calc', outDims: ['force', 'bfield'] },
  mbOut: { kind: 'calc', outDims: ['current', 'bfield', 'force', 'mass'] },
  ilOut: { kind: 'both', outDims: ['force', 'accel', 'efield'], dir: true },
  mfOut: { kind: 'calc', outDims: ['force', 'torque', 'energy', 'bfield', 'current'] },
  hsOut: { kind: 'calc', outDims: ['efield', 'bfield', 'current', 'ratio'] },
  mwOut: { kind: 'both', outDims: ['bfield'], dir: true },
  ew3Out: { kind: 'calc', outDims: ['energy', 'vel', 'pos', 'bfield'] },
  ew5Out: { kind: 'calc', outDims: ['bfield', 'energy', 'efield'] },
  ew6Out: { kind: 'calc', outDims: ['efield', 'bfield'] },
  dgElecOut: { kind: 'diag', outDims: ['efield', 'force'], dir: true },
  dgWireOut: { kind: 'diag', outDims: ['bfield'], dir: true },
  dgBtOut: { kind: 'diag', outDims: ['bfield'], dir: true },
  dgBoxOut: { kind: 'both', outDims: ['pos', 'bfield'], dir: true },
  dgAngOut: { kind: 'diag', outDims: ['moi'] },
  dgTqOut: { kind: 'diag', outDims: ['torque', 'accel'], dir: true },
  dgMoiOut: { kind: 'both', outDims: ['moi', 'time'] },
  dgFbdOut: { kind: 'diag', outDims: ['force'], dir: true },
  dgKinOut: { kind: 'diag', outDims: ['vel', 'accel', 'pos'], dir: true },
  dgPulOut: { kind: 'diag', outDims: ['accel', 'force'] },
  dgOrbOut: { kind: 'diag', outDims: ['vel', 'pos'] },
  dgIndOut: { kind: 'diag', outDims: ['current', 'efield'], dir: true },
  dgEfOut: { kind: 'diag', outDims: ['efield'], dir: true },
  dgThOut: { kind: 'diag', outDims: ['eff', 'heat', 'energy'] },
  saOut: { kind: 'calc', outDims: ['any'] },
  flOut: { kind: 'calc', outDims: ['heat', 'energy', 'temp', 'vel', 'press', 'vol'] },
  flxOut: { kind: 'calc', outDims: ['efield', 'current', 'charge'] },
  dfOut: { kind: 'calc', outDims: ['vel', 'accel', 'time'] },
  abOut: { kind: 'calc', outDims: ['pos', 'time', 'vel'] },
  swgOut: { kind: 'calc', outDims: ['force', 'vel', 'accel'] },
  rodOut: { kind: 'calc', outDims: ['accel', 'force'] },
  tcbOut: { kind: 'calc', outDims: ['force'] },
};

// ---- Concept profiles: how exam questions that need each solver are typically worded ----
// Literal ph_* / u_* / eq_* tokens are concept/unit/equation features; words are EN + DA.
const QR_PROFILES = {
  ucOut: 'convert unit conversion omregn enhed si prefix scale km/h m/s',
  suvOut: 'ph_constacc ph_decel ph_rest ph_vertical u_velocity u_accel u_force u_mass u_length u_time distance how far stopping distance travel runway takeoff braking brake constant acceleration pushed force newton second law reaches speed hvor langt',
  graphOut: 'ph_graph ph_vt ph_at eq_kin_fn area under curve graph velocity time acceleration time position at time distance travelled piecewise grafen arealet under kurven',
  meetOut: 'ph_meet ph_vertical two objects meet catch up same time same height ball thrown up another dropped where do they meet moedes indhenter',
  projOut: 'ph_projectile launch angle range maximum height point of impact thrown horizontally cliff fires shell kast skraat kast vinkel nedslag u_velocity',
  projFamOut: 'ph_projectile multi trajectory family overlay trajectories curves match target impact dot launch angles speeds',
  ipOut: 'ph_projectile inverse projectile target finder required launch speed angle hit target wall height range',
  circOut: 'ph_circular centripetal acceleration rpm revolutions period radius rotor centrifuge angular speed uniform circular motion',
  relOut: 'ph_relative relative velocity crossing wind airplane heading ground speed rain falls car window relative to observer',
  rvOut: 'ph_relative river boat swimmer still water current downstream upstream heading angle round trip cross river flod baad medstroems modstroems',
  v3Out: '3d vector dot product cross product angle between vectors magnitude components prikprodukt krydsprodukt',
  errOut: 'ph_uncert eq_errprop opt_uncert uncertainty error propagation independent dependent relative percent plus minus usikkerhed fejlophobning dtu rounding',
  multiInstOut: 'ph_instrument ph_stats instrument reference systematic random compare readings voltmeter same mass sample proeve',
  fitOut: 'ph_fit eq_fit power law fit data points exponent log regression residual curvature np.array curve_fit svingningstid parameter k',
  statOut: 'ph_stats mean standard deviation sdom coverage interval sample size measurement series repeated measurements middelvaerdi standardafvigelse',
  cmpOut: 'ph_instrument eq_stdscore compare two measurements standard score std_score agree consistent discrepancy reference value significant difference sammenlign',
  dimCheckOut: 'ph_dimension dimensional analysis check units consistent which expression has correct dimensions dimensionless units of dimensionsanalyse enhedsanalyse',
  dimScaleOut: 'ph_dimension natural scale combine constants form a time length mass magnetic field exponents naturlige skalaer gravitational constant speed of light planck mu0',
  incOut: 'ph_incline ph_friction ph_constvel incline slope angle horizontal force applied friction coefficient slides down up ramp hill skier static kinetic skraaplan',
  pulOut: 'ph_elevator ph_pulley tension cable elevator cab person atwood two loads masses connected string runs over pulley released accelerate table hanging mass string tension snorkraft u_mass u_accel',
  stkOut: 'ph_stacked ph_friction blocks on top of each other stacked three blocks top middle bottom block static kinetic friction between blocks smooth surface pull center of mass massemidtpunkt klodser ovenpaa hinanden',
  mpOut: 'ph_pulley ph_friction ph_constvel two boxes tables movable pulley hanging mass rope symmetric friction coefficient',
  drgOut: 'ph_drag air resistance drag terminal velocity stokes viscosity fluid luftmodstand viskositet',
  conOut: 'ph_conical ph_circular conical pendulum rotor wall string cone angle horizontal circle rotating cylinder wall friction',
  bnkOut: 'ph_conical ph_circular banked curve road turn highway ideal design speed zero friction banking angle radius doseret sving',
  sprOut: 'ph_spring spring constant hooke stretched compressed vertical equilibrium two people pull spring ends series parallel springs extension elongation u_springk fjeder fjederkonstant',
  odeOut: 'ph_ode eq_ode differential equation numerical solve_ivp euler rk4 oscillation damped equation of motion bevaegelsesligning',
  oscOut: 'ph_oscillation spring mass damped driven harmonic oscillator frequency resonance q-factor amplitude svingning',
  ppOut: 'ph_oscillation ph_pendulum ph_rod physical pendulum small angle small oscillations rod ruler hangs from pivot amplitude moment of inertia mgd period svingningstid',
  dpOut: 'ph_drag ph_projectile projectile with air drag wind trajectory landing height rk4',
  enOut: 'ph_energy ph_incline ph_friction work energy conservation kinetic potential rotational thermal energy friction drag warming work done height speed at bottom skier ski jump wind cyclist hill raindrop warms up u_energy',
  colOut: 'ph_collision ph_stick ph_elastic momentum conservation collision crash rear-end head-on stick together lock together docking inelastic elastic restitution impuls stoed kollision',
  blkOut: 'ph_collision bullet passes through block penetrates perforates double block two blocks bullet speed after leaving first block embeds second block skud',
  ljOut: 'lennard jones potential intermolecular force equilibrium distance',
  plOut: 'ph_pendulum ph_energy pendulum string tension horizontal vertical bob initial horizontal speed loop snorkraft snoren vandret',
  srOut: 'ph_spring ph_rest ph_recoil blocks pushed apart spring released compressed between explosion recoil decay alpha particle nucleus fusion deuterium tritium momentum zero mev u_energy',
  bpOut: 'ph_ballistic ph_collision ph_pendulum ph_stick ballistic pendulum bullet embeds wooden block hanging string swings maximum height angle',
  impOut: 'ph_impulse ph_collision 2d impulse momentum vector baseball bat rebounds average force contact time delta p',
  wpOut: 'ph_energy mechanical power work done force velocity angle cosine watt fv cos',
  pwOut: 'ph_energy potential energy curve u(x) force derivative negative gradient work integral variable force f(x) equilibrium stability',
  moiOut: 'ph_rod ph_rigid moment of inertia composite parallel axis hole disk thin rod bar stick homogeneous about axis inertimoment',
  rollOut: 'ph_rolling ph_incline rolling without slipping race sphere cylinder hoop ring incline which reaches bottom first rolls ruller',
  angConsOut: 'ph_angmom ph_rigid ph_rod angular momentum conservation disc dropped onto rotating disc common angular velocity spins skater omega',
  angPartsOut: 'ph_angmom angular momentum particles about origin r x p',
  fwOut: 'ph_rigid ph_stress flywheel energy storage volumetric energy density maximum rotation speed rpm material stress svinghjul',
  hrOut: 'ph_pulley ph_rigid ph_rolling hanging mass falls string wound massive pulley mass M angular velocity omega cylinder rolling incline rope axle block falls distance',
  wsOut: 'ph_stress ph_circular eq_stress whirling ball rotates horizontal plane rod fiber carbon maximum stress diameter break tension',
  rsOut: 'ph_torque ph_angacc ph_rigid rotational kinematics suvat angular velocity acceleration torque work power tau i alpha u_torque u_moi',
  comOut: 'center of mass 3d coordinates point masses weighted average massemidtpunkt tyngdepunkt',
  rcOut: 'ph_angmom ph_collision ph_rigid ph_rod rotational collision bullet shot into cylinder rod disk embeds bearing axis pivot swing up height',
  eqOut: 'ph_equilibrium ph_torque static equilibrium ladder leans frictionless wall beam two supports normal force minimum static friction tipping stige ligevaegt hinge hinged hinge force cable wire tension angle with the beam boom sign hangs free end bjaelke haengsel haengslet kabel snor snorkraft wiren vinkel vaeg yderste ende',
  spOut: 'ph_spool ph_rolling ph_torque yo-yo spool inner axle outer radius pulled angle critical angle reverse rolling direction',
  igOut: 'ph_idealgas eq_pvnrt ideal gas pressure volume temperature moles number of molecules container pv nrt how many moles u_pressure u_volume u_mol u_temp',
  cgOut: 'ph_idealgas eq_two_state combined gas law p1 v1 t1 p2 v2 t2 sealed rigid tank heated pressure rises increases constant volume bag expands snack bag balloon tyre state 1 state 2 final pressure u_temp u_pressure',
  ktOut: 'ph_kinetic eq_kt kinetic theory rms speed root mean square molecules molecular speed average translational kinetic energy maxwell boltzmann molar mass degrees of freedom heat capacity cv cp gamma',
  tgOut: 'ph_kinetic eq_kt compare two gases identical containers same temperature hydrogen oxygen nitrogen helium ratio vrms pressure internal energy',
  vdwOut: 'ph_vdw eq_vdw van der waals real gas equation of state co2 h2o constants a b deviation from ideal pressure',
  calOut: 'ph_heat specific heat calorimetry melting boiling ice water heating time power freezer phase change latent heat warms up u_temp u_power kog vand',
  gcOut: 'ph_heat generic calorimetry specific heat latent heat mass temperature change q mc delta t m l',
  hcOut: 'ph_heat heating curve cooling curve temperature as a function of time figure heat supplied at a constant rate substance solid form pure liquid form gas phase melting boiling plateau segment opvarmningskurve fast stof ren vaeske',
  mixOut: 'ph_heat thermal mixing equilibrium temperature ice dropped into water steam condenses calorimeter two bodies',
  mfpOut: 'ph_mfp ph_kinetic mean free path molecular diameter collision time average time between collisions middelfri vejlaengde',
  expOut: 'ph_expansion thermal expansion linear expansion coefficient alpha beta length increases rail bridge rod heated volume expansion area expansion udvidelse',
  htOut: 'ph_conduction u_thermcond heat conduction heat flow through wall layers series thickness thermal conductivity diameter saucepan pot radiation stefan boltzmann emissivity heat loss window insulation rate of heat transfer ledningsevne u_power',
  pvbOut: 'ph_cycle ph_process eq_thermo_proc pv diagram graph process curved path isothermal adiabatic open branch work area',
  tpOut: 'ph_process eq_thermo_proc isothermal isobaric isochoric adiabatic compression expansion gamma ratio volume decreases percent piston final temperature u_temp',
  cycOut: 'ph_cycle eq_cycle_wq pv diagram cycle closed loop vertex temperature work heat sign w q positive negative a b c d kredsproces',
  engOut: 'ph_engine eq_engine_vars heat engine refrigerator freezer heat pump carnot efficiency cop reservoir hot cold q_h q_c work',
  ocOut: 'ph_otto ph_engine otto cycle diesel cycle stirling cycle gasoline compression ratio cutoff ratio gamma thermal efficiency',
  casOut: 'ph_engine eq_engine_vars cascaded two engines combined two stage engine exhaust heat of first drives second overall efficiency engines in series',
  entOut: 'ph_entropy eq_entropy ph_process entropy change isothermal reversible irreversible free expansion melting ice universe second law delta s j/k u_entropy',
  grOut: 'ph_orbit planet star mass orbital period circular orbit escape velocity gravitational black hole surface gravity u_mass',
  ellOut: 'ph_orbit ph_ellipse elliptical orbit kepler perihelion aphelion vis viva period radius',
  oiOut: 'ph_orbit circular orbit inverter kepler third law orbital period days star planet distance mass speed gravity',
  geOut: 'ph_grav_energy ph_orbit two radius gravitational energy launch vertically earth surface maximum distance height drop fall orbit transfer',
  chgOut: 'ph_charges point charges coulomb force superposition electric field potential energy configuration square corners triangle u_charge force between two charges distance',
  edOut: 'ph_efield ph_plane ph_potential u_sigma infinite plane line charge parallel plates potential difference surface charge density',
  efOut: 'ph_efield ph_plane charged ball particle falling in uniform electric field gravity charged particle room floor charge density',
  emOut: 'ph_efield ph_plane uniform electric field 1d 2d motion deflection polar launch apex height range sheet sigma floor ceiling enters between the plates plate length leaves the plates exit angle vertical deflection horizontal distance afboejning afboejes pladerne lange',
  cpOut: 'ph_efield ph_pendulum charged pendulum pith ball block string tension uniform electric field released perpendicular parallel equilibrium angle',
  dpDipOut: 'ph_dipole ph_efield electric dipole moment torque potential energy uniform electric field p e sin cos',
  rrOut: 'ph_circuit eq_res_ratio resistance ratio two wires same material length diameter ratio resistivity r_a r_b which wire larger resistance',
  wrOut: 'ph_circuit resistivity temperature coefficient resistance at higher temperature drift velocity electrons current density wire cross section copper wire u_resist u_temp',
  ohmOut: 'ph_circuit ohm law current voltage power resistor dissipated u_voltage u_current u_resist u_power rc circuit capacitor capacitance charging discharging discharges time constant tau exponential microfarad kondensator kapacitans oplades aflades opladning afladning tidskonstant',
  pceOut: 'ph_circuit ph_potential potential difference delta v e d current charge per second electron count energy dissipated p delta t',
  resNetOut: 'ph_circuit series parallel resistors equivalent resistance combination network resistors connected',
  hvOut: 'ph_circuit hvdc high voltage direct current power line transmission loss cable resistance power transmitted kv km',
  mnOut: 'conduction electrons per atom electron density metal mass density molar mass silver copper aluminium free electrons per cubic metre',
  ew1Out: 'ph_charges equilibrium where is net force zero third charge placed between two charges on a line closest approach fired toward repelled stops',
  rhrOut: 'ph_bfield ph_wire eq_lorentz right hand rule direction of force cross product lorentz force electron moving parallel wire direction inverse rhr u_bfield',
  vsOut: 'ph_bfield ph_trajectory eq_lorentz velocity selector cyclotron radius of circular motion ion mass spectrometer charged particle in magnetic field accelerated potential drop crossed electric magnetic u_bfield u_velocity u_charge',
  bfOut: 'ph_bfield ph_wire magnetic field from current wire solenoid finite solenoid coaxial solenoids loop toroid core u_current u_bfield',
  lenzOut: 'ph_induction ph_cw_ccw eq_dbdt lenz direction of induced current magnet moves toward away loop ring clockwise counterclockwise opposes change decreases increases',
  farOut: 'ph_induction eq_dbdt faraday emf magnitude dB/dt linear sinusoidal b(t) changing flux rate of change motional emf rail rod moving generator rotating coil peak emf n turns area induced current u_voltage u_current',
  sqWOut: 'ph_wire ph_bfield four wires square centre field zero',
  lwOut: 'ph_wire ph_bfield square loop near long straight wire force on loop current i current I distance h',
  mbOut: 'ph_bfield ph_wire ph_pulley current loop magnetic balance hanging mass movable pulley strands equilibrium current i mg bl',
  ilOut: 'ph_inhom_b ph_bfield ph_induction rectangular current loop falling inhomogeneous magnetic field b(y) net force acceleration induced emf',
  mfOut: 'ph_bfield ph_wire ph_torque magnetic force on wire ilb sin theta magnetic dipole moment torque potential energy nia',
  hsOut: 'ph_hall eq_hall ph_bfield hall probe strip thickness hall voltage charge carrier density mass spectrometer inverter',
  mwOut: 'ph_wire ph_bfield two long parallel wires multi wire 2d magnetic field superposition point p out of page into page',
  ew3Out: 'ph_bfield ph_trajectory synchrotron kinetic energy ev electron volt proton circular path radius accelerated through potential difference electric field over distance',
  ew5Out: 'ph_bfield ph_wire ph_hall solenoid magnetic dipole moment flip energy hall strip hall voltage semiconductor carrier density field measurement',
  ew6Out: 'ph_induction mutual induction concentric loops inner loop outer loop dynamo bicycle magnet flux emf',
  dgElecOut: 'ph_charges ph_efield ph_potential point charges triangle square direction of electric field potential at point draw sketch u_charge',
  dgWireOut: 'ph_wire ph_bfield wires square straight wires magnetic field direction currents into out of plane',
  dgBtOut: 'ph_trajectory ph_bfield eq_b_regions particle curves spiral left right regions B1 B2 trajectory direction sign of charge into plane out of plane',
  dgBoxOut: 'ph_bfield ph_trajectory rectangular box field region exit side radius ion enters leaves width height chlorine',
  dgAngOut: 'ph_angmom eq_ang_cmp angular momentum particles compare L_A L_B ranking',
  dgTqOut: 'ph_torque ph_angacc torque forces on disc net torque compare lever arm rotation direction finger supports equilibrium disks angular acceleration',
  dgMoiOut: 'ph_rod ph_rigid ph_oscillation moment of inertia frame point masses rods cross physical pendulum period pivot small oscillations bearing stick axis',
  dgFbdOut: 'ph_fbd ph_friction free body diagram which forces act how many forces normal force friction direction box block pulled contact ground person runs walks static friction forward',
  dgKinOut: 'ph_graph eq_kin_fn direction of average acceleration change of velocity delta v turns car turns velocity acceleration vectors graphs x(t) v(t) a(t) bird vertical acceleration',
  dgPulOut: 'ph_pulley ph_graph ph_friction eq_ramp_force acceleration graph rough table pulled by hanging mass friction reverses breakaway force',
  dgOrbOut: 'ph_orbit ph_ellipse elliptical orbit velocity vectors where is speed largest focus',
  dgIndOut: 'ph_induction ph_graph eq_dbdt induced current graph B(t) I(t) loop ring current as function of time',
  dgEfOut: 'ph_efield eq_efield_cmp field lines density points strength of electric field largest A B C D',
  dgThOut: 'ph_engine eq_engine_vars thermodynamic device schematic t_h t_c q_h w which statements possible second law',
  saOut: 'solve any formula for the unknown isolate rearrange resistivity wire length diameter solenoid toroid wire loop arc current needed charged sheet line charge radiation emissivity hoop tension young modulus strain undeflected speed',
  flOut: 'ph_heat first law of thermodynamics heat added to the gas work done by the gas change in internal energy constant volume constant pressure rigid container rms speed after heat is added termodynamikkens foerste hovedsaetning tilfoeres varme indre energi arbejde',
  flxOut: 'ph_induction average induced emf coil is flipped rotated pulled out of the magnetic field change in flux total charge that flows gennemsnitlig elektromotorisk kraft spole vendes drejes traekkes ud ladning',
  dfOut: 'position as a function of time x(t) theta(t) given by the expression find velocity and acceleration angular velocity angular acceleration at time t flux as a function of time differentiate stedfunktion som funktion af tiden vinkelhastighed',
  abOut: 'ph_constacc ph_decel ph_rest starts from rest accelerates then brakes to a stop whole movement takes total time how far maximum speed starter fra hvile accelererer derefter bremser samlede tid',
  swgOut: 'ph_pendulum swing released from height force on the bearing pivot lowest position physical pendulum falling stick angular acceleration as function of angle gynge lejet kraften laveste punkt',
  rodOut: 'thin rod resting on a support point pivot not at the centre pushed down with a force angular acceleration just after support force stang trekant skubbes vinkelacceleration kontaktpunkt',
  tcbOut: 'mass hung from two ropes cables strings at angles with the horizontal tension in each finger holds a stick on a hinge horizontal force haenger i to snore snorkraft vinkel med vandret pind',
};

const QR = (() => {
  // ---- Normalisation -------------------------------------------------------------------------
  // Handles LaTeX source, Typst, plaintext ("20 deg C", "m/s^2", "1.6e-19 C", "mu_k") and text copied
  // from rendered math (KaTeX/MathJax/PDF), where symbols arrive as look-alike Unicode split over lines.
  // æøå → ae/oe/aa, then strip every other diacritic (ä, ö, ü, é, Ångström's Å …) via NFD.
  const foldDa = s => s.replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa');
  const stripMarks = s => s.normalize('NFD').replace(/a\u030a/g, 'å').replace(/[\u0300-\u036f]/g, '');

  // keepDa keeps æøå (for the Danish stemmer, which needs them); every other diacritic is still stripped.
  function normalizeLight(text, keepDa = false) {
    let s = String(text || '');
    s = s.replace(/[∘˚º]/g, '°');                        // ring operator / ring above / ordinal → degree (before NFKC eats them)
    s = s.normalize('NFKC');                             // µ→μ, ℃→°C, Ω-sign→Ω, ²→2, ⁻→−, full-width → ASCII
    s = s.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[−–—]/g, '-').replace(/[×✕]/g, ' x ').replace(/[∗·⋅]/g, '*');
    s = s.replace(/\*\*/g, '^');                         // Python-style powers
    // Typst math: upright("m/s"), "kg", 10^(-19), frac(1, 2), 1.6 times 10, plus.minus, degree.c, k Omega
    s = s.replace(/\b(?:upright|bold|italic|op|vec|hat|arrow|overline|abs|norm|text|lr|serif|sans|cal)\(([^()]*)\)/g, ' $1 ');
    s = s.replace(/\bfrac\(([^(),]*),([^()]*)\)/g, ' $1 / $2 ').replace(/\b(?:sqrt|root)\(/g, ' sqrt(');
    s = s.replace(/([\^_])\(([^()]*)\)/g, '$1$2').replace(/"/g, '');
    s = s.replace(/\bplus\.minus\b|\bminus\.plus\b/g, '±').replace(/\bdegree\.c\b/g, '°C').replace(/\bdegree\.f\b|\bdegree\b(?=\s*[CcKk]\b)/g, '°');
    s = s.replace(/(\d)\s*(?:times|dot|dot\.op|ast)\s*(?=10\b)/g, '$1 x ');
    s = s.replace(/\\Omega\b/g, ' ohm ').replace(/(\d\s*(?:[kMmG]\s*)?)Omega\b/g, '$1ohm');   // Ω (Typst/LaTeX), not ω
    s = s.replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°').replace(/\\circ/g, '°').replace(/\\(?:degree|textdegree)/g, '°');
    s = s.replace(/\\pm\b|\\mp\b/g, ' ± ');
    s = s.replace(/\\(?:text|mathrm|mathbf|boldsymbol|vec|hat|operatorname)\s*\{([^}]*)\}/g, ' $1 ');
    s = s.replace(/\\frac\s*\{([^}]*)\}\s*\{([^}]*)\}/g, ' $1 / $2 ');
    s = s.replace(/\\(cdot|times|quad|qquad|left|right|,|;|!)/g, ' ');
    s = s.replace(/\\(omega|alpha|theta|mu|rho|sigma|tau|epsilon|varepsilon|lambda|gamma|phi|pi|delta|Delta|Omega)\b/gi, ' $1 ');
    s = s.replace(/[${}\\]/g, ' ');
    s = s.replace(/±|\+\/-|\+-(?=\s*\d)/g, ' ± ').replace(/\s+/g, ' ');
    s = s.replace(/([a-z0-9])_\s+([a-z0-9])/gi, '$1_$2');  // re-join LaTeX subscripts like v_{\text{rms}} -> v_rms
    s = s.replace(/ω/g, ' omega ').replace(/α/g, ' alpha ').replace(/θ/g, ' theta ').replace(/μ/g, ' mu ')
         .replace(/ρ/g, ' rho ').replace(/σ/g, ' sigma ').replace(/τ/g, ' tau ').replace(/ε/g, ' epsilon ')
         .replace(/λ/g, ' lambda ').replace(/γ/g, ' gamma ').replace(/Δ|δ/g, ' delta ').replace(/Ω/g, ' ohm ');
    s = s.toLowerCase();
    s = keepDa ? stripMarks(s) : stripMarks(foldDa(s));
    s = s.replace(/(\d)\s*e\s*([-+]?\d+)\b/g, '$1 x 10^$2');                       // 1.6e-19 → 1.6 x 10^-19
    s = s.replace(/(\d\s*)mu\s+(?=[a-z]{1,3}\b)/g, '$1mu');                         // "5 μ C" → "5 muc" (micro prefix)
    s = s.replace(/(\d\s*)([kmg])\s+ohm\b/g, '$1$2ohm');                            // "4.7 k Ω" → 4.7 kohm
    s = s.replace(/°\s*c\b|\bdeg(?:rees?)?\s*(?:c\b|celsius\b)|\bcelsius\b|\bfahrenheit\b/g, ' degc ')
         .replace(/°\s*k\b/g, ' k ').replace(/°/g, ' deg ');
    return s.replace(/\s+/g, ' ').trim();
  }
  function normalize(text, keepDa = false) {
    return normalizeLight(text, keepDa).replace(/±/g, ' ± plus minus ').replace(/\s+/g, ' ').trim();
  }

  // ---- Units → dimension features (number in front + (?!\s*\)) so MCQ letters "0 G)" don't fire) ----
  // NUM matches a whole number ("3", "1,5", ".5", "1.6 x 10^-19") atomically: the lookahead captures the
  // greedy match once and \1 consumes it, so a failing unit never backtracks into the digits. Starting only
  // where no digit/separator precedes keeps a long digit run to one attempt, so each pattern is linear.
  const NUM = String.raw`(?<![\d.,])(?=((?:\d[\d.,]*|\d*\.\d+)(?:\s*(?:\*|x)?\s*10\s*\^?\s*-?\s*\d+)?\s*))\1`;
  const NOT_OPT = String.raw`(?!\s*\))`;
  const UNIT_FEATS = [
    // Compound units first (more specific than single-letter units)
    [String.raw`(?:k|m)?w\s*\/\s*\(?\s*m\s*\*?\s*k\s*\)?`, 'u_thermcond'],
    [String.raw`(?:k|m)?j\s*\/\s*\(?\s*k?g\s*\*?\s*(?:k|degc)\s*\)?`, 'u_specheat'],
    [String.raw`(?:n|mu|u|m)?c\s*\/\s*m\s*\^?\s*2`, 'u_sigma'],
    [String.raw`(?:k|m)?g\s*\/\s*(?:c?m)\s*\^?\s*3`, 'u_density'],
    [String.raw`(?:k|m|c)?n\s*\*\s*m\b|(?:\b|\s)n\s+m\b`, 'u_torque'],
    [String.raw`kg\s*\*?\s*m\s*\^?\s*2`, 'u_moi'],
    [String.raw`(?:k|c|m)?m\s*\/\s*s\s*\^?\s*2|m\s*\/\s*s\s*\/\s*s|m\s*\*?\s*s\s*\^?\s*-2`, 'u_accel'],
    [String.raw`(?:k|c|m)?m\s*\/\s*s\b(?!\s*\^)|km\s*\/\s*h|km\/t`, 'u_velocity'],
    [String.raw`(?:k|m|c|mu|n)?m\s*\^?\s*3\b|(?:m|d)?l\b` + NOT_OPT, 'u_volume'],
    [String.raw`(?:k|c|m)?m\s*\^?\s*2\b`, 'u_area'],
    [String.raw`(?:k|m)?n\s*\/\s*m\b`, 'u_springk'],
    [String.raw`(?:k|m|mu|u|n|g)?(?:v\s*\/\s*m|n\s*\/\s*c)\b`, 'u_efield'],
    [String.raw`(?:k|m|g)?j\s*\/\s*k\b`, 'u_entropy'],
    // Simple units
    [String.raw`(?:k|m|g)?n\b(?!\s*[\/\*])` + NOT_OPT, 'u_force'],
    [String.raw`(?:k|m)?g\b(?!\s*[\/\*])` + NOT_OPT + String.raw`|tons?\b|tonnes?\b|amu\b`, 'u_mass'],
    [String.raw`(?:k|m|g)?j\b(?!\s*\/)` + NOT_OPT + String.raw`|(?:k|m|g)?ev\b|k?wh\b|k?cal\b`, 'u_energy'],
    [String.raw`(?:k|m|g)?w\b(?!\s*\/)` + NOT_OPT, 'u_power'],
    [String.raw`degc\b|kelvin\b|k\b(?!\s*g)` + NOT_OPT, 'u_temp'],
    [String.raw`(?:k|m|g)?pa\b|atm\b|m?bar\b|mmhg\b|torr\b`, 'u_pressure'],
    [String.raw`mol\b`, 'u_mol'],
    [String.raw`(?:n|p|mu|u|m)?c\b(?!\s*\/)` + NOT_OPT, 'u_charge'],
    [String.raw`(?:k|m)?v\b(?!\s*\/)` + NOT_OPT, 'u_voltage'],
    [String.raw`(?:m|mu|u)?a\b(?!\s*\/)` + NOT_OPT, 'u_current'],
    [String.raw`(?:m|mu|u|n)?t\b(?!\s*\/)` + NOT_OPT + String.raw`|tesla\b|gauss\b`, 'u_bfield'],
    [String.raw`(?:k|m|g)?ohm\b`, 'u_resist'],
    [String.raw`rpm\b|omdr`, 'u_rpm'],
    [String.raw`(?:m|mu|u)?rad\s*\/\s*s`, 'u_angvel'],
    [String.raw`(?:k|m|g)?hz\b`, 'u_freq'],
    [String.raw`(?:m|c|k|mu|u)?m\b(?!\s*(?:\/|\^|\*\s*s))` + NOT_OPT + String.raw`|\bau\b`, 'u_length'],
    [String.raw`(?:m|mu|u|n)?s\b(?!\s*\/)` + NOT_OPT + String.raw`|min(?:utter)?\b|hours?\b|timer?\b|days?\b|doegn\b|years?\b|yr\b`, 'u_time'],
    [String.raw`(?:m|g)pa\b|n\s*\/\s*m\s*\^?\s*2`, 'u_stress'],
  ].map(([u, f]) => [new RegExp(NUM + '(?:' + u + ')', 'g'), f]);

  // Unit feature → number of "<number> <unit>" matches in normalizeLight text.
  function unitCounts(nl) {
    const out = new Map();
    if (!/\d/.test(nl)) return out;
    for (const [re, f] of UNIT_FEATS) {
      re.lastIndex = 0;
      const m = nl.match(re);
      if (m) out.set(f, m.length);
    }
    return out;
  }

  // ---- Equation / mathematical notation signatures (on normalizeLight text) ----
  const EQ_FEATS = [
    [/\bd\s*(?:b|phi)\s*\/\s*d\s*t\b|\bb\s*\(\s*t\s*\)/, 'eq_dbdt'],
    [/\b[vxa]\s*\(\s*t\s*\)/, 'eq_kin_fn'],
    [/\bv_?rms\b|\be_?int\b|\b[35]\s*\/\s*2\s*n\s*r\s*t\b|\bk_?b\s*t\b/, 'eq_kt'],
    [/\bp\s*v\s*=\s*n\s*r\s*t\b/, 'eq_pvnrt'],
    [/\bp_?[12]\s*v_?[12]\b|\bv_?2\s*\/\s*v_?1\b|\bt_?2\s*\/\s*t_?1\b/, 'eq_two_state'],
    [/\bp\s*v\s*\^?\s*gamma\b|\bgamma\s*=\s*1\.\d|\bdelta\s*e_?(?:ab|bc|cd|da|ac|ad)\b/, 'eq_thermo_proc'],
    [/\b[wq]\s*_?\s*(?:ab|bc|cd|da)\b|\ba\s*(?:-|->)+\s*b\s*(?:-|->)+\s*c\b/, 'eq_cycle_wq'],
    [/\b[qt]\s*_?\s*[hc]\b|\bk_?[rp]\s*=|\bcop\s*=/, 'eq_engine_vars'],
    [/\bdelta\s*s\b/, 'eq_entropy'],
    [/\bl_?[a-d]\s*[<>]=?\s*l_?[a-d]\b/, 'eq_ang_cmp'],
    [/\br_?[ab]\s*\/\s*r_?[ab]\b|\brho\s*\*?\s*l\s*\/\s*a\b/, 'eq_res_ratio'],
    [/\bd\s*(?:theta|omega)\s*\/\s*d\s*t\b|\bsolve_ivp\b/, 'eq_ode'],
    [/\b(?:q\s*)?v\s*x\s*b\b|\bq\s*e\s*=\s*q\s*v\s*b\b|\bf\s*=\s*q\s*e\b|\bcrossed\s+(?:uniform\s+)?(?:e\s+and\s+b|electric\s+and\s+magnetic)\s+fields?\b|\bwithout\s+deflect/, 'eq_lorentz'],
    [/\be\s*\(\s*[a-d]\s*\)\s*[<>]=?\s*e\s*\(\s*[a-d]\s*\)|\bv\s*\(\s*[a-d]\s*\)\s*[<>]=?\s*v\s*\(\s*[a-d]\s*\)/, 'eq_efield_cmp'],
    [/\b(?:b_?1\b.*\bb_?2\b|b_?2\b.*\bb_?1\b)/, 'eq_b_regions'],
    [/\bnp\.array\b|\bcurve_fit\b|\blog-?log\b/, 'eq_fit'],
    [/\bdelta\s*[a-z]\s*\/\s*[a-z]\b/, 'eq_errprop'],
    [/\bsigma\s*=\s*f\s*\/\s*a\b/, 'eq_stress'],
    [/\bv_?h\s*=|\bhall\s+(?:voltage|potential|probe|effect|strip)\b/, 'eq_hall'],
    [/\bvan\s+der\s+waals\b|\(\s*p\s*\+\s*a/, 'eq_vdw'],
    [/\bstd_?score\b|\bz[- ]?score\b/, 'eq_stdscore'],
    [/\bf\s*=\s*k\s*\*?\s*t\b/, 'eq_ramp_force'],
  ];

  // ---- Case-sensitive noun-anchored symbolic quantity extractor (for zero-unit symbolic questions) ----
  const SYM_RULES = [
    [/\b(?:mass|block|body|particle|planet|star|masse)\s+[mM]\b/, 'mass'],
    [/\b(?:velocity|speed|fart|hastighed)\s+v(?:_[012if]|_?rms)?\b/, 'vel'],
    [/\b(?:charge|ladning)\s+[qQ](?:_[012])?\b/, 'charge'],
    [/\b(?:magnetic\s+)?field\s+B(?:_[012])?\b|\\mu_0|μ_0/, 'bfield'],
    [/\b(?:electric\s+)?field\s+E(?:_[012])?\b|\\varepsilon_0|ε_0/, 'efield'],
    [/\b(?:current|stroem)\s+I(?:_[012])?\b/, 'current'],
    [/\b(?:resistance|modstand)\s+R(?:_[012abAB])?\b/, 'resist'],
    [/\b(?:voltage|potential(?:\s+difference)?)\s+(?:Δ|delta\s*)?V\b/, 'efield'],
    [/\b(?:temperature|temperatur)\s+T(?:_[12HC])?\b|k_B/, 'temp'],
    [/\b(?:pressure|tryk)\s+[pP](?:_[12])?\b/, 'press'],
    [/\b(?:volume|volumen)\s+V(?:_[12])?\b/, 'vol'],
    [/\b(?:spring\s+)?constant\s+k\b/, 'springk'],
    [/\b(?:moment\s+of\s+)?inertia\s+I(?:_[12])?\b/, 'moi'],
    [/\b(?:force|tension|kraft)\s+[FTN]\b/, 'force'],
    [/\b(?:angle|vinkel)\s+(?:\\theta|θ|theta|phi|φ)\b/, 'angle'],
    [/\\omega(?:_[012if])?|ω/, 'vel'],
    [/\\tau|τ/, 'torque'],
  ];

  // Negation / zero-friction pre-pass before PHRASES so "frictionless" or "ignore air resistance" don't fire ph_friction/ph_drag/ph_circuit
  function stripNegatedPhysics(norm) {
    return norm
      .replace(/\b(?:ignore|ignoring|neglect|neglecting|without|no|zero|ingen|uden|se bort fra)\s+(?:the\s+)?(?:air resistance|drag|friction|friktion|luftmodstand|gnidning)\b/g, ' ')
      .replace(/\b(?:frictionless|gnidningsfri(?:t|e)?|friktionsfri(?:t|e)?|smooth|glat)\b/g, ' ph_smooth ');
  }

  // ---- Phrases (on normalised text) → strong concept features ----
  // An ordered "a .* b .* c" chain backtracks polynomially when it fails on long input, so chains of
  // two or more gaps are written as (?=(.*?b))\1: the lazy lookahead finds the first b, \1 commits to it.
  const PHRASES = [
    [/stick(?:s)? together|lock(?:s|ed)? together|move(?:s)? (?:off )?as one|slide off as one|haenger sammen|klistrer sammen|sidder fast|fuldstaendig uelastisk|perfectly inelastic|completely inelastic|totally inelastic/, 'ph_stick'],
    [/head[- ]on|rear[- ]end|collid|collision|kollid|kollision|stoed(?![a-z0-9_])|crash|impact(?:s)? (?:with|into) (?!the (?:ground|floor|earth|planet))|bump|towards? each other|mod hinanden|(?:strikes|hits) (?:a|the|another) (?!ground|floor|earth|brakes?|bremse)|struck|hit (?:by|at)|rammer (?:en|den)|shot into|skydes ind|embeds?(?: itself)? into|sidder fast i/, 'ph_collision'],
    [/elastic(?:ally)? collision|elastisk (?:stoed|kollision)/, 'ph_elastic'],
    [/impulse|kraftens impuls|contact time|kontakttid|average force (?:on|exerted|during)/, 'ph_impulse'],
    [/ballistic pendulum|ballistisk pendul|bullet (?=(.*? embeds? ))\1(?=(.*? block ))\2(?=(.*? (?:string|hang|swing)))/, 'ph_ballistic'],
    [/fusion|deuterium|tritium|radioactive|alpha particle|nuclear decay|decays? into/, 'ph_recoil'],
    [/constant (?:speed|velocity)|konstant (?:fart|hastighed)|uniform velocity/, 'ph_constvel'],
    [/constant (?:force|acceleration)|konstant (?:kraft|acceleration)/, 'ph_constacc'],
    [/slow(?:s|ing)? down|decelerat|brak(?:e|es|ing)|bremse|nedbremse|comes? to (?:a )?(?:complete )?(?:stop|rest)|standser|stopper/, 'ph_decel'],
    [/from rest|starts? (?:at|from) rest|released from rest|fra hvile|stillestaaende|standstill|stationary/, 'ph_rest'],
    [/free ?fall|frit fald|dropped|falls? from|slippes|tabes|thrown (?:vertically|straight) up|kastes lodret|lodret op/, 'ph_vertical'],
    [/projectile|thrown at an angle|launched .* at (?:an )?angle|fires? a (?:shell|ball|projectile)|launch angle|skraat kast|kastes skraat|range of|point of impact|nedslag|initial angle|vinkel(?:en)? .* vandret|cliff/, 'ph_projectile'],
    [/inclined? plane|incline|slope|skraaplan|haeldning|ramp|hill|bakke/, 'ph_incline'],
    [/pulley|trisse|over a (?:massless )?(?:frictionless )?(?:pulley|wheel)|atwood/, 'ph_pulley'],
    [/elevator|(?:an?|the|in (?:an?|the)) lift(?![a-z0-9_])|lift (?:cab|cable|acceler)|elevatorkabine|elevatorstol/, 'ph_elevator'],
    [/on top of (?:each other|one another)|stacked|ovenpaa hinanden|top block|bottom block|middle block|oeverste klods|nederste klods/, 'ph_stacked'],
    [/spring|fjeder|hooke|(?:spring|fjeder) .* compressed|compressed (?:spring|fjeder|between)|sammenpresset|stretched|stramt/, 'ph_spring'],
    [/pendul|string (?:is|becomes) (?:horizontal|vertical)|snoren er (?:vandret|lodret)|swing|gynge/, 'ph_pendulum'],
    [/physical pendulum|fysisk pendul|thin (?:homogeneous )?(?:rod|stick|bar)(?![a-z0-9_])|tynd (?:homogen )?stang|rod(?![a-z0-9_])|pind(?![a-z0-9_])|stick(?!s? together)|(?<!\d\s?)(?<!\.\d\s?)bar(?![a-z0-9_])(?!\s+(?:of|to|pressure|atm))|stang|ruler|lineal|met(?:er|re) stick|bearing|leje|pivot|omdrejningspunkt|(?:rotation|central) axis|axis of rotation|omdrejningsakse|akse(?![a-z0-9_])/, 'ph_rod'],
    [/angular acceleration|vinkelacceleration|\balpha\b(?!\s*(?:particle|partikel|decay|expansion))/, 'ph_angacc'],
    [/conical pendulum|konisk(?:e)? pendul|horizontal circular|horizontal circle|vandret cirkel|cone(?![a-z0-9_])|kegle|banked (?:curve|road|turn)|doseret sving|rotor wall|rotating (?:cylinder|drum) wall/, 'ph_conical'],
    [/circular (?:motion|path|orbit)|cirkelbevaegelse|centripetal|centrifuge|rpm|revolutions? per|omdr(?:ejninger)?|rotates? .* (?:per|\/) ?min/, 'ph_circular'],
    [/roll(?:s|ing)? without slip|rolls?(?![a-z0-9_])|ruller|rulning|rolling/, 'ph_rolling'],
    [/moment of inertia|inertimoment|disk|disc|(?<!gas\s)cylinder(?!.*(?:piston|stempel|ideal gas))|flywheel|svinghjul|wheel|hjul/, 'ph_rigid'],
    [/angular moment(?:um|a)|impulsmoment|spins? (?:faster|slower)|placed on top of the first dis|falls? onto the first dis|falder ned paa|drops? onto|stationary dis[ck]|faelles vinkelhastighed|common angular/, 'ph_angmom'],
    [/torque|kraftmoment|lever arm|moment arm|momentarm/, 'ph_torque'],
    [/static equilibrium|statisk ligevaegt|leaning ladder|ladder .* leans?|stige(?![a-z0-9_])|beam on two supports|two supports|hinged/, 'ph_equilibrium'],
    [/yo-?yo|spool|spole .* (?:floor|angle|roll)|critical (?:pulling )?angle|reverses? .* rolling/, 'ph_spool'],
    [/orbit|planet|satellite|star(?![a-z0-9_])|stjerne|kepler|omloebstid|orbital period|escape (?:velocity|speed)|undvigelses|black hole|sort hul|gravitational constant/, 'ph_orbit'],
    [/ellip/, 'ph_ellipse'],
    [/launched vertically from earth|maximum distance from earth|rocket .* earth|orbit transfer|hohmann|two radii/, 'ph_grav_energy'],
    [/uncertaint|usikkerhed|error propagation|fejlophobning|significant (?:digits|figures)|betydende cifre|dtu rounding/, 'ph_uncert'],
    [/standard deviation|standardafvigelse|mean value|middelvaerdi|series of (?:measurements|identical)|serie af|samples?|proeve|sdom|measured (?:values|repeatedly)/, 'ph_stats'],
    [/instrument|voltmeter|reference value|systematic|systematisk|random error|tilfaeldig|standard score|std_?score|do the values agree/, 'ph_instrument'],
    [/natural scale|naturlige skala|dimension(?:al)? analys|dimensionsanalys|dimensionless|dimensionsloes|enhedsanalys/, 'ph_dimension'],
    [/power[- ]law|fit(?:ted|ting)?(?![a-z0-9_])|curve_fit|np\.array|regression|residual|data(?:punkter| points)|logaritm|log-log/, 'ph_fit'],
    [/graph|figure below shows|grafen|figuren (?:nedenfor )?viser|plot of|as a function of time|som funktion af tiden|area under/, 'ph_graph'],
    [/velocity (?:as a function of|vs\.?) time|v\s*\(\s*t\s*\)|hastigheden .* funktion af tiden|velocity-time|v-t/, 'ph_vt'],
    [/acceleration (?:as a function of|vs\.?) time|a\s*\(\s*t\s*\)|accelerationen .* funktion af tiden/, 'ph_at'],
    [/catch(?:es)? up|meet(?:s)?(?![a-z0-9_])|moedes|indhente|same (?:time|height)|samme hoejde|at the same moment/, 'ph_meet'],
    [/relative to (?!the (?:horizontal|vertical|ground|surface|x|y|z|axis|center|centre|pivot|origin))|relativt til|river|flod|current of the water|downstream|upstream|medstroems|modstroems|wind blows|still water|crosswind/, 'ph_relative'],
    [/free[- ]body|force diagram|kraftdiagram|in contact with the ground|kontakt med jorden|runs?(?![a-z0-9_])|running|walk|loeber|forces? (?:act|acting|shown)|which (?:of the )?forces|hvilke kraefter|how many forces|hvor mange kraefter/, 'ph_fbd'],
    [/friction|gnidning|friktion|rough|ru (?:overflade|underlag)|mu_?[sk](?![a-z0-9_])|kinetic friction|kinematisk friktion|friktionskoefficient/, 'ph_friction'],
    [/drag|air resistance|luftmodstand|terminal (?:velocity|speed)|stokes|viscosity|viskositet/, 'ph_drag'],
    [/work done|arbejde(?:t)? (?:udfoert|udført)|thermal energy|termisk energi|varmeenergi|energy (?:is )?(?:lost|dissipated|generated)|heat generated|kinetic energy|potential energy|kinetisk energi|potentiel energi|mechanical energy/, 'ph_energy'],
    [/tensile|break(?:s)?(?![a-z0-9_])|knaekker|fiber|carbon|kulfiber|mekanisk spaending|shear stress|stress(?![a-z0-9_])/, 'ph_stress'],
    [/differential equation|differentialligning|ode(?![a-z0-9_])|solve_ivp|euler|numerical|numerisk|simulat/, 'ph_ode'],
    [/oscillat|svingning|harmonic|period of (?:the )?(?:pendulum|oscillation)|svingningstid/, 'ph_oscillation'],
    // Thermo
    [/ideal gas|idealgas|ideal(?:e)? gas|moles?(?![a-z0-9_])|mol(?![a-z0-9_])|pv ?= ?nrt|(?:sealed|rigid|gas) (?:steel )?(?:container|tank|vessel)|gas bottle|gasflaske|lukket beholder/, 'ph_idealgas'],
    [/van der waals|real gas/, 'ph_vdw'],
    [/mean free path|middelfri|vejlaengde|collision time|between (?:molecular )?collisions/, 'ph_mfp'],
    [/kinetic (?:theory|gas)|kinetisk gasteori|(?:^|[^a-z0-9])rms(?![a-z0-9_])|v_?rms|root mean square|molecul|molekyl|average (?:kinetic|translational)|molar mass|degrees? of freedom|maxwell|boltzmann|equipartition/, 'ph_kinetic'],
    [/boil|koge(?![a-z0-9_])|kog(?![a-z0-9_])|melt|smelt|freez(?:e|es|ing)(?![a-z0-9_])|fryse|ice(?![a-z0-9_])|isen(?![a-z0-9_])|isterning|(?:specific heat|calorim|latent|warm(?:s)? up|opvarm|equilibrium temperature|dropped into .* water|pure (?:liquid|solid|gas)|heating curve|phase (?:change|transition)|faseovergang)/, 'ph_heat'],
    [/thermal conduct(?:iv|ion)|varmeledning|ledningsevne|heat (?:flow|transfer|loss|conduct)|radiat(?:e|ion|ive)|straaling|thermal insulat|stefan|emissiv|thickness|tykkelse|saucepan|gryde|kogeplade/, 'ph_conduction'],
    [/thermal expansion|linear expansion|volume expansion|area expansion|udvidelse|udvider/, 'ph_expansion'],
    [/pv[- ]?diagram|p ?v ?-?diagram|cycle|kredsproces|cyclic|a ?-?> ?b ?-?> ?c|(?:thermo|gas|pv).*state (?:point|a|b)|(?:gas|pv|cycle|volume|pressure|temperature|volumen|tryk|temperatur|v_[a-d]|p_[a-d]|t_[a-d]).*(?:punkt(?:et)?|point) [a-d](?![a-z0-9_])|(?:punkt(?:et)?|point) [a-d](?![a-z0-9_]).*(?:volume|pressure|temperature|volumen|tryk|temperatur|v_[a-d]|p_[a-d]|t_[a-d])/, 'ph_cycle'],
    [/otto cycle|diesel cycle|stirling cycle|compression ratio|cutoff ratio|(?:two|2) isochoric .* (?:two|2) adiabatic|(?:two|2) isobaric .* (?:two|2) adiabatic/, 'ph_otto'],
    [/isotherm|isobar|isochor|isokor|adiabat|piston|stempel|compress(?:ed|ion)? (?:slowly|reversibl|quickly|rapidly)|reversib|gamma ?=|volume (?:becomes|decreases|is reduced|halves)|volumen(?:et)? (?:bliver|halveres)/, 'ph_process'],
    [/entrop/, 'ph_entropy'],
    [/heat engine|varmemaskine|refrigerator|freezer|koeleskab|koelemaskine|heat pump|varmepumpe|carnot|efficiency|virkningsgrad|cop(?![a-z0-9_])|ydelsesfaktor|reservoir/, 'ph_engine'],
    // E&M
    [/point charges?|punktladning|charges? (?:are )?(?:placed|fixed)|coulomb|electrostatic|electric force|equilateral|ligesidet|corners? of a square|ladningskonfiguration|(?:proton|electron|elektron|elementary particle|elementarpartikel)(?!.*(?:magnetic|magnetfelt|tesla|b\s*-?\s*field))/, 'ph_charges'],
    [/electric dipole|elektrisk dipol|dipole moment/, 'ph_dipole'],
    [/electric field|elektrisk(?:e)? felt|field lines|feltlinjer|e\s*-?\s*field|uniform(?:t)? (?:electric )?field|homogen(?:t)? (?:elektrisk )?felt/, 'ph_efield'],
    [/potential (?:difference|energy of the (?:charge )?configuration)|elektrisk potential|voltage|spaendingsforskel|equipotential/, 'ph_potential'],
    [/(?:infinite|charged|planar) (?:plane|sheet|plate)|planar charge|parallel plates?|surface charge|ladningstaethed|charge density|insulating floor|isolerende gulv/, 'ph_plane'],
    [/(?<!air\s)resist(?:or|ance|ivity)|modstand|ohm|current (?:in|through) (?:the )?(?:wire|circuit|resistor)|circuit|kredsloeb|stroemkreds|power (?:dissipat|loss)|drift velocity|temperature coefficient/, 'ph_circuit'],
    [/magnetic field|magnetfelt|magnetisk(?:e)? felt|b\s*-?\s*field|tesla|right[- ]hand(?:ed)? (?:rule|regel|koordinat)|hoejrehaandsregel|lorentz|qv ?x ?b|v ?x ?b/, 'ph_bfield'],
    [/wire|ledning|ledere?(?![a-z0-9_])|current-carrying|stroemfoerende|solenoid|spole|coil|biot|ampere|(?<!vertical\s)(?<!closed\s)loop(?!\s+(?:track|coaster))|sloejfe|current ring|conducting ring|rectangle|rektangel/, 'ph_wire'],
    [/hall (?:probe|voltage|effect|strip)|carrier density|ladningsbaerer/, 'ph_hall'],
    [/inhomogeneous magnetic|inhomogent magnetfelt|falling (?=(.*? loop ))\1(?=(.*? magnetic))|b\(y\)/, 'ph_inhom_b'],
    [/moves? into|shoot(?:s)? (?:up|into)|enters|(?<!banked\s)(?<!heating\s)(?<!cooling\s)(?<!energy\s)curves?(?![a-z0-9_])|bane(?![a-z0-9_])|trajectory|radius of (?:the |its )?(?:circular )?(?:motion|path|orbit)|cyclotron|mass spectrom|chlor|klor|velocity selector|deflect|afboejes/, 'ph_trajectory'],
    [/induc|lenz|faraday|flux|(?:induced|motional)\s+emf|generator|(?:electric |elektro)motor|time-?varying|tidsligt varierende|changing magnetic|db\/dt/, 'ph_induction'],
    [/clockwise|counterclockwise|anti[- ]?clockwise|med uret|mod uret|i urets/, 'ph_cw_ccw'],
  ].map(([re, f]) => [new RegExp('(?<![a-z0-9_])(?:' + re.source + ')'), f]);

  // ---- Danish → English word map (keys in Danish spelling; looked up æøå-folded) ----
  const DA = {
    kraft: 'force', kræfter: 'force', kræft: 'force', kraftens: 'force', snorkraft: 'tension', snorkraften: 'tension',
    snorspænding: 'tension', normalkraft: 'normal', normalkraften: 'normal', tyngdekraft: 'gravity', tyngdekraften: 'gravity',
    tyngdeacceleration: 'gravity acceleration', tyngdeaccelerationen: 'gravity acceleration',
    masse: 'mass', massen: 'mass', massemidtpunkt: 'center mass', massemidtpunktet: 'center mass', tyngdepunkt: 'center mass',
    hastighed: 'velocity', hastigheden: 'velocity', hastighedsvektor: 'velocity vector', fart: 'speed', farten: 'speed',
    startfart: 'initial velocity', startvinkel: 'launch angle', nedslagspunkt: 'impact point',
    acceleration: 'acceleration', accelerationen: 'acceleration', tid: 'time', tiden: 'time',
    afstand: 'distance', strækning: 'distance', forskydning: 'displacement', højde: 'height', højden: 'height',
    vinkel: 'angle', vinklen: 'angle', bold: 'ball', bolden: 'ball', kugle: 'ball', kuglen: 'ball',
    klods: 'block', klodsen: 'block', klodser: 'block', klodsers: 'block', blokke: 'block', kasse: 'box', kassen: 'box',
    bil: 'car', bilen: 'car', fly: 'aircraft', snor: 'string', snoren: 'string', reb: 'rope', tov: 'rope',
    fjeder: 'spring', fjederen: 'spring', trisse: 'pulley', trissen: 'pulley', trisser: 'pulley',
    skive: 'disc', skiven: 'disc', cylinder: 'cylinder', cylinderen: 'cylinder', hjul: 'wheel',
    arbejde: 'work', arbejdet: 'work', arbejdssætningen: 'work energy', energi: 'energy', energien: 'energy',
    varmeenergi: 'thermal energy', effekt: 'power', impuls: 'momentum', impulsen: 'momentum', bevægelsesmængde: 'momentum',
    impulsmoment: 'angular momentum', impulsmomentet: 'angular momentum', angulært: 'angular',
    kraftmoment: 'torque', kraftmomentet: 'torque', momentarm: 'lever arm',
    inertimoment: 'inertia', inertimomentet: 'inertia', vinkelhastighed: 'angular velocity', vinkelhastigheden: 'angular velocity',
    vinkelacceleration: 'angular acceleration', vinkelaccelerationen: 'angular acceleration',
    cirkelbevægelse: 'circular motion', planetbevægelse: 'orbit planet', undvigelsesfart: 'escape velocity',
    parallelakseteoremet: 'parallel axis', steiner: 'parallel axis', prikprodukt: 'dot product', skalarprodukt: 'dot product',
    krydsprodukt: 'cross product', ligevægt: 'equilibrium', stift: 'rigid', legeme: 'body', rulning: 'rolling',
    usikkerhed: 'uncertainty', usikkerheden: 'uncertainty', usikkerheder: 'uncertainty',
    måling: 'measurement', målinger: 'measurement', målt: 'measured',
    temperatur: 'temperature', temperaturen: 'temperature', sluttemperaturen: 'final temperature',
    varme: 'heat', varmen: 'heat', varmekapacitet: 'specific heat', varmeledning: 'thermal conduction', ledningsevne: 'thermal conductivity',
    tryk: 'pressure', trykket: 'pressure', rumfang: 'volume', volumen: 'volume', volumenet: 'volume',
    gas: 'gas', gassen: 'gas', idealgas: 'ideal gas', monoatomisk: 'monatomic', diatomær: 'diatomic',
    stempel: 'piston', stemplet: 'piston', entropi: 'entropy', entropien: 'entropy', is: 'ice', vand: 'water', vandet: 'water',
    koge: 'boil', gryde: 'pot', kogeplade: 'hob', tykkelse: 'thickness', fordampning: 'vaporization',
    middelfri: 'mean free', vejlængde: 'path', ligefordelingsloven: 'equipartition',
    ladning: 'charge', ladningen: 'charge', ladninger: 'charge', punktladninger: 'point charge',
    ladningstæthed: 'charge density', ladningskonfiguration: 'charge configuration',
    felt: 'field', feltet: 'field', feltlinjer: 'field lines', elektrisk: 'electric', elektriske: 'electric', elektrostatisk: 'electrostatic',
    magnetisk: 'magnetic', magnetiske: 'magnetic', magnetfelt: 'magnetic field', magnetfeltet: 'magnetic field',
    strøm: 'current', strømmen: 'current', strømstyrken: 'current', strømkreds: 'circuit', strømførende: 'current wire',
    spændingsforskel: 'voltage', potentiale: 'potential', modstand: 'resistance', modstanden: 'resistance',
    ledning: 'wire', ledningen: 'wire', ledningssløjfe: 'loop wire', sløjfe: 'loop', spole: 'solenoid',
    partikel: 'particle', partiklen: 'particle', elementarpartikel: 'particle',
    planet: 'planet', planeten: 'planet', stjerne: 'star', stjernen: 'star', bane: 'orbit', banen: 'orbit', omløbstid: 'period',
    gnidning: 'friction', friktion: 'friction', friktionskraft: 'friction force', friktionskoefficient: 'friction coefficient',
    glidefriktion: 'kinetic friction', kinematisk: 'kinetic', statisk: 'static', luftmodstand: 'drag',
    skråplan: 'incline', vandret: 'horizontal', lodret: 'vertical', glat: 'smooth', ru: 'rough',
    masseløs: 'massless', friktionsfri: 'frictionless', overflade: 'surface', underlag: 'surface', underlaget: 'surface',
    falder: 'falls', falde: 'fall', kastes: 'thrown', skubbes: 'pushed', trækker: 'pulls', trukket: 'pulled',
    roterer: 'rotates', ruller: 'rolls', glider: 'slides', afbøjes: 'deflected',
    stød: 'collision', kollision: 'collision', sammenstød: 'collision', elastisk: 'elastic', uelastisk: 'inelastic',
    hvile: 'rest', konstant: 'constant', gennemsnitlig: 'average', resulterende: 'net', komposant: 'component',
    retning: 'direction', retningen: 'direction', højre: 'right', venstre: 'left', op: 'up', ned: 'down', vinkelret: 'perpendicular',
    diagram: 'diagram', kraftdiagram: 'free body diagram', graf: 'graph', grafen: 'graph', figuren: 'figure',
    prøve: 'sample', serie: 'series', svingningstid: 'period', svingning: 'oscillation', dæmpning: 'damping',
    pendul: 'pendulum', loddet: 'bob', lod: 'weight', centrifuge: 'centrifuge', radius: 'radius', diameter: 'diameter',
    maskine: 'engine', varmemaskine: 'heat engine', varmepumpe: 'heat pump', kølemaskine: 'refrigerator',
    virkningsgrad: 'efficiency', kredsproces: 'cycle', proces: 'process', processen: 'process',
    isobar: 'isobaric', isokor: 'isochoric', isocor: 'isochoric', isoterm: 'isothermal', adiabat: 'adiabatic', isentrop: 'isentropic',
    stang: 'rod', stangen: 'rod', pind: 'rod', pinden: 'rod', leje: 'bearing', lejet: 'bearing', akse: 'axis', aksen: 'axis', stige: 'ladder',
    gynge: 'swing', gyngen: 'swing', skud: 'bullet', projektil: 'projectile', projektilet: 'projectile',
    perle: 'bead', beholder: 'container', jorden: 'ground', bord: 'table', bordet: 'table', gulv: 'floor', loft: 'ceiling',
    last: 'load', lodder: 'weight', mønter: 'coin', flod: 'river', båd: 'boat',
    periode: 'period', perioden: 'period', svingningstiden: 'period', døgn: 'days', sekund: 'second', sekunder: 'second',
    minut: 'minute', minutter: 'minute', fjederkonstant: 'spring constant', fjederkonstanten: 'spring constant',
    sammenpresset: 'compressed', komprimeret: 'compressed', udstrakt: 'stretched', udvidet: 'expanded',
    løber: 'runs', svømmer: 'swims', viskositet: 'viscosity', tøjning: 'strain',
    kvadrat: 'square', rektangel: 'rectangle', inhomogent: 'inhomogeneous', homogent: 'uniform',
    tidsligt: 'time varying', varierende: 'varying', induktion: 'induction', inducerede: 'induced',
    aftager: 'decreases', vokser: 'increases', uændret: 'unchanged', klor: 'chlorine',
    enatomig: 'monatomic', toatomig: 'diatomic', spænding: 'voltage', hældning: 'slope', bevarelse: 'conservation',
    forskel: 'difference', tæthed: 'density', tilstand: 'state', cyklisk: 'cyclic', kinetisk: 'kinetic',
    potentiel: 'potential', kapacitet: 'capacity', inerti: 'inertia', middel: 'mean', fri: 'free', tyngde: 'gravity',
    bevægelse: 'motion', rotation: 'rotation', regn: 'rain', dråbe: 'drop', cirkel: 'circular', moment: 'moment',
    afledning: 'derivative', udtryk: 'expression', plan: 'plane', planen: 'plane', friktionsløs: 'frictionless',
    medstrøms: 'downstream', modstrøms: 'upstream', centripetal: 'centripetal', feltstyrke: 'field strength',
    stiger: 'increases',
  };
  // Compound parts that are not looked up as words on their own ("start" is also English).
  const DA_PART = {
    start: 'initial', slut: 'final', styrke: 'strength', punkt: 'point', smelte: 'melting', stråling: 'radiation',
    isoleret: 'insulated', koefficient: 'coefficient', transport: 'transport', pil: 'arrow', bue: 'arc',
    stykke: 'segment',
  };
  // English words that the Danish stemmer would map onto a DA word (planets → plan, ruler → rul, result → resulterende …).
  const EN_KEEP = new Set(['planets', 'rule', 'rules', 'ruler', 'rulers', 'impulse', 'impulses', 'result', 'results']);
  // Words whose sense depends on the rest of the question (first matching context wins, else DA).
  const DA_SENSE = {
    spaending: [[/\b(?:snor|reb|tov|string|rope|cable|cord)/, 'tension'], [/\bmekanisk/, 'stress']],
  };

  // Snowball Danish stemmer (snowballstem.org/algorithms/danish), on unfolded words: æ, ø, å are vowels.
  const DA_V = /[aeiouyæåø]/;
  const DA_S_END = 'abcdfghjklmnoprtvyzå';
  const DA_STEP1 = ('hed ethed ered e erede ende erende ene erne ere en heden eren er heder erer heds es endes ' +
    'erendes enes ernes eres ens hedens erens ers ets erets et eret').split(' ').sort((a, b) => b.length - a.length);
  function stemDa(w) {
    let i = 0;
    while (i < w.length && !DA_V.test(w[i])) i++;
    while (i < w.length && DA_V.test(w[i])) i++;
    const p = Math.max(3, Math.min(i + 1, w.length));                    // start of R1
    const consPair = x => (/(?:gd|dt|gt|kt)$/.test(x) && x.length - 2 >= p ? x.slice(0, -1) : x);
    let done = false;                                                     // step 1: main suffixes
    for (const suf of DA_STEP1) if (w.endsWith(suf) && w.length - suf.length >= p) { w = w.slice(0, -suf.length); done = true; break; }
    if (!done && w.endsWith('s') && w.length - 1 >= p && DA_S_END.includes(w[w.length - 2])) w = w.slice(0, -1);
    w = consPair(w);                                                      // step 2
    if (w.endsWith('igst')) w = w.slice(0, -2);                           // step 3
    for (const suf of ['elig', 'løst', 'lig', 'els', 'ig']) {
      if (w.endsWith(suf) && w.length - suf.length >= p) { w = suf === 'løst' ? w.slice(0, -1) : consPair(w.slice(0, -suf.length)); break; }
    }
    if (/(?:bb|dd|ff|gg|kk|ll|mm|nn|pp|rr|ss|tt)$/.test(w) && w.length - 1 >= p) w = w.slice(0, -1);   // step 4
    return w;
  }

  // Folded word → folded DA key, for exact words and for Snowball stems of DA words.
  const DA_EXACT = new Map(), DA_STEM = new Map(), DA_PARTS = new Map();
  const DA_EN = new Map([...Object.entries(DA), ...Object.entries(DA_PART)].map(([k, v]) => [foldDa(k), v]));
  for (const k of Object.keys(DA)) DA_EXACT.set(foldDa(k), foldDa(k));
  for (const k of Object.keys(DA)) { const st = foldDa(stemDa(k)); if (!DA_STEM.has(st)) DA_STEM.set(st, foldDa(k)); }
  for (const k of Object.keys(DA_PART)) { DA_PARTS.set(foldDa(k), foldDa(k)); DA_PARTS.set(foldDa(stemDa(k)), foldDa(k)); }
  const stemKey = st => DA_EXACT.get(st) || DA_STEM.get(st);
  const daSense = (key, ctx) => {
    for (const [re, en] of DA_SENSE[key] || []) if (re.test(ctx)) return en;
    return DA_EN.get(key);
  };

  // Full-coverage compound split by dynamic programming: parts of >= 3 letters, joined directly or by a
  // linking s/e, must cover the whole word; every part but the last is an exact DA word or DA stem, the
  // last may be inflected. Fewest parts wins. w0 is unfolded; positions are tracked on the folded word.
  function splitCompound(w0) {
    const w = foldDa(w0), n = w.length;
    const at = [0];                                                        // folded index → unfolded index
    for (const ch of w0) { const len = /[æøå]/.test(ch) ? 2 : 1; at.push(at[at.length - 1] + len); }
    const toUnf = new Map(at.map((f, u) => [f, u]));
    const best = new Array(n + 1).fill(null);
    best[0] = [];
    for (let i = 0; i < n; i++) {
      if (!best[i]) continue;
      for (const link of i > 0 ? ['', 's', 'e'] : ['']) {
        if (link && w[i] !== link) continue;
        const s0 = i + link.length;
        for (let j = s0 + 3; j <= n; j++) {
          const part = w.slice(s0, j);
          let key = stemKey(part) || DA_PARTS.get(part);
          if (!key && j === n && toUnf.has(s0)) {
            const st = foldDa(stemDa(w0.slice(toUnf.get(s0))));
            key = stemKey(st) || DA_PARTS.get(st);
          }
          if (!key) continue;
          if (!best[j] || best[i].length + 1 < best[j].length) best[j] = [...best[i], key];
        }
      }
    }
    return best[n] && best[n].length >= 2 ? best[n] : null;
  }

  // Danish word (lowercase, unfolded) → DA keys: exact word, else its Snowball stem, else the word minus a
  // definite ending (short words like "flyet" sit below the stemmer's R1), else a compound split.
  function daKeys(w0) {
    const w = foldDa(w0);
    if (DA_EXACT.has(w)) return [w];
    if (EN_SYN[w] || STEM_PROTECT.has(w) || EN_KEEP.has(w)) return null;
    const key = stemKey(foldDa(stemDa(w0)));
    if (key) return [key];
    const base = w.replace(/(?:erne|ene|ens|ets|et|en)$/, '');
    if (base !== w && base.length >= 3 && DA_EXACT.has(base)) return [base];
    return w.length >= 6 && w.length <= 40 ? splitCompound(w0) : null;
  }

  // No prototype: it is indexed by raw input words, and "__proto__" or "constructor" must not hit Object's keys.
  const EN_SYN = Object.assign(Object.create(null), {
    lift: 'elevator', cab: 'elevator', speed: 'velocity', speeds: 'velocity', velocities: 'velocity',
    gases: 'gas', energies: 'energy', centre: 'center', centres: 'center',
    disk: 'disc', disks: 'disc', puck: 'block', crate: 'box', sled: 'box', truck: 'car',
    rope: 'string', cable: 'string', cord: 'string', thread: 'string',
    travel: 'distance', travels: 'distance', height: 'height', high: 'height', tall: 'height',
    decelerates: 'decelerate', decelerating: 'decelerate',
    monoatomic: 'monatomic', anticklockwise: 'counterclockwise', anticlockwise: 'counterclockwise',
  });

  const STOP = new Set(('a an the of and or to in on at by for with from as is are was were be been being this that these those it its into onto over under than then there their they them ' +
    'which what who whom whose how when where why will would shall should can could may might must do does did done has have had having not no yes all any each every some such ' +
    'following correct statements statement option options answer answers know dont don t s one two three four five six seven eight nine ten given value values ' +
    'shown figure below above assume assuming find determine calculate compute whats if so also only same about approximately approx just after before now ' +
    'en et den det de der som og eller af til i paa med fra for er var blive bliver har have ikke kan skal vil hvad hvilken hvilke hvor hvordan naar ved om ' +
    'saa sig sin sit sine hans hendes vi du jeg man denne dette disse to tre fire fem seks syv otte ni ti nedenfor ovenfor vist viser svar korrekt korrekte udsagn ' +
    'spoergsmaal question dansk english engelsk version ved ikke single multiple continuation fortsaettelse ' +
    'regne regnes regner beregnes tidligere senere forskellig forskellige kraftig kraftigt kraftige ' +
    // Diagram chrome words that add noise if pasted from Markdown [Diagram: ...] blocks
    'ticks gridlines arrowheads hatched shaded dashed dotted color blue orange red gray grey purple solid').split(/\s+/));

  // Protect English physics words from over-stemming
  const STEM_PROTECT = new Set(['planet', 'bullet', 'magnet', 'rocket', 'matter', 'number', 'target', 'oxygen',
    'heater', 'center', 'water', 'power', 'meter', 'wire', 'energy', 'velocity', 'gravity', 'density', 'entropy',
    'battery', 'pulley', 'spring', 'string', 'bearing', 'ceiling', 'ladder', 'copper', 'silver', 'driver', 'driven',
    'cylinder', 'lever', 'slider', 'freezer', 'boiler', 'burner', 'stokes', 'kepler', 'faraday', 'ampere', 'coulomb',
    'lorentz', 'maxwell', 'boltzmann', 'carnot', 'stirling', 'diesel', 'otto', 'waals', 'series', 'axis', 'radius']);

  // Light English stemmer. -ate/-ates/-ated/-ating/-ation(s)/-ational share one stem (accelerate,
  // acceleration → acceler); -ies/-ied → -y; -es only after s/x/z/ch/sh (masses → mass, forces → force).
  function stem(w) {
    if (w.length <= 3 || isSynthetic(w) || STEM_PROTECT.has(w)) return w;
    const ate = /^(.{3,}?)at(?:e[sd]?|ing|ions?|ional)$/.exec(w);
    if (ate) return ate[1];
    if (/(?:ies|ied)$/.test(w) && w.length >= 6) return w.slice(0, -3) + 'y';
    if (/(?:[sxz]|ch|sh)es$/.test(w) && w.length >= 6) return w.slice(0, -2);
    for (const suf of ['ings', 'ing', 'edly', 'ness', 'ed', 'ly']) {
      if (w.endsWith(suf) && w.length - suf.length >= 4) return w.slice(0, -suf.length);
    }
    if (w.length >= 5 && w.endsWith('s') && !/(?:ss|us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  }

  function isSynthetic(t) {
    return t.startsWith('ph_') || t.startsWith('u_') || t.startsWith('eq_') || t.startsWith('ask_') || t.startsWith('opt_');
  }

  // Words of normalize(text, true) (æøå kept) → tokens. ctx is the folded question, for DA_SENSE.
  function wordTokens(norm, keepSynthetic = false, ctx = foldDa(norm)) {
    const out = [];
    for (const w0 of norm.split(/[^a-z0-9_æøå]+/)) {
      if (!w0 || /^\d/.test(w0) || w0.length < 2) continue;
      const w = foldDa(w0);
      if (isSynthetic(w)) { if (keepSynthetic) out.push(w); continue; }
      if (STOP.has(w)) continue;
      const keys = daKeys(w0);
      if (keys) { for (const k of keys) for (const x of daSense(k, ctx).split(' ')) out.push(stem(EN_SYN[x] || x)); continue; }
      out.push(stem(EN_SYN[w] || w));
    }
    return out;
  }

  // ---- Zone splitting: [SETUP] + [ASK CLAUSE] + [OPTIONS A) B) ...] --------------------------
  // Option markers "A)", "**B)**", "- C)" at a line start or after whitespace, on separate lines or all on
  // one line (an <input type=text> turns pasted newlines into spaces). Options are a run of consecutive
  // letters starting at A, at least three long, which keeps "(a)", "point C)" and "Part A) … Part B)" in prose out. Each body runs to the next
  // marker of the run or the end of its first non-empty line. Pasted parent + continuation (two A) runs): the last run wins.
  const OPT_MARK = /(?:^|(?<=[\s;]))[-*]?[ \t]*(?:\*\*)?([A-M])\)(?:\*\*)?(?=\s)/g;
  // DTU exam UI copy: each option letter alone on its own line, the answer on the next line
  const OPT_LINE = /(?<=^|\n)[ \t]*(?:\*\*)?([A-M])(?:\*\*)?[ \t]*(?=\r?\n)/g;
  function findOptions(raw) {
    const run = optionRun(raw, OPT_MARK);
    return run.length ? run : optionRun(raw, OPT_LINE);
  }
  function optionRun(raw, re) {
    const marks = [];
    re.lastIndex = 0;
    for (let m; (m = re.exec(raw)) !== null;) marks.push({ letter: m[1], idx: m.index, end: m.index + m[0].length });
    let best = [];
    for (let i = 0; i < marks.length; i++) {
      if (marks[i].letter !== 'A') continue;
      const run = [marks[i]];
      for (let j = i + 1; j < marks.length; j++) {
        if (marks[j].letter.charCodeAt(0) === run[run.length - 1].letter.charCodeAt(0) + 1) run.push(marks[j]);
        else if (marks[j].letter === 'A') break;
      }
      if (run.length >= 3) best = run;
    }
    return best.map((o, k) => {
      const stop = k + 1 < best.length ? best[k + 1].idx : raw.length;
      return { letter: o.letter, idx: o.idx, body: raw.slice(o.end, stop).trim().split('\n')[0].trim() };
    });
  }

  function splitZones(rawText) {
    const raw = String(rawText || '');
    const opts = findOptions(raw);
    const splitIdx = opts.length ? opts[0].idx : raw.length;
    const hasOpts = opts.length >= 2;
    const stemRaw = hasOpts ? raw.slice(0, splitIdx).trim() : raw;
    const optBodies = hasOpts ? opts.map(o => o.body) : [];

    // Find the ask clause: last sentence ending in '?' or starting with an interrogative/imperative
    const sents = stemRaw.split(/(?<=[.?!])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    let ask = '';
    for (let i = sents.length - 1; i >= 0; i--) {
      if (sents[i].includes('?')) { ask = sents[i]; break; }
    }
    const askStart = /^(?:what|which|how\s+(?:much|many|far|long|fast|high|efficient)|find|determine|calculate|compute|select|choose|estimate|express|derive|show|write|give|hvad|hvilke|hvilken|hvor\s+(?:langt|lang|hoej|stor|meget|mange)|bestem|beregn|vaelg|udtryk|vis|opskriv|angiv)\b/i;
    if (!ask) {
      for (let i = sents.length - 1; i >= 0; i--) {
        if (askStart.test(sents[i])) { ask = sents[i]; break; }
      }
    }
    // Single-sentence fallback: "... , find/what/hvad/bestem ..."
    if (!ask) {
      const cm = stemRaw.match(/[,;]\s*((?:what|which|how\s+\w+|find|determine|calculate|express|derive|hvad|hvor\s+\w+|bestem|beregn|udtryk)\b.*)$/i);
      if (cm) ask = cm[1].trim();
    }
    const setup = ask ? stemRaw.replace(ask, ' ').trim() : stemRaw;
    return { setup, ask, opts: optBodies, hasOpts };
  }

  // ---- Ask-clause target dimension extraction (ask_*) ----------------------------------------
  const ASK_RULES = [
    [/\b(?:temperature|temperatur(?:en)?|sluttemperatur(?:en)?|warm(?:s)? up|degc|kelvin)\b/, 'ask_temp'],
    [/\b(?:how much heat|hvor meget varme|heat (?:added|released|transferred|supplied|removed)|varme (?:tilfoeres|overfoeres))\b/, 'ask_heat'],
    [/\b(?:kinetic energy|potential energy|thermal energy|mechanical energy|work done|arbejde(?:t)?|energi(?:en)?|varmeenergi(?:en)?)\b/, 'ask_energy'],
    [/\b(?:power|effekt(?:en)?|heat .* per second|rate of heat|per sekund)\b/, 'ask_power'],
    [/\b(?:force|tension|normal force|snorkraft(?:en)?|normalkraft(?:en)?|friktionskraft(?:en)?|kraft(?:en)?|minimum force|net force)\b/, 'ask_force'],
    [/\b(?:acceleration(?:en)?|accelerations?)\b/, 'ask_accel'],
    [/\b(?:speed|velocity|fart(?:en)?|hastighed(?:en)?|rms speed|v_?rms|angular velocity|vinkelhastighed(?:en)?)\b/, 'ask_vel'],
    [/\b(?:distance|how far|height|radius|diameter|length|position(?:en)?|hvor langt|hoejde(?:n)?|afstand(?:en)?|sidelaengde(?:n)?)\b/, 'ask_pos'],
    [/\b(?:time|how long|period(?:en)?|svingningstid(?:en)?|omloebstid(?:en)?|hvor lang tid|at what time)\b/, 'ask_time'],
    [/\b(?:pressure|tryk(?:ket)?)\b/, 'ask_press'],
    [/\b(?:entropy|entropi(?:en)?)\b/, 'ask_entropy'],
    [/\b(?:efficiency|virkningsgrad(?:en)?|cop\b|ydelsesfaktor(?:en)?)\b/, 'ask_eff'],
    [/\b(?:current|stroem(?:men)?|stroemstyrke(?:n)?)\b/, 'ask_current'],
    [/\b(?:b\s*-?\s*field|magnetic field|magnetfelt(?:et)?)\b/, 'ask_bfield'],
    [/\b(?:e\s*-?\s*field|electric field|elektrisk(?:e)? felt|voltage|emf|potential difference|spaendingsforskel(?:len)?)\b/, 'ask_efield'],
    [/\b(?:resistance|resistivity|modstand(?:en)?)\b/, 'ask_resist'],
    [/\b(?:uncertainty|usikkerhed(?:en)?|standard score|std_?score|error)\b/, 'ask_uncert'],
    [/\b(?:ratio|forhold(?:et)?|percent|%)\b/, 'ask_ratio'],
    [/\b(?:directions?|retning(?:en|er)?|which way|hvilken vej|clockwise|counterclockwise|into|out of|deflect)\b/, 'ask_dir'],
    [/\b(?:moment of inertia|inertimoment(?:et)?)\b/, 'ask_moi'],
    [/\b(?:torque|kraftmoment(?:et)?)\b/, 'ask_torque'],
    [/\b(?:angle|vinkel|vinklen)\b/, 'ask_angle'],
    [/\b(?:which (?:of the following )?statements?|select the correct|choose the correct|hvilke (?:af foelgende )?udsagn|what can we state)\b/, 'ask_which_stmt'],
    [/\b(?:which (?:graph|curve|figure|plot)|hvilken graf)\b/, 'ask_which_graph'],
    [/\b(?:which (?:of the )?forces|how many forces|hvilke kraefter|hvor mange kraefter)\b/, 'ask_which_force'],
  ];

  // ---- Option-type & option-unit classifier (opt_*) ------------------------------------------
  const OPT_UNIT_TO_DIM = {
    u_bfield: 'bfield', u_temp: 'temp', u_energy: 'energy', u_power: 'power', u_force: 'force',
    u_accel: 'accel', u_velocity: 'vel', u_length: 'pos', u_time: 'time', u_pressure: 'press',
    u_entropy: 'entropy', u_current: 'current', u_voltage: 'efield', u_efield: 'efield',
    u_resist: 'resist', u_volume: 'vol', u_mass: 'mass', u_mol: 'mol', u_charge: 'charge',
    u_moi: 'moi', u_torque: 'torque', u_angvel: 'vel', u_freq: 'time', u_rpm: 'vel', u_stress: 'stress',
    u_springk: 'springk', u_thermcond: 'thermcond', u_specheat: 'specheat', u_sigma: 'sigma',
    u_density: 'density', u_area: 'area',
  };

  function analyzeOptions(optBodies) {
    const feats = new Set();
    let domUnitDim = null;
    if (!optBodies.length) return { feats, domUnitDim, hasNumericOpts: false };

    const valid = optBodies.filter(b => !/^(?:do(?:n'?t| not) know|ved ikke)\b/i.test(b.trim()));
    if (!valid.length) return { feats, domUnitDim, hasNumericOpts: false };

    const n = valid.length;
    let uncertCnt = 0, dirCnt = 0, letterCnt = 0, cmpCnt = 0, countCnt = 0, symCnt = 0, qualCnt = 0, numUnitCnt = 0;
    const dimCounts = new Map();

    const dirRe = /\b(?:clockwise|counterclockwise|anti[- ]?clockwise|med uret|mod uret|into (?:the )?(?:plane|page|screen)|out of (?:the )?(?:plane|page|screen)|ind i planen|ud af planen|to the (?:left|right)|upward|downward|positive [xyz]|negative [xyz]|deflected)\b/;
    const letterRe = /^(?:(?:graph|figure|fig\.?|curve|vector|arrow)\s+)?(?:[a-h]|[a-f]{2})\.?$/i;
    const countRe = /\b(?:exactly (?:one|two|three|four|five|six)|noetjagtig (?:en|et|to|tre|fire|fem))\b/i;
    const symRe = /(?:\\frac|\bmg\b|\bqe\b|\bbl\b|\b[imv]\s*_[12]\b|\bv_0\b|\bi_1\b)/i;
    const qualRe = /\b(?:increases|decreases|constant|zero|possible|impossible|heat engine|refrigerator|static|kinetic|varmemaskine|koelemaskine|vokser|aftager|uaendret|konstant)\b/;

    for (const raw of valid) {
      const nl = normalizeLight(raw);
      if (/±/.test(nl) && !/(?:c\s*\/\s*m|charge|ladning)/.test(nl)) uncertCnt++;
      if (dirRe.test(nl)) dirCnt++;
      if (letterRe.test(raw.trim())) letterCnt++;
      if (/[<>]=?/.test(nl)) cmpCnt++;
      if (countRe.test(nl)) countCnt++;
      if (symRe.test(raw) && !/\d+\.\d+\s*[a-z]/i.test(nl)) symCnt++;
      const wc = nl.split(/\s+/).filter(Boolean).length;
      if (wc >= 4 && qualRe.test(nl)) qualCnt++;

      let hitUnit = false;
      for (const f of unitCounts(nl).keys()) {
        const dim = OPT_UNIT_TO_DIM[f];
        if (dim) { dimCounts.set(dim, (dimCounts.get(dim) || 0) + 1); hitUnit = true; }
      }
      if (hitUnit) numUnitCnt++;
    }

    if (uncertCnt >= Math.max(2, Math.ceil(n * 0.4))) feats.add('opt_uncert');
    if (dirCnt >= Math.max(2, Math.ceil(n * 0.35))) feats.add('opt_dir');
    if (letterCnt >= Math.max(2, Math.ceil(n * 0.6))) feats.add('opt_pick_letter');
    if (cmpCnt >= Math.max(2, Math.ceil(n * 0.3))) feats.add('opt_compare');
    if (countCnt >= 2) feats.add('opt_count');
    if (symCnt >= Math.max(2, Math.ceil(n * 0.4))) feats.add('opt_symbolic');
    if (qualCnt >= Math.max(2, Math.ceil(n * 0.35))) feats.add('opt_qual_stmt');

    let bestDim = null, bestCnt = 0;
    for (const [dim, c] of dimCounts) {
      if (c > bestCnt) { bestCnt = c; bestDim = dim; }
    }
    if (bestDim && bestCnt >= Math.max(2, Math.ceil(n * 0.4))) {
      domUnitDim = bestDim;
      feats.add('opt_u_' + bestDim);
    }
    return { feats, domUnitDim, hasNumericOpts: numUnitCnt >= Math.ceil(n * 0.4) || feats.has('opt_uncert') };
  }

  // ---- Feature extraction for documents (single field) & queries (zone-aware) ----------------
  function docTokens(text, opts = {}) {
    const nl = normalizeLight(text);
    const norm = normalize(text);
    const words = wordTokens(normalize(text, true), opts.keepSynthetic, norm);
    const toks = words.slice();
    // Bigrams ONLY on natural (non-synthetic) words so profile tokens don't form junk bigrams
    if (opts.bigrams !== false) {
      const nat = words.filter(w => !isSynthetic(w));
      for (let i = 0; i + 1 < nat.length; i++) toks.push(nat[i] + '_' + nat[i + 1]);
    }
    if (opts.extractFeatures !== false) {
      for (const f of unitCounts(nl).keys()) toks.push(f);
      for (const [re, f] of PHRASES) if (re.test(norm)) toks.push(f);
      for (const [re, f] of EQ_FEATS) if (re.test(nl)) toks.push(f);
    }
    return toks;
  }

  // Only the first MAX_CHARS characters of a query are analysed (an exam question is far shorter).
  const MAX_CHARS = 4000;

  // Rich query analysis: zone weights, ask_*, opt_*, eq_*, quantitative vs qualitative modeScore
  function analyzeQuery(question) {
    question = String(question || '').slice(0, MAX_CHARS);
    const { setup, ask, opts, hasOpts } = splitZones(question);
    const fullBody = [setup, ask].filter(Boolean).join(' ');
    const nlFull = normalizeLight(question);
    const nlBody = normalizeLight(fullBody);
    const normBody = normalize(fullBody);
    const normAsk = normalize(ask);

    const qtf = new Map();
    const bump = (t, w) => qtf.set(t, (qtf.get(t) || 0) + w);

    // Setup words (weight 1.0) + bigrams
    const ctx = normalize(question);
    const setupWords = wordTokens(normalize(setup, true), false, ctx);
    for (const w of setupWords) bump(w, 1.0);
    for (let i = 0; i + 1 < setupWords.length; i++) bump(setupWords[i] + '_' + setupWords[i + 1], 1.0);

    // Ask-clause words (weight 2.0 — what is being asked is the strongest disambiguator!)
    const askWords = wordTokens(normalize(ask, true), false, ctx);
    for (const w of askWords) bump(w, 2.0);
    for (let i = 0; i + 1 < askWords.length; i++) bump(askWords[i] + '_' + askWords[i + 1], 1.5);

    // Option words (weight 0.5 — useful for terminology in qualitative statements, low enough not to drown setup)
    if (hasOpts) {
      const optWords = wordTokens(normalize(opts.join(' '), true), false, ctx);
      const optSeen = new Set();
      for (const w of optWords) {
        if (!optSeen.has(w)) { optSeen.add(w); bump(w, 0.5); }
      }
    }

    // Unit features on body (count distinct numeric-with-unit givens for modeScore)
    const bodyUnits = new Set();
    let numericGivenCount = 0;
    for (const [f, n] of unitCounts(nlBody)) {
      bodyUnits.add(f);
      bump(f, 1.0);
      numericGivenCount += n;
    }

    // Concept phrases on negation-stripped body + options
    const phrases = new Set();
    const cleanBody = stripNegatedPhysics(normBody);
    const cleanOpts = hasOpts ? stripNegatedPhysics(normalize(opts.join(' '))) : '';
    for (const [re, f] of PHRASES) {
      if (re.test(cleanBody)) { phrases.add(f); bump(f, 1.2); }
      else if (hasOpts && re.test(cleanOpts)) { phrases.add(f); bump(f, 0.7); }
    }
    // Special guard: ± uncertainty phrase on body (only when not charge density ±σ)
    if (/(?:±|\+-)/.test(nlBody) && !/(?:sigma|charge density|ladningstaethed|c\s*\/\s*m\s*\^?\s*2|planar charge)/.test(nlBody)) {
      phrases.add('ph_uncert'); bump('ph_uncert', 1.2);
    }

    // Case-sensitive noun-anchored symbolic quantity clues (for zero-unit symbolic questions)
    const symDims = new Set();
    for (const [re, dim] of SYM_RULES) {
      if (re.test(question)) symDims.add(dim);
    }

    // Equation signatures on full question
    const eqs = new Set();
    for (const [re, f] of EQ_FEATS) {
      if (re.test(nlFull)) { eqs.add(f); bump(f, 1.4); }
    }

    // Ask-clause target dimensions (checked against both raw normAsk and DA-translated ask words)
    const askDims = new Set();
    const askFeats = new Set();
    const askExpanded = normAsk + ' ' + askWords.join(' ');
    for (const [re, f] of ASK_RULES) {
      if (re.test(askExpanded)) {
        askFeats.add(f);
        bump(f, 1.5);
        if (!f.startsWith('ask_which')) askDims.add(f.slice(4));
      }
    }

    // Option analysis
    const { feats: optFeats, domUnitDim, hasNumericOpts } = analyzeOptions(opts);
    for (const f of optFeats) bump(f, 1.4);

    // Query unordered proximity pairs (distance <= 2 in stopword-filtered body) for SDM
    const bodyAllWords = setupWords.concat(askWords);
    const sdmPairs = [];
    const seenPairs = new Set();
    for (let i = 0; i < bodyAllWords.length; i++) {
      for (let j = i + 2; j <= Math.min(bodyAllWords.length - 1, i + 3); j++) {
        const a = bodyAllWords[i], b = bodyAllWords[j];
        if (a === b) continue;
        const pk = a < b ? a + '|' + b : b + '|' + a;
        if (!seenPairs.has(pk)) { seenPairs.add(pk); sdmPairs.push([a, b]); }
      }
    }

    // Deterministic quantitative vs qualitative modeScore in [-3, +3]
    // Positive = qualitative / diagram / visual; Negative = numeric calculation
    const isSymbolicDeriv = symDims.size >= 2 || /\b(?:in terms of|express|derive|show that|udtryk|vis at)\b|\\frac|\\sqrt/i.test(question);
    const calcAskRe = /\b(?:how much|how many|how far|how long|calculate|compute|determine|find|express|derive|bestem|beregn|udtryk|what is the (?:magnitude|value|speed|velocity|acceleration|temperature|pressure|distance|time|height|radius|energy|work|power|current|efficiency|change in entropy)|hvor meget|hvor langt|hvad er (?:stoerrelsen|farten|hastigheden|temperaturen|afstanden|tiden|effekten|stroemstyrken))\b/;

    let modeScore = 0;
    if (optFeats.has('opt_pick_letter')) modeScore += 1.5;
    if (askFeats.has('ask_which_stmt') && !domUnitDim) modeScore += 1.2;
    if (optFeats.has('opt_dir') || askDims.has('dir')) modeScore += 1.1;
    if (optFeats.has('opt_compare') && !domUnitDim) modeScore += 1.0;
    if (optFeats.has('opt_count') || askFeats.has('ask_which_force')) modeScore += 1.1;
    if (askFeats.has('ask_which_graph')) modeScore += 0.9;
    if (numericGivenCount <= 1 && !optFeats.has('opt_uncert') && !domUnitDim && !isSymbolicDeriv && !calcAskRe.test(normAsk)) {
      modeScore += 0.6;
    }

    if (domUnitDim || optFeats.has('opt_uncert')) modeScore -= 1.5;
    if (numericGivenCount >= 2) modeScore -= 0.8;
    if (isSymbolicDeriv && !optFeats.has('opt_pick_letter') && !askFeats.has('ask_which_stmt')) modeScore -= 0.5;
    if (calcAskRe.test(normAsk) && !optFeats.has('opt_dir')) modeScore -= 0.6;
    if (optFeats.has('opt_symbolic')) modeScore -= 0.4;
    modeScore = Math.max(-3, Math.min(3, modeScore));

    // All physical quantity dimensions present in query (for Tversky Set-Cover)
    const qDims = new Set([...symDims, ...askDims]);
    for (const u of bodyUnits) { const d = OPT_UNIT_TO_DIM[u]; if (d) qDims.add(d); }
    if (domUnitDim) qDims.add(domUnitDim);

    return {
      qtf, phrases, eqs, askDims, askFeats, optFeats, domUnitDim,
      bodyUnits, symDims, qDims, sdmPairs, numericGivenCount, hasNumericOpts, modeScore, normBody, normAsk, nlFull,
      isShortVisual: (setupWords.length + askWords.length) < 18 && modeScore > 0.5,
    };
  }

  // ---- Learned re-ranker (QR_MODEL, generated by tests/router/ml/train.js) ---------------------
  // Features: the analysed query's weighted terms, log-damped and L2-normalised, plus mode/number buckets.
  function mlFeaturesFromQ(q) {
    const f = new Map();
    for (const [t, w] of q.qtf) f.set(t, Math.log1p(w));
    f.set('mode:' + Math.round(q.modeScore), 1);
    f.set(q.numericGivenCount >= 2 ? 'num:2+' : 'num:' + q.numericGivenCount, 1);
    let n = 0;
    for (const v of f.values()) n += v * v;
    n = Math.sqrt(n) || 1;
    for (const [k, v] of f) f.set(k, v / n);
    return f;
  }
  const mlFeatures = text => mlFeaturesFromQ(analyzeQuery(text));

  function loadModel() {
    if (typeof QR_MODEL !== 'undefined') return QR_MODEL;
    if (typeof require === 'function') { try { return require('./03-question-router-model.js'); } catch (e) { /* no model */ } }
    return null;
  }

  // Softmax class probabilities from the sparse model: weights[feature] = [classIdx, round(w*scale), ...]
  function modelProbs(model, x) {
    const C = model.classes.length, z = model.bias.slice(), sc = model.scale || 1;
    for (const [k, v] of x) {
      const row = model.weights[k];
      if (!row) continue;
      for (let i = 0; i < row.length; i += 2) z[row[i]] += row[i + 1] * v / sc;
    }
    let mx = -Infinity;
    for (let c = 0; c < C; c++) if (z[c] > mx) mx = z[c];
    let sum = 0;
    for (let c = 0; c < C; c++) { z[c] = Math.exp(z[c] - mx); sum += z[c]; }
    const p = new Map();
    for (let c = 0; c < C; c++) p.set(model.classes[c], z[c] / sum);
    return p;
  }

  // ---- Term-class weights ---------------------------------------------------------------------
  const PHRASE_W = 2.0, UNIT_W = 0.6, BIGRAM_W = 0.8, EQ_W = 1.6, ASK_W = 1.2, OPT_W = 1.2;
  function termWeight(t) {
    if (t.startsWith('ph_')) return PHRASE_W;
    if (t.startsWith('eq_')) return EQ_W;
    if (t.startsWith('ask_')) return ASK_W;
    if (t.startsWith('opt_')) return OPT_W;
    if (t.startsWith('u_')) return UNIT_W;
    if (t.includes('_')) return BIGRAM_W;
    return 1.0;
  }

  // ---- 4-Field BM25F + k3 Query-TF + Output/Mode/Physics Disambiguation ----------------------
  // Filter preset/exam-number boilerplate out of UI button/option text so IDF stays clean
  const UI_NOISE = /\b(?:preset|load|reset|clear|solve|calculate|compute|dec\s*202\d|june\s*202\d|summer\s*202\d|training\s*202\d|202\d{2,4}|q\d{1,2})\b/gi;

  const FIELD_CFG = [
    ['title',   3.0, 0.40],
    ['profile', 2.6, 0.25],
    ['meta',    1.1, 0.60],
    ['ui',      0.25, 0.85],
  ];

  // ---- Auto Domain-Coherence (derived from mod/pane + curated profile, zero manual tagging) ----
  const MOD_DOMAIN = {
    'mod-kinematics': 'MECH', 'mod-forces': 'MECH', 'mod-ode': 'MECH', 'mod-energy': 'MECH', 'mod-rotation': 'MECH',
    'dg-ang': 'MECH', 'dg-torque': 'MECH', 'dg-fbd': 'MECH', 'dg-kin': 'MECH', 'dg-pulley': 'MECH',
    'mod-thermo1': 'THERMO', 'mod-thermo2': 'THERMO',
    'mod-grav': 'GRAV', 'dg-orbit': 'GRAV',
    'mod-elec': 'ELEC', 'dg-elec': 'ELEC', 'dg-efield': 'ELEC',
    'mod-mag': 'MAG', 'dg-wires': 'MAG', 'dg-btraj': 'MAG', 'dg-induct': 'MAG',
    'mod-overview': 'META', 'mod-uncertainty': 'META',
  };
  const DOMAIN_SIGNALS = {
    MAG: ['u_bfield', 'ph_bfield', 'ph_induction', 'ph_hall', 'ph_inhom_b', 'eq_lorentz', 'eq_dbdt', 'eq_hall', 'eq_b_regions'],
    ELEC: ['u_charge', 'u_voltage', 'u_efield', 'u_resist', 'u_sigma', 'ph_charges', 'ph_dipole', 'ph_efield', 'ph_plane', 'ph_circuit', 'eq_res_ratio', 'eq_efield_cmp'],
    THERMO: ['u_temp', 'u_pressure', 'u_mol', 'u_entropy', 'u_thermcond', 'u_specheat', 'ph_idealgas', 'ph_kinetic', 'ph_heat', 'ph_conduction', 'ph_expansion', 'ph_cycle', 'ph_otto', 'ph_process', 'ph_entropy', 'ph_engine', 'ph_vdw', 'ph_mfp', 'eq_pvnrt', 'eq_two_state', 'eq_thermo_proc', 'eq_cycle_wq', 'eq_engine_vars', 'eq_entropy', 'eq_vdw'],
    GRAV: ['ph_orbit', 'ph_ellipse', 'ph_grav_energy'],
    MECH: ['u_accel', 'u_springk', 'u_moi', 'u_torque', 'u_rpm', 'u_angvel', 'ph_projectile', 'ph_incline', 'ph_pulley', 'ph_collision', 'ph_stick', 'ph_ballistic', 'ph_recoil', 'ph_rolling', 'ph_angmom', 'ph_equilibrium', 'ph_spool', 'ph_conical', 'ph_relative', 'ph_stacked', 'ph_impulse'],
  };
  const SIGNAL_TO_DOM = new Map();
  for (const [dom, sigs] of Object.entries(DOMAIN_SIGNALS)) sigs.forEach(s => SIGNAL_TO_DOM.set(s, dom));

  function queryDomainEvidence(q) {
    const ev = { MAG: 0, ELEC: 0, THERMO: 0, GRAV: 0, MECH: 0 };
    const seen = new Set([...q.bodyUnits, ...q.phrases, ...q.eqs]);
    for (const tok of seen) {
      const d = SIGNAL_TO_DOM.get(tok);
      if (d) ev[d] += 1;
    }
    if (q.symDims.has('bfield')) ev.MAG += 1;
    if (q.symDims.has('efield') || q.symDims.has('charge') || q.symDims.has('resist')) ev.ELEC += 1;
    if (q.symDims.has('temp') || q.symDims.has('press') || q.symDims.has('vol')) ev.THERMO += 1;
    return ev;
  }

  // Parse live DOM field unit hints into required vs optional physical dimensions (for Tversky Set-Cover)
  const OPT_FIELD_RE = /(?:\bopt\b|optional|blank|^\s*or\b|\bor\s+(?:direct|use|rotation))/i;
  function extractCardFieldDims(fields) {
    const req = new Set(), opt = new Set();
    for (const fl of (fields || [])) {
      const isOpt = OPT_FIELD_RE.test(fl.label || '') || OPT_FIELD_RE.test(fl.ph || '');
      const uText = (fl.units || []).join(' ');
      if (!uText) continue;
      const nl = normalizeLight('1 ' + uText.replace(/[,;/|]+/g, ' 1 '));
      for (const f of unitCounts(nl).keys()) {
        const dim = OPT_UNIT_TO_DIM[f];
        if (!dim) continue;
        if (isOpt) opt.add(dim); else req.add(dim);
      }
    }
    for (const d of req) opt.delete(d);
    return { req, opt };
  }

  // Bounded physics-law disambiguation (universal physics principles, zero exam-specific strings)
  function disambigMultiplier(key, meta, cardDoms, cardDims, dimIdf, q, domEv, maxDomEv) {
    let m = 1.0;

    // 0. Auto Domain-Coherence soft conflict penalty (never hard-kills, never penalizes META)
    if (!cardDoms.has('META') && maxDomEv >= 2) {
      let ownEv = 0;
      for (const d of cardDoms) ownEv = Math.max(ownEv, domEv[d] || 0);
      if (ownEv === 0) m *= 0.72;
    }

    // 1. Output-dimension match (ask_* and opt_u_*) — skip unit-mismatch penalty when answer is ± uncertainty
    const outDims = meta.outDims || [];
    const isUncertQ = q.optFeats.has('opt_uncert') || q.askDims.has('uncert');
    if (outDims.length && !isUncertQ) {
      const askHit = [...q.askDims].some(d => outDims.includes(d));
      const optHit = q.domUnitDim && outDims.includes(q.domUnitDim);
      if (askHit && optHit) m *= 1.30;
      else if (askHit || optHit) m *= 1.18;
      else if (q.domUnitDim && meta.kind === 'calc' && !outDims.includes('any')) m *= 0.88;
    }

    // 2. Live-DOM IDF-weighted Asymmetric Tversky Input-Output Dimension Set-Cover
    if (!isUncertQ && meta.kind !== 'diag' && !outDims.includes('any') && q.qDims.size >= 2 && cardDims.all.size > 0) {
      let wInter = 0, wQOnly = 0, wReqOnly = 0;
      for (const d of q.qDims) {
        const w = dimIdf.get(d) || 0.8;
        if (cardDims.all.has(d)) wInter += w; else wQOnly += w;
      }
      for (const d of cardDims.req) {
        const w = dimIdf.get(d) || 0.8;
        if (w >= 1.5 && !q.qDims.has(d)) wReqOnly += w; // only penalize missing niche required dims
      }
      const denom = wInter + 0.70 * wQOnly + 0.25 * wReqOnly;
      if (denom > 0) {
        const tv = wInter / denom; // [0, 1]
        m *= (1 + 0.30 * (tv - 0.5)); // bounded [0.85, 1.15]
      }
    }

    // 3. Uncertainty ± options or explicit uncertainty ask → strongly favor uncertainty calculators
    if (isUncertQ) {
      if (key === 'errOut') m *= 1.55;
      else if (key === 'statOut' || key === 'cmpOut' || key === 'multiInstOut') m *= 1.25;
      else m *= 0.85;
    }

    // 4. Direction / orientation ask or options → favor direction-capable solvers
    if (q.optFeats.has('opt_dir') || q.askDims.has('dir')) {
      if (meta.dir) m *= 1.24;
    }

    // 5. Quantitative vs qualitative/diagram smooth tilt
    const mode = Math.tanh(q.modeScore / 1.8); // (-1, +1)
    const diagGain = q.isShortVisual ? 0.34 : 0.28;
    if (meta.kind === 'diag') m *= (1 + diagGain * mode);
    else if (meta.kind === 'calc') m *= (1 - 0.18 * mode);

    // 6. Domain-level contrastive physics disambiguation (small bounded tilts)
    // 6a. Energy vs Force on rough/inclined surfaces
    if (q.phrases.has('ph_friction') || q.phrases.has('ph_incline')) {
      const energyAsk = q.askDims.has('energy') || q.domUnitDim === 'energy' || q.phrases.has('ph_energy');
      const forceAsk = q.askDims.has('force') || q.askDims.has('accel') || q.domUnitDim === 'force' || q.domUnitDim === 'accel';
      if (energyAsk && !forceAsk) {
        if (key === 'enOut') m *= 1.22;
        if (key === 'incOut') m *= 0.86;
      } else if (forceAsk && !energyAsk) {
        if (key === 'incOut' || key === 'stkOut' || key === 'dgFbdOut') m *= 1.18;
        if (key === 'enOut') m *= 0.84;
      }
    }

    // Stacked blocks have their own solver; the free-body sketch only draws a single block
    if (q.phrases.has('ph_stacked') && key === 'stkOut') m *= 1.3;
    // "an acceleration ... for 1 s, then ... acceleration": piecewise a(t), not one SUVAT interval
    if (/acceleration[\s\S]{0,80}\b(?:then|derefter|thereafter|afterwards)\b[\s\S]{0,60}acceleration/.test(q.normBody)) {
      if (key === 'graphOut') m *= 4;
      if (key === 'suvOut') m *= 0.7;
    }
    // The meeting card compares two moving objects
    if (key === 'meetOut' && !/\b(?:two|both|another|second|other|catch\w*|caught|meets?|meeting|overtak\w*|pass(?:es)?|same\s+(?:place|position|time|height)|collid\w*|to|begge|anden|andet|indhent\w*|moedes?|overhal\w*|samme|passerer|foerste|first|a\s+and\s+b)\b/.test(q.normBody)) m *= 0.35;
    // Bullet through blocks needs something that is shot
    // Kinetic energy of a car or a ball: not the accelerator or the gas card
    if ((key === 'ew3Out' || key === 'ktOut') && /\b(?:kinetic\s+energy|kinetiske?\s+energi)\b/.test(q.normBody) && /\b(?:car|truck|lorry|ball|train|bike|cyclist|runner|block|cart|bil\w*|lastbil\w*|bold\w*|tog\w*|cykl\w*|loeber\w*|klods\w*|vogn\w*)\b/.test(q.normBody)) m *= 0.4;
    if (key === 'blkOut' && !/\b(?:bullet|projectile|pellet|shot|fired|penetrat\w*|kugle\w*|projektil\w*|skud\w*|skydes)\b/.test(q.normBody)) m *= 0.4;
    // Accelerate-then-brake starts from rest, speeds up and then brakes: all three must be in the text
    if (key === 'abOut' && !(/\b(?:brak\w*|decelerat\w*|slow\w*|stops?|stopped|stations?|to\s+(?:a\s+)?(?:rest|halt|standstill)|brems\w*|opbrems\w*|standse\w*|stopper|stationer\w*)\b/.test(q.normBody) &&
        /\b(?:accelerat\w*|speeds?\s+up|accelerer\w*)\b/.test(q.normBody) && /\b(?:rest|starts?|stations?|hvile|starter|stationer\w*)\b/.test(q.normBody))) m *= 0.4;
    // Something hits or sticks to the body: conservation comes first, the swing and support cards have no collision
    if ((key === 'swgOut' || key === 'rodOut' || key === 'tcbOut') && (q.phrases.has('ph_collision') || /\b(?:struck|strikes|hits?|collid\w*|sticks?\s+to|embeds?|rammer|rammes|stoed|kolliderer|saetter\s+sig\s+fast)\b/.test(q.normBody))) m *= 0.5;
    // Off-centre pivot card finds the angular acceleration; a rod held still by a push is the hinge mode of tcbOut
    if (key === 'rodOut' && !/\b(?:angular\s+accelerations?|accelerations?|vinkelaccelerationen?|accelerationen?)\b/.test(q.normBody)) m *= 0.6;
    // Differentiation needs an expression, not a figure
    if (key === 'dfOut' && q.phrases.has('ph_graph') && !/=\s*[^=]{0,40}\bt\b/.test(q.normBody)) m *= 0.4;
    // "10 m/s, 11 m/s or 12 m/s": several throws compared, not one trajectory
    if ((key === 'projFamOut' || key === 'projOut') && q.phrases.has('ph_projectile') && /\d\s*(?:m\/s|deg)\s*,\s*[\d.]+\s*(?:m\/s|deg)\s*,?\s*(?:or|and|eller|og)\s*[\d.]+\s*(?:m\/s|deg)/.test(q.normBody)) m *= key === 'projFamOut' ? 2.4 : 0.8;
    // One named process with p, V, T given: the process card takes the states, the first-law card only Q, W and ΔU
    if (q.qDims.has('press') && q.qDims.has('vol') && !q.phrases.has('ph_cycle') && (q.askDims.has('heat') || q.askDims.has('energy') || q.askDims.has('work')) &&
        /\b(?:constant\s+(?:pressure|volume|temperature)|konstant\s+(?:tryk|volumen|temperatur)|isobar\w*|isochor\w*|isokor\w*|isother\w*|isoterm\w*|adiabat\w*)\b/.test(q.normBody)) {
      if (key === 'tpOut') m *= 1.7;
      if (key === 'flOut') m *= 0.6;
      if (key === 'igOut') m *= 0.4;   // no heat or work on that card
    }

    // 6b. Ideal-gas sub-calculator triangle (igOut vs cgOut vs ktOut/tgOut)
    if (q.phrases.has('ph_idealgas') || q.phrases.has('ph_kinetic')) {
      const twoState = q.eqs.has('eq_two_state') || /\b(?:initial|final|before|after|later|heated|cooled|expanded|compressed|state\s*2)\b/.test(q.normBody);
      const micro = q.phrases.has('ph_kinetic') || q.eqs.has('eq_kt');
      if (micro && !q.phrases.has('ph_process')) {
        if (key === 'ktOut' || key === 'tgOut') m *= 1.22;
        if (key === 'igOut' || key === 'cgOut') m *= 0.82;
      } else if (twoState && !q.phrases.has('ph_process')) {
        if (key === 'cgOut') m *= 1.20;
        if (key === 'igOut') m *= 0.84;
      }
    }

    // 6c. Thermo-2 quad (cycOut vs tpOut vs pvbOut vs entOut vs engOut/ocOut)
    if ((q.askDims.has('entropy') || q.domUnitDim === 'entropy') && !q.phrases.has('ph_cycle')) {
      if (key === 'entOut') m *= 1.35;
      if (key === 'tpOut' || key === 'igOut') m *= 0.80;
    } else if (q.phrases.has('ph_cycle') || q.eqs.has('eq_cycle_wq')) {
      if (key === 'cycOut') m *= (q.optFeats.has('opt_compare') ? 1.30 : 1.22);
      if (key === 'pvbOut') m *= 1.16;
      if (key === 'tpOut' || key === 'igOut') m *= 0.80;
    } else if (q.phrases.has('ph_process') && !q.phrases.has('ph_engine') && !q.phrases.has('ph_entropy')) {
      if (key === 'tpOut') m *= 1.22;
      if (key === 'cycOut' || key === 'igOut') m *= 0.82;
    }

    // 6d. Rotational collision / angular momentum vs pure MOI
    if (q.phrases.has('ph_angmom') || (q.phrases.has('ph_rigid') && /\b(?:falls? onto|dropped onto|common angular|rotates? with|omega_?2|omega_?f)\b/.test(q.normBody))) {
      if (key === 'angConsOut' || key === 'rcOut') m *= 1.28;
      if (key === 'moiOut' || key === 'stkOut') m *= 0.80;
    }

    // 6e. Crossed E & B fields (velocity selector) vs pure electrostatics
    if (q.phrases.has('ph_bfield') && (q.askDims.has('bfield') || q.domUnitDim === 'bfield') && (q.phrases.has('ph_plane') || q.phrases.has('ph_efield'))) {
      if (key === 'vsOut') m *= 1.32;
      if (key === 'edOut' || key === 'efOut') m *= 0.78;
    }

    // 6f. Pure electrostatics vs magnetic RHR (suppress magnetic RHR/B-traj when no magnetic cues exist)
    if ((q.phrases.has('ph_charges') || q.phrases.has('ph_efield')) && domEv.MAG === 0) {
      if (key === 'rhrOut' || key === 'dgBtOut' || key === 'dgIndOut') m *= 0.72;
    }

    // 6g. Induction split (farOut numeric/symbolic dB/dt vs dgIndOut graph vs lenzOut direction vs ilOut inhomogeneous B(y))
    if (q.phrases.has('ph_induction')) {
      if (q.domUnitDim === 'efield' || q.domUnitDim === 'current' || q.askDims.has('current') || (q.eqs.has('eq_dbdt') && q.askDims.has('efield') && !q.phrases.has('ph_inhom_b'))) {
        if (key === 'farOut') m *= 1.28;
        if (key === 'ilOut' && !q.phrases.has('ph_inhom_b')) m *= 0.80;
      } else if (q.phrases.has('ph_graph')) {
        if (key === 'dgIndOut') m *= 1.24;
      } else if (q.optFeats.has('opt_dir') || q.phrases.has('ph_cw_ccw')) {
        if (key === 'lenzOut' || key === 'dgIndOut') m *= 1.20;
      }
    }

    return Math.max(0.55, Math.min(1.90, m));
  }

  // Min distance between two sorted position arrays
  function minPosDist(a, b) {
    if (!a || !b) return Infinity;
    let i = 0, j = 0, best = Infinity;
    while (i < a.length && j < b.length) {
      const d = Math.abs(a[i] - b[j]);
      if (d > 0 && d < best) best = d;
      if (a[i] < b[j]) i++; else j++;
    }
    return best;
  }

  function makeFieldRouter(cards, cfg = {}) {
    const k1 = cfg.k1 ?? 1.2, k3 = cfg.k3 ?? 1.5;
    // cfg.model: undefined = use QR_MODEL if present, null = pure BM25F, object = that model
    const model = cfg.model === undefined ? loadModel() : cfg.model;
    const N = cards.length;
    const df = new Map();
    const dimDf = new Map();
    const fieldLens = { title: 0, profile: 0, meta: 0, ui: 0 };

    const indexed = cards.map(c => {
      const fTFs = {}, fDLs = {}, fPos = {};
      const coreTerms = new Set();
      for (const [fname] of FIELD_CFG) {
        let raw = c[fname] || '';
        if (fname === 'ui') raw = raw.replace(UI_NOISE, ' ');
        // Flatten numeric LaTeX subscripts in card markup ($v_1$ -> $v1$, matching NFKC v₁ -> v1) so
        // arbitrary variable-index labels don't falsely match unrelated exam questions or form bigrams.
        if (fname !== 'profile') raw = raw.replace(/\$([^$]+)\$/g, (_, m) => '$' + m.replace(/_\{?(\d+)\}?/g, '$1') + '$');
        // Do NOT run raw PHRASES regexes on curated 'profile' (prevents cross-domain leakage like vandret->ph_heat) or 'ui'
        const toks = docTokens(raw, {
          keepSynthetic: fname === 'profile',
          bigrams: fname !== 'ui',
          extractFeatures: fname !== 'ui' && fname !== 'profile',
        });
        const tf = new Map();
        const pos = fname !== 'ui' ? new Map() : null;
        let natPos = 0;
        for (const t of toks) {
          tf.set(t, (tf.get(t) || 0) + 1);
          if (pos && !isSynthetic(t) && !t.includes('_')) {
            if (!pos.has(t)) pos.set(t, []);
            pos.get(t).push(natPos++);
          }
        }
        fTFs[fname] = tf;
        fDLs[fname] = Math.max(1, toks.length);
        if (pos) fPos[fname] = pos;
        fieldLens[fname] += fDLs[fname];
        if (fname !== 'ui') for (const t of tf.keys()) coreTerms.add(t);
      }
      for (const t of coreTerms) df.set(t, (df.get(t) || 0) + 1);

      const meta = QR_META[c.key] || { kind: c.pane ? 'diag' : 'calc', outDims: [] };

      // Auto-derive domain(s) from mod/pane + curated profile bridge tokens
      const cardDoms = new Set();
      if (c.key === 'dgThOut') cardDoms.add('THERMO');
      else {
        const primary = MOD_DOMAIN[c.pane] || MOD_DOMAIN[c.mod];
        if (primary) cardDoms.add(primary);
      }
      if (!cardDoms.has('META')) {
        for (const t of fTFs.profile.keys()) {
          const d = SIGNAL_TO_DOM.get(t);
          if (d) cardDoms.add(d);
        }
      }

      // Live-DOM input/output dimension sets for Tversky Set-Cover
      const fd = extractCardFieldDims(c.fields);
      const allDims = new Set([...fd.req, ...fd.opt, ...(meta.outDims || []).filter(d => d !== 'any')]);
      for (const d of allDims) dimDf.set(d, (dimDf.get(d) || 0) + 1);

      return { key: c.key, fTFs, fDLs, fPos, meta, cardDoms, cardDims: { req: fd.req, all: allDims } };
    });

    const avgdl = {};
    for (const [fname] of FIELD_CFG) avgdl[fname] = Math.max(1, fieldLens[fname] / Math.max(1, N));
    // Terms appearing only in UI buttons/dropdowns get a low fallback IDF (0.25) instead of max IDF
    const idf = t => {
      const n = df.get(t);
      return n ? Math.log(1 + (N - n + 0.5) / (n + 0.5)) : 0.25;
    };
    const dimIdf = new Map();
    for (const [d, cnt] of dimDf) dimIdf.set(d, Math.log(1 + N / cnt));

    return function rank(question) {
      const q = analyzeQuery(question);
      const domEv = queryDomainEvidence(q);
      const maxDomEv = Math.max(domEv.MAG, domEv.ELEC, domEv.THERMO, domEv.GRAV, domEv.MECH);
      const scored = [];
      let maxS = 1e-9;

      for (const d of indexed) {
        let s = 0;
        const hits = [];
        for (const [t, qf] of q.qtf) {
          let tfPrime = 0;
          for (const [fname, wf, bf] of FIELD_CFG) {
            const f = d.fTFs[fname].get(t);
            if (!f) continue;
            tfPrime += wf * f / (1 - bf + bf * d.fDLs[fname] / avgdl[fname]);
          }
          if (tfPrime <= 0) continue;
          const qWeight = (qf * (k3 + 1)) / (k3 + qf);
          s += termWeight(t) * idf(t) * ((tfPrime * (k1 + 1)) / (k1 + tfPrime)) * qWeight;
          hits.push(t);
        }

        // Query-side Sequential Dependence Model (Metzler & Croft 2005): unordered proximity window W = 5
        if (s > 0 && q.sdmPairs.length) {
          let sdmBonus = 0;
          for (const [a, b] of q.sdmPairs) {
            const minI = Math.min(idf(a), idf(b));
            if (minI < 1.2) continue;
            const dTitle = minPosDist(d.fPos.title?.get(a), d.fPos.title?.get(b));
            const dMeta = minPosDist(d.fPos.meta?.get(a), d.fPos.meta?.get(b));
            const dProf = minPosDist(d.fPos.profile?.get(a), d.fPos.profile?.get(b));
            let prox = 0;
            if (dTitle >= 2 && dTitle <= 5) prox = Math.max(prox, 1.5 / dTitle);
            if (dMeta >= 2 && dMeta <= 5) prox = Math.max(prox, 1.5 / dMeta);
            if (dProf >= 2 && dProf <= 5) prox = Math.max(prox, 1.0 / dProf);
            if (prox > 0) sdmBonus += 0.25 * minI * prox;
          }
          s += sdmBonus;
        }

        if (s > 0) {
          s *= disambigMultiplier(d.key, d.meta, d.cardDoms, d.cardDims, dimIdf, q, domEv, maxDomEv);
          if (s > maxS) maxS = s;
        }
        scored.push({ key: d.key, raw: s, hits, modeScore: q.modeScore });
      }
      const out = scored.map(x => ({ key: x.key, score: x.raw / maxS, raw: x.raw, hits: x.hits, modeScore: x.modeScore }));

      // Late fusion with the learned model: every BM25F candidate is re-scored as score + fuse·ln p(card).
      // Cards the model was not trained on get the uniform prior (no penalty). Display score is rescaled to (0, 1].
      const cand = model ? out.filter(x => x.score > 0) : [];
      if (cand.length > 1) {
        const p = modelProbs(model, mlFeaturesFromQ(q));
        const uniform = 1 / model.classes.length;
        let lo = Infinity, hi = -Infinity;
        for (const x of cand) {
          x.p = p.has(x.key) ? p.get(x.key) : uniform;
          x.fused = x.score + model.fuse * Math.log(x.p + 1e-5);
          if (x.fused < lo) lo = x.fused;
          if (x.fused > hi) hi = x.fused;
        }
        for (const x of cand) x.score = 0.05 + 0.95 * (x.fused - lo) / ((hi - lo) || 1);
      }
      return out.sort((a, b) => b.score - a.score);
    };
  }

  // token → the word the user actually typed (for readable "matched keyword" chips)
  function surface(text) {
    const t = String(text || '').slice(0, MAX_CHARS), m = new Map(), ctx = normalize(t);
    for (const w0 of normalize(t, true).split(/[^a-z0-9_æøå]+/)) {
      const w = foldDa(w0);
      if (!w || /\d/.test(w) || w.length < 3 || STOP.has(w)) continue;
      const keys = daKeys(w0);
      const toks = keys ? keys.flatMap(k => daSense(k, ctx).split(' ')).map(x => stem(EN_SYN[x] || x)) : [stem(EN_SYN[w] || w)];
      toks.forEach(t => { if (!m.has(t)) m.set(t, w0); });
    }
    return m;
  }

  // Short input (a few words) is still a physics problem when it gives a number with a unit, or when
  // three or more words name two different concepts ("block incline friction").
  function looksLikeProblem(text) {
    const t = String(text || '').slice(0, MAX_CHARS);
    if (unitCounts(normalizeLight(t)).size) return true;
    if (t.trim().split(/\s+/).length < 3) return false;
    const norm = stripNegatedPhysics(normalize(t));
    let n = 0;
    for (const [re] of PHRASES) if (re.test(norm) && ++n >= 2) return true;
    return false;
  }

  return {
    normalize, surface, splitZones, analyzeQuery, makeFieldRouter, looksLikeProblem, MAX_CHARS, mlFeatures, modelProbs,
    PROFILES: QR_PROFILES, META: QR_META,
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = QR;

// ---------- QRUI: DOM glue — builds 4-field card documents from the live page and renders suggestions ----------
const QRUI = (() => {
  const MIN_WORDS = 7;          // shorter input goes to keyword search unless it looks like a physics problem
  let router = null, targets = null, warned = false;
  // Drop KaTeX's hidden MathML layer so post-render textContent doesn't double rendered glyphs with raw TeX.
  const txt = el => {
    if (!el) return '';
    if (el.querySelector && el.querySelector('.katex-mathml')) {
      const clone = el.cloneNode(true);
      clone.querySelectorAll('.katex-mathml').forEach(n => n.remove());
      return clone.textContent.replace(/\s+/g, ' ').trim();
    }
    return el.textContent.replace(/\s+/g, ' ').trim();
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Split a card into one section per result box, so every sub-calculator is its own target.
  const OUTS = '.out-box[id]';
  const HEAD = '.card-sub[style], h3, h4, [style*="font-weight:700"], [style*="font-weight: 700"]';
  function sections(card) {
    const outs = [...card.querySelectorAll(OUTS)];
    return outs.map((out, i) => {
      let c = out;
      while (c.parentElement !== card && c.parentElement.querySelectorAll(OUTS).length === 1) c = c.parentElement;
      const els = [c];
      const isOut = p => p.matches(OUTS) || p.querySelector(OUTS);
      for (let p = c.previousElementSibling; p && !isOut(p); p = p.previousElementSibling) els.unshift(p);
      if (i === outs.length - 1) for (let n = c.nextElementSibling; n && !isOut(n); n = n.nextElementSibling) els.push(n);
      const head = els.map(e => (e.matches(HEAD) ? e : e.querySelector(HEAD))).find(Boolean);
      const hasCardHead = els.some(e => e.matches('.card-head') || e.querySelector('.card-head'));
      return { out, els, i, head: !hasCardHead && head ? txt(head) : null };
    });
  }
  const REVEAL = {
    dgTqOut: () => { $('dgTqMode').value = 'disk'; toggleDgTqMode(); drawDgTorque(); },
    dgMoiOut: () => { $('dgTqMode').value = 'moi'; toggleDgTqMode(); drawDgTorque(); },
  };

  // Build 4-field BM25F documents from the live DOM (no sibling cardTitle leakage into sub-section title)
  function build() {
    targets = [];
    const unprofiled = [];
    document.querySelectorAll('.module .card, .diag-pane .card').forEach(card => {
      const cardTitle = txt(card.querySelector('.card-title'));
      const cardSub = txt(card.querySelector('.card-head .card-sub'));
      const secs = sections(card);
      if (!cardTitle || !secs.length) return;
      const mod = card.closest('.module'), pane = card.closest('.diag-pane');
      const navBtn = mod && document.querySelector(`.nav-btn[data-mod="${mod.id}"] span`);
      for (const s of secs) {
        const key = s.out.id;
        if (!(key in QR_PROFILES)) { unprofiled.push(key); continue; }
        const title = s.head || cardTitle;
        const labels = [], uiParts = [], fields = [];
        if (s.head) uiParts.push(cardTitle);
        else if (cardSub) labels.push(cardSub);
        s.els.forEach(e => {
          e.querySelectorAll('label').forEach(el => labels.push(txt(el)));
          e.querySelectorAll('option, button').forEach(el => uiParts.push(txt(el)));
          e.querySelectorAll('.field').forEach(fl => {
            const units = [...fl.querySelectorAll('.unit')].map(txt);
            let unitSelectId = null;
            const unitOptions = [];
            fl.querySelectorAll('.input-unit-row select').forEach(sel => {
              if (!unitSelectId && sel.id) unitSelectId = sel.id;
              sel.querySelectorAll('option').forEach(o => {
                const lab = txt(o);
                units.push(lab);
                unitOptions.push({ value: o.value, label: lab });
              });
            });
            const ph = [...fl.querySelectorAll('input[placeholder]')].map(x => x.getAttribute('placeholder') || '').join(' ');
            const inp = fl.querySelector('input:not([type="checkbox"])');
            const selOnly = inp ? null : fl.querySelector('select');
            const ta = (inp || selOnly) ? null : fl.querySelector('textarea');
            const ctrl = inp || selOnly || ta;
            const selectOptions = selOnly ? [...selOnly.querySelectorAll('option')].map(o => ({ value: o.value, label: txt(o) })) : [];
            const st = (fl.getAttribute('style') || '').replace(/\s+/g, '').toLowerCase();
            fields.push({
              id: ctrl ? ctrl.id || null : null,
              type: inp ? (inp.getAttribute('type') || 'text') : (selOnly ? 'select' : (ta ? 'textarea' : null)),
              label: txt(fl.querySelector('label')),
              units,
              unitSelectId,
              unitOptions,
              selectOptions,
              ph,
              hidden: st.includes('display:none'),
              defaultVal: inp && inp.hasAttribute('value') ? inp.getAttribute('value') : null,
            });
          });
        });
        targets.push({
          key, cardKey: secs[0].out.id, card, els: s.els, sub: !!s.head, title, cardTitle,
          profile: QR_PROFILES[key], meta: labels.join(' '), ui: uiParts.join(' '), fields,
          mod: mod ? mod.id : null, pane: pane ? pane.id : null, modName: pane ? 'Visual Diagram Studio' : txt(navBtn),
        });
      }
    });
    if (unprofiled.length && !warned) {
      warned = true;
      console.warn(`Question router: add QR_PROFILES and QR_META entries for ${unprofiled.join(', ')} so the router can suggest them.`);
    }
    router = QR.makeFieldRouter(targets);
  }

  const FEAT_LABEL = {
    u_force: 'N', u_mass: 'kg', u_accel: 'm/s²', u_velocity: 'm/s', u_entropy: 'J/K', u_energy: 'J', u_power: 'W',
    u_temp: '°C/K', u_pressure: 'Pa', u_volume: 'L/m³', u_mol: 'mol', u_charge: 'C', u_voltage: 'V', u_efield: 'V/m',
    u_current: 'A', u_bfield: 'T', u_resist: 'Ω', u_rpm: 'rpm', u_angvel: 'rad/s', u_freq: 'Hz', u_length: 'm',
    u_time: 's', u_springk: 'N/m', u_moi: 'kg·m²', u_stress: 'Pa', u_torque: 'N·m', u_area: 'm²',
    u_thermcond: 'W/mK', u_specheat: 'J/kgK', u_sigma: 'C/m²', u_density: 'kg/m³',
  };
  function chips(hits, surf) {
    const seen = new Set(), out = [];
    const push = (lab, cls) => { if (lab && !seen.has(lab)) { seen.add(lab); out.push(`<span class="qr-chip${cls}">${esc(lab)}</span>`); } };
    hits.filter(h => h.startsWith('ph_')).forEach(h => push(h.slice(3), ' qr-chip-c'));
    hits.filter(h => h.startsWith('eq_')).forEach(h => push(h.slice(3), ' qr-chip-c'));
    hits.filter(h => !h.startsWith('ph_') && !h.startsWith('u_') && !h.startsWith('eq_') && !h.startsWith('ask_') && !h.startsWith('opt_') && !h.includes('_')).forEach(h => push(surf.get(h), ''));
    hits.filter(h => h.startsWith('u_')).forEach(h => push(FEAT_LABEL[h], ''));
    return out.slice(0, 7).join('');
  }

  function isQuestion(q) {
    const words = q.trim().split(/\s+/).filter(Boolean).length;
    return words >= MIN_WORDS || (words >= 2 && QR.looksLikeProblem(q));
  }
  const CONT = /continuation|continued from|previous question|forrige (?:spoergsmaal|opgave)|fortsaettelse|same (?:situation|setup|system) as|samme (?:situation|system)/;

  function go(t, plan) {
    $('searchResults').classList.remove('open');
    if (t.pane) openDiagram(t.pane); else switchMod(t.mod);
    if (REVEAL[t.key]) REVEAL[t.key]();
    // Also when nothing was read: the banner must say the card shows example numbers
    if (plan && typeof QRPrefill !== 'undefined') {
      QRPrefill.applyPrefill(t, plan);
    }
    const anchor = t.sub ? t.els[0] : t.card;
    anchor.style.scrollMarginTop = '72px';
    requestAnimationFrame(() => anchor.scrollIntoView({ behavior: 'auto', block: 'start' }));
    const flash = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    flash(t.card, 'qr-flash');
    if (t.sub) t.els.forEach(el => flash(el, 'qr-sec'));
  }

  function render(q, box) {
    if (!router) build();
    q = q.slice(0, QR.MAX_CHARS);
    const res = router(q).filter(r => r.score > 0).slice(0, 5);
    const norm = QR.normalize(q), surf = QR.surface(q);
    let html = `<div class="qr-head">Question router — most useful solvers for this question <span class="qr-sub">(offline match, click to open &amp; prefill)</span></div>`;
    if (CONT.test(norm)) html += `<div class="qr-hint">This looks like a follow-up question — paste the original setup too for a better match.</div>`;
    if (!res.length) html += `<div class="sr-item"><div class="sr-title" style="color:var(--ink-muted)">Paste the whole question, or describe the setup with its quantities and units.</div></div>`;
    const top = res.length ? res[0].score : 1;
    const byKey = new Map(targets.map(t => [t.key, t]));
    const plans = res.map(r => {
      const t = byKey.get(r.key);
      return (typeof QRPrefill !== 'undefined' && t) ? QRPrefill.planPrefill(q, t) : null;
    });
    html += res.map((r, i) => {
      const t = byKey.get(r.key), pct = Math.round(100 * r.score / top);
      const plan = plans[i];
      const fillBadge = plan && plan.filledCount > 0
        ? `<span class="qr-fill-badge" title="${esc(plan.summary)}">Fills ${plan.filledCount} of ${plan.totalVars} ${plan.totalVars === 1 ? 'var' : 'vars'}</span>`
        : '';
      return `<div class="sr-item qr-item" data-idx="${i}">
        <div><div class="sr-title">${i + 1}. ${esc(t.title)}</div>${t.sub ? `<div class="sr-meta">in: ${esc(t.cardTitle)}</div>` : ''}<div class="qr-chips">${fillBadge}${chips(r.hits, surf)}</div></div>
        <div class="qr-right"><span class="sr-tag">${esc(t.modName)}</span><div class="qr-bar"><span style="width:${pct}%"></span></div></div>
      </div>`;
    }).join('');
    box.innerHTML = html;
    box.querySelectorAll('.qr-item').forEach(el => el.addEventListener('click', () => {
      const idx = +el.dataset.idx;
      go(byKey.get(res[idx].key), plans[idx]);
    }));
    box.classList.add('open');
    return res;
  }

  return { isQuestion, render, build, rank: q => { if (!router) build(); return router(q); }, targets: () => targets };
})();
