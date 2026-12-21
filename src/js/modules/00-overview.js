// ---------- MODULE 00: CONSTANTS, UNIT CONVERTER, GLOSSARY & SCRATCHPAD ----------
function renderConstants() {
  const tb = document.querySelector('#constantsTable tbody');
  if (!tb) return;
  const gVal = PHYS.g;
  tb.innerHTML = CONST_LIST.map(([name, sym, val, unit]) => {
    const isG = sym === 'g';
    const dispVal = isG ? fmt(gVal, 6) : val;
    const dispName = isG ? (Math.abs(gVal - 9.82) < 1e-9 ? 'Gravity (Denmark / DTU)' : 'Gravity (active #globalG)') : name;
    return `<tr><td>${dispName}</td><td><button class="pill-btn mono" onclick="copyToScratch('${sym.split(' ')[0]}')">${sym}</button></td><td class="mono">${dispVal}</td><td class="mono">${unit}</td></tr>`;
  }).join('');
}
function copyToScratch(sym) {
  openDrawer();
  insScr(sym);
}

const UNIT_DEFS = {
  scale: {
    'T (10¹²)': 1e12, 'G (10⁹)': 1e9, 'M (10⁶)': 1e6, 'k (10³)': 1e3,
    'base (10⁰)': 1, 'd (10⁻¹)': 1e-1, 'c (10⁻²)': 1e-2,
    'm (10⁻³)': 1e-3, 'µ (10⁻⁶)': 1e-6, 'n (10⁻⁹)': 1e-9, 'p (10⁻¹²)': 1e-12, 'f (10⁻¹⁵)': 1e-15
  },
  pressure: { Pa: 1, kPa: 1e3, MPa: 1e6, bar: 1e5, atm: 101325, mmHg: 133.322368 },
  energy: { J: 1, kJ: 1e3, MJ: 1e6, Wh: 3600, kWh: 3.6e6, eV: 1.602176634e-19, keV: 1.602176634e-16, MeV: 1.602176634e-13, cal: 4.184, kcal: 4184 },
  volume: { 'm³': 1, L: 1e-3, mL: 1e-6, 'cm³': 1e-6, 'mm³': 1e-9 },
  area: { 'm²': 1, 'cm²': 1e-4, 'mm²': 1e-6, 'km²': 1e6 },
  speed: { 'm/s': 1, 'km/h': 1 / 3.6, 'cm/s': 0.01, mph: 0.44704, c: 299792458 },
  force: { N: 1, kN: 1e3, mN: 1e-3, dyn: 1e-5, lbf: 4.4482216152605 },
  power: { W: 1, kW: 1e3, MW: 1e6, mW: 1e-3, hp: 745.6998715822702 },
  temp: { K: 'K', '°C': 'C', '°F': 'F' },
  angle: { rad: 1, deg: Math.PI / 180, rev: 2 * Math.PI, 'rad/s': 1, rpm: 2 * Math.PI / 60, 'Hz (rev/s)': 2 * Math.PI },
  freq: { Hz: 1, kHz: 1e3, MHz: 1e6, rpm: 1 / 60, 'rad/s': 1 / (2 * Math.PI) },
  time: { s: 1, ms: 1e-3, 'µs': 1e-6, min: 60, h: 3600, day: 86400, 'yr (365.25 d)': 365.25 * 86400 },
  length: { m: 1, km: 1e3, cm: 1e-2, mm: 1e-3, 'µm': 1e-6, nm: 1e-9, AU: 1.495978707e11 },
  mass: { kg: 1, g: 1e-3, mg: 1e-6, tonne: 1e3, 'u (amu)': 1.6605390666e-27 },
  density: { 'kg/m³': 1, 'g/cm³': 1e3 },
  bfield: { T: 1, mT: 1e-3, 'µT': 1e-6, nT: 1e-9, G: 1e-4 },
  charge: { C: 1, mC: 1e-3, 'µC': 1e-6, nC: 1e-9, pC: 1e-12, e: 1.602176634e-19 }
};

function convertUnitValue(cat, v, f, t) {
  if (cat === 'temp') {
    const K = f === 'K' ? v : f === '°C' ? v + 273.15 : (v - 32) * 5 / 9 + 273.15;
    return t === 'K' ? K : t === '°C' ? K - 273.15 : (K - 273.15) * 9 / 5 + 32;
  }
  return v * UNIT_DEFS[cat][f] / UNIT_DEFS[cat][t];
}

function populateUnitSelects(catId, fromId, toId, outFn) {
  const catEl = $(catId), fromEl = $(fromId), toEl = $(toId);
  if (!catEl || !fromEl || !toEl) return;
  const cat = catEl.value;
  const keys = Object.keys(UNIT_DEFS[cat]);
  const defFrom = cat === 'scale' ? keys.indexOf('base (10⁰)') : 0;
  const defTo = cat === 'scale' ? keys.indexOf('M (10⁶)') : 1;
  fromEl.innerHTML = keys.map((k, i) => `<option value="${k}"${i === defFrom ? ' selected' : ''}>${k}</option>`).join('');
  toEl.innerHTML = keys.map((k, i) => `<option value="${k}"${i === defTo ? ' selected' : ''}>${k}</option>`).join('');
  outFn();
}

const ENG_EXP_SUP = { '-15': '⁻¹⁵', '-12': '⁻¹²', '-9': '⁻⁹', '-6': '⁻⁶', '-3': '⁻³', '0': '⁰', '3': '³', '6': '⁶', '9': '⁹', '12': '¹²' };
function formatEngScales(val, unitLbl) {
  if (!isNum(val) || val === 0) return '';
  const e3 = Math.floor(Math.log10(Math.abs(val)) / 3) * 3;
  const exps = [e3 - 3, e3, e3 + 3].filter(e => e >= -15 && e <= 12 && e !== 0);
  if (!exps.length) return '';
  return exps.map(e => {
    const mant = val / Math.pow(10, e);
    const sup = ENG_EXP_SUP[String(e)] || `^${e}`;
    return `<span style="display:inline-block;padding:2px 7px;border-radius:6px;background:var(--surface);border:1px solid var(--border);font-size:12px" class="mono">${fmt(mant, 4)} × 10${sup} ${unitLbl}</span>`;
  }).join('');
}

function setUnitTarget(toId, unitVal, isDrawer) {
  const el = $(toId);
  if (!el) return;
  el.value = unitVal;
  if (isDrawer) updateDrawerUnitConv(); else updateUnitConv();
}

// An angle (rad, deg, rev) is not an angular speed (rad/s, rpm, Hz): no conversion between them
const ANGLE_RATES = ['rad/s', 'rpm', 'Hz (rev/s)'];
const sameUnitKind = (cat, a, b) => cat !== 'angle' || ANGLE_RATES.includes(a) === ANGLE_RATES.includes(b);

function updateUnitConvPair(catId, valId, fromId, toId, outId) {
  const outEl = $(outId);
  if (!outEl) return;
  const isDrawer = outId === 'drUcOut';
  const cat = $(catId).value, raw = ($(valId)?.value || '').trim();
  const f = $(fromId).value, t = $(toId).value;
  let v = NaN;
  try { v = raw ? evalMath(raw) : NaN; } catch (_) { v = NaN; }
  if (!isNum(v)) { outEl.textContent = 'Enter a numeric value (e.g. 1.49e8 or 149*10^6)'; return; }
  const ok = sameUnitKind(cat, f, t);
  const res = convertUnitValue(cat, v, f, t);
  const scalesHtml = ok && cat !== 'temp' && cat !== 'scale' ? formatEngScales(res, t) : '';
  const minW = isDrawer ? '96px' : '116px';
  const cells = Object.keys(UNIT_DEFS[cat]).filter(u => sameUnitKind(cat, f, u)).map(u => {
    const cv = convertUnitValue(cat, v, f, u);
    const active = u === t;
    const st = active
      ? 'background:var(--accent-soft);border:1px solid var(--accent-border);color:var(--accent);'
      : 'background:var(--surface);border:1px solid var(--border);color:var(--ink);';
    const uEsc = u.replace(/'/g, "\\'");
    return `<button type="button" onclick="setUnitTarget('${toId}','${uEsc}',${isDrawer})" style="text-align:left;padding:5px 7px;border-radius:6px;cursor:pointer;${st}">` +
      `<div style="font-size:10.5px;color:var(--ink-muted);line-height:1.1">${u}</div>` +
      `<div class="mono" style="font-size:12px;font-weight:700;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${fmt(cv, 5)}</div>` +
      `</button>`;
  }).join('');
  outEl.innerHTML =
    `<div class="mono" style="font-size:${isDrawer ? '14px' : '15.5px'};font-weight:700">${ok ? `${fmt(v, 7)} ${f} = ${fmt(res, 7)} ${t}`
      : `${f} cannot be converted to ${t}: an angle and an angular speed are different quantities. Pick another "to" unit.`}</div>` +
    (scalesHtml ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:7px">${scalesHtml}</div>` : '') +
    `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${minW},1fr));gap:5px;margin-top:8px">${cells}</div>`;
}

function populateUnits() {
  populateUnitSelects('ucCat', 'ucFrom', 'ucTo', updateUnitConv);
  // Keep drawer converter and glossary initialized even if 02-init.js only calls populateUnits()
  if ($('drUcFrom') && !$('drUcFrom').options.length) populateDrawerUnits();
  if ($('glossaryTable') && !document.querySelector('#glossaryTable tbody')?.children.length) renderGlossary();
}
function updateUnitConv() { updateUnitConvPair('ucCat', 'ucVal', 'ucFrom', 'ucTo', 'ucOut'); }
function populateDrawerUnits() { populateUnitSelects('drUcCat', 'drUcFrom', 'drUcTo', updateDrawerUnitConv); }
function updateDrawerUnitConv() { updateUnitConvPair('drUcCat', 'drUcVal', 'drUcFrom', 'drUcTo', 'drUcOut'); }

// Bilingual English-Danish Physics Glossary: all 65 entries from Slides/ordliste_fysik.pdf + EM/Stats extras
const GLOSSARY_ENTRIES = [
  // Official 65 entries (alphabetical by English term, verbatim Danish)
  ['Acceleration', 'Acceleration', 'Vektor', 'official'],
  ['Angular acceleration', 'Vinkelacceleration', 'Vektor', 'official'],
  ['Angular momentum', '<strong>Impulsmoment</strong>, angulært moment, bevægelsesmændemoment', 'Vektor', 'official'],
  ['Angular position', 'Vinkel', 'Skalar', 'official'],
  ['Angular velocity', 'Vinkelhastighed', 'Vektor', 'official'],
  ['Center of mass', '<strong>Massemidtpunkt</strong>, tyngdepunkt', 'Vektor', 'official'],
  ['Coefficient of performance', 'Virkningsgrad', 'Skalar', 'official'],
  ['Component', 'Komposant', 'Skalar', 'official'],
  ['Cosmic Microwave Background Radiation', 'Kosmisk mikrobølgebaggrundsstråling', '', 'official'],
  ['Damping', 'Dæmpning', '', 'official'],
  ['Dark matter', 'Mørkt stof', '', 'official'],
  ['Displacement', 'Forskydning', 'Vektor', 'official'],
  ['Distance', 'Afstand', 'Ikke-negativ skalar', 'official'],
  ['Elastic collision', 'Elastisk stød', 'Kinetisk energi er bevaret', 'official'],
  ['Equilibrium', 'Ligevægt', '', 'official'],
  ['Equipartition', 'Ligefordelingsloven', '', 'official'],
  ['Escape speed', 'Undvigelsesfart', 'Skalar', 'official'],
  ['Fictitious force', 'Fiktiv kraft', 'Vektor', 'official'],
  ['Force(s)', 'Kraft (kræfter)', 'Vektor', 'official'],
  ['Gauge', 'Mål', '', 'official'],
  ['Gravity', 'Tyngdekraft', 'Vektor', 'official'],
  ['Impulse', 'Kraftens impuls', 'Vektor', 'official'],
  ['Inelastic collision', 'Uelastisk stød', 'Kinetisk energi går tabt', 'official'],
  ['Inertial frame', 'Inertialsystem', 'Koordinatsystem', 'official'],
  ['Isentropic process', 'Isentrop, dvs. konstant entropi', '', 'official'],
  ['Isobaric process', 'Isobar, dvs. konstant tryk', '', 'official'],
  ['Isochoric process', 'Isocor, dvs. konstant volumen', '', 'official'],
  ['Isothermal process', 'Isoterm, dvs. konstant temperatur', '', 'official'],
  ['Kinetic friction', 'Kinematisk friktion', 'Ved relativ bevægelse', 'official'],
  ['Latent heat', 'Latent varme', 'Positiv skalar', 'official'],
  ['Lever arm', 'Arm, <strong>momentarm</strong>', 'Skalar', 'official'],
  ['Linear momentum, momentum', '<strong>Impuls</strong>, bevægelsesmængde', 'Vektor', 'official'],
  ['Mean free path', 'Middelfri vejlængde', 'Skalar', 'official'],
  ['Moment of inertia', 'Inertimoment', 'Ikke-negativ skalar', 'official'],
  ['Net force, total force, resultant force, sum of forces', 'Resulterende kraft, <strong>summen af kræfter</strong>', 'Vektor', 'official'],
  ['Oscillation', 'Svingning', '', 'official'],
  ['Parallel-Axis Theorem', '<strong>Parallelakseteoremet</strong>, Steiners sætning', '', 'official'],
  ['Perfectly inelastic collision', 'Fuldstændig uelastisk stød', 'Legemer hænger sammen', 'official'],
  ['Planetary motion', 'Planetbevægelse', '', 'official'],
  ['Position', 'Position, sted', 'Vektor', 'official'],
  ['Power', 'Effekt', 'Skalar', 'official'],
  ['Pure rolling', '<strong>Rulning</strong>, ren rulning', '', 'official'],
  ['Reynolds number', 'Reynolds tal', 'Positiv skalar', 'official'],
  ['Rigid object', 'Stift legeme', '', 'official'],
  ['Scalar product', '<strong>Prikprodukt</strong>, skalarprodukt, indre produkt', 'Skalar', 'official'],
  ['Shear stress', '<strong>Forskydningsspænding</strong>', 'Skalar', 'official'],
  ['Simple harmonic motion', 'Harmonisk svingning', '', 'official'],
  ['Solid', 'Faststof', '', 'official'],
  ['Specific heat', 'Specifik varmekapacitet', 'Positiv skalar', 'official'],
  ['Speed', 'Fart', 'Ikke-negativ skalar', 'official'],
  ['Spring', 'Fjeder', '', 'official'],
  ['Static equilibrium', 'Statisk ligevægt', '', 'official'],
  ['Strain', 'Tøjning', 'Normal en skalar, men er en tensor generelt', 'official'],
  ['Stress', 'Mekanisk spænding', 'Normalt en skalar, men er en tensor generelt', 'official'],
  ['Tension', 'Spænding', 'Ikke-negativ skalar', 'official'],
  ['Thermal energy', 'Termisk energi', 'Positiv skalar', 'official'],
  ['Torque', 'Kraftmoment', 'Vektor', 'official'],
  ['Uniform circular motion', 'Jævn cirkelbevægelse', '', 'official'],
  ['Vaporization', '<strong>Fordampning</strong>', '', 'official'],
  ['Vector product', '<strong>Krydsprodukt</strong>, ydre produkt', 'Vektor', 'official'],
  ['Velocity', 'Hastighed', 'Vektor', 'official'],
  ['Viscosity', 'Viskositet', 'Positiv skalar', 'official'],
  ['Weight', 'Tyngdekraft', 'Vektor (kraft)', 'official'],
  ['Work', 'Arbejde', 'Skalar', 'official'],
  ['Work-kinetic energy theorem', '<strong>Arbejdssætningen</strong>, den levende krafts princip', '', 'official'],
  // Supplemental EM, stats, thermo & mechanics terms from lecture notes
  ['Adiabatic process', 'Adiabatisk proces (Q = 0)', 'Thermo (extra)', 'extra'],
  ['Coefficient of Performance (COP / K)', 'Ydelsesfaktor (K)', 'Thermo (extra)', 'extra'],
  ['Current-carrying wire / Solenoid', 'Strømførende ledning / Spole', 'EM (extra)', 'extra'],
  ['Dependent / Independent uncertainties', 'Afhængige / Uafhængige usikkerheder', 'Stats (extra)', 'extra'],
  ['Electromotive force (emf, ε)', 'Elektromotorisk kraft (emf)', 'EM (extra)', 'extra'],
  ['Heat capacity / Latent heat of fusion', 'Varmekapacitet / Smeltevarme', 'Thermo (extra)', 'extra'],
  ['Heat engine / Refrigerator / Heat pump', 'Varmemaskine / Kølemaskine / Varmepumpe', 'Thermo (extra)', 'extra'],
  ['Inclined plane / Pulley', 'Skråplan / Trisse', 'Mechanics (extra)', 'extra'],
  ['Law of Error Propagation', 'Fejlophobningsloven', 'Stats (extra)', 'extra'],
  ['Normal force', 'Normalkraft', 'Vektor (extra)', 'extra'],
  ['Orbital period', 'Omløbstid', 'Skalar (extra)', 'extra'],
  ['Resistance / Resistivity / Voltage', 'Modstand / Resistivitet / Spænding', 'EM (extra)', 'extra'],
  ['Standard deviation / Mean', 'Standardafvigelse / Middelværdi', 'Stats (extra)', 'extra'],
  ['Standard deviation of the mean (SDOM)', 'Usikkerhed på middelværdi (s / √N)', 'Stats (extra)', 'extra'],
  ['Static friction', 'Statisk friktion / hvilegnidning', 'Vektor (extra)', 'extra']
];

let glossaryScope = 'all';
function setGlossaryScope(scope) {
  glossaryScope = scope;
  document.querySelectorAll('[data-gfilter]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.gfilter === scope);
  });
  filterGlossary();
}
function renderGlossary() { filterGlossary(); }
function filterGlossary() {
  const tb = document.querySelector('#glossaryTable tbody');
  if (!tb) return;
  const q = ($('glossarySearch')?.value || '').trim().toLowerCase();
  const terms = q ? q.split(/\s+/) : [];
  const rows = GLOSSARY_ENTRIES.filter(([en, da, type, src]) => {
    if (glossaryScope !== 'all' && src !== glossaryScope) return false;
    if (!terms.length) return true;
    const plainDa = da.replace(/<[^>]+>/g, '');
    const hay = `${en} ${plainDa} ${type} ${src}`.toLowerCase();
    return terms.every(t => hay.includes(t));
  });
  tb.innerHTML = rows.length
    ? rows.map(([en, da, type]) => `<tr><td>${en}</td><td>${da}</td><td style="color:var(--ink-muted)">${type || '—'}</td></tr>`).join('')
    : `<tr><td colspan="3" style="color:var(--ink-muted); text-align:center">No matching terms</td></tr>`;
  const cnt = $('glossaryCount');
  if (cnt) cnt.textContent = `Showing ${rows.length} / ${GLOSSARY_ENTRIES.length} entries`;
}

function openDrawer() {
  $('scratchDrawer').classList.add('open');
  $('drawerBackdrop').classList.add('open');
  if ($('drUcFrom') && !$('drUcFrom').options.length) populateDrawerUnits();
  $('scrInput').focus();
}
function closeDrawer() { $('scratchDrawer').classList.remove('open'); $('drawerBackdrop').classList.remove('open'); }
function insScr(tok) { const inp = $('scrInput'); inp.value += tok; inp.focus(); }
function evalScratch() {
  const expr = $('scrInput').value.trim();
  if (!expr) return;
  try {
    const val = evalMath(expr);
    if (!Number.isFinite(val)) throw new Error('Non-finite result');
    lastAns = val;
    const item = document.createElement('div');
    item.className = 'res-item hi';
    item.innerHTML = `<div class="res-label mono">${expr}</div><div class="res-val mono">= ${fmt(val, 8)} <span style="font-size:11px;color:var(--ink-muted)">(${val.toExponential(4)})</span></div>`;
    $('scrHistory').prepend(item);
  } catch (e) {
    const item = document.createElement('div');
    item.className = 'out-box err';
    item.style.marginTop = '0';
    item.textContent = `Error: ${e.message}`;
    $('scrHistory').prepend(item);
  }
}
function clearScratch() { $('scrHistory').innerHTML = ''; }

