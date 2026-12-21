'use strict';
// The Exam Hub "Open in Calculator" buttons run with the real solvers: the opened card must show the number
// of the official answer. exam-hub.test.js only checks that ids and functions exist.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const lib = require('./lib.js');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = process.env.ROUTER_HTML || path.join(ROOT, 'dist', 'DTU_10060_Physics_Exam_Toolkit.html');
const page = fs.readFileSync(HTML, 'utf8').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');

const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];
const defaults = new Map(); // id -> {tag, value, checked}
for (const [tag, name] of page.matchAll(/<([a-z0-9]+)\b[^>]*?\sid="[^"]+"[^>]*>/g)) {
  defaults.set(attr(tag, 'id'), { tag: name.toUpperCase(), value: attr(tag, 'value') || '', onchange: attr(tag, 'onchange'), checked: /\schecked\b/.test(tag) });
}
for (const m of page.matchAll(/<select\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...m[2].matchAll(/<option\b([^>]*)>([^<]*)/g)];
  const chosen = opts.find(o => /\sselected\b/.test(o[1])) || opts[0];
  if (chosen) defaults.get(m[1]).value = attr(chosen[1], 'value') ?? chosen[2];
}
for (const m of page.matchAll(/<textarea\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g)) defaults.get(m[1]).value = m[2];

const noop = () => {};
const ctx2d = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
function openPage() {
  const els = new Map();
  const el = id => {
    if (!els.has(id)) {
      const d = defaults.get(id);
      if (!d) return null;
      const node = { id, tagName: d.tag, value: d.value, checked: d.checked, innerHTML: '', textContent: '', className: '', style: {}, dataset: {},
        classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, options: [], clientWidth: 540, clientHeight: 330,
        querySelector: () => node, querySelectorAll: () => [], closest: sel => (sel === '.diag-pane' ? null : { id: 'mod-x' }),
        addEventListener: noop, dispatchEvent: () => d.onchange && vm.runInContext(d.onchange, box), scrollIntoView: noop, setAttribute: noop, getContext: () => ctx2d,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 330 }) };
      els.set(id, node);
    }
    return els.get(id);
  };
  const root = { getAttribute: () => 'light', style: {} };
  const box = { document: { getElementById: el, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, documentElement: root, body: root },
    window: { addEventListener: noop, devicePixelRatio: 1 }, getComputedStyle: () => ({ getPropertyValue: () => '#000' }), Event: class { constructor(type) { this.type = type; } },
    console, setTimeout: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop } };
  vm.createContext(box);
  const src = ['core', 'modules', 'exams', 'diagrams'].flatMap(d => fs.readdirSync(path.join(ROOT, 'src', 'js', d)).filter(f => f.endsWith('.js')).sort()
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'js', d, f), 'utf8'))).join('\n;\n');
  vm.runInContext(src + '\n;globalThis.SETS = EXAM_SETS; globalThis.PHYSICS = PHYS;', box);
  let opened = null;
  Object.assign(box, { switchMod: noop, openDiagram: noop, drawPlot: noop, drawVecArrow: noop, drawFieldSymbol: noop, calcBBox: noop, getCanvasColors: () => ({}),
    prepCanvas: () => ({ c: ctx2d, ctx: ctx2d, w: 540, h: 330, col: {} }) });
  const load = vm.runInContext('loadCard', box);
  box.loadCard = (id, values, calc) => { opened = id; load(id, values, calc); };
  return { SETS: box.SETS, el, g: () => box.PHYSICS.g, run: fn => vm.runInContext(`${fn}()`, box),
    open(set, n) {
      const q = box.SETS[set].arr().find(x => x.q === n);
      opened = null;
      q.load();
      return (opened ? el(opened).innerHTML : '').replace(/<annotation[\s\S]*?<\/annotation>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    } };
}
module.exports = { openPage };

// set, question, card output that states the official answer
const EXPECT = [
  ['2024', 2, '3.500 ± 0.035'], ['2024', 4, '1.7026 s'], ['2024', 8, '(2 km/h)'], ['2024', 12, '2632.3 K'], ['2024', 15, '-3.417 kJ'],
  ['2024', 16, '0.7 = 70%'], ['2024', 17, '3.3 Heat Pump'], ['2024', 19, '0.8 (inverse'], ['2024', 20, '(3 × F_eff)'], ['2024', 23, '0.57653 T'],
  ['2024', 24, '\\dfrac{2mg}{Bl}', '24.55 A', 'n = 2 | F_mag = 0.982 N'],
  ['2025', 2, '1.75 m'], ['2025', 7, '1829.9 m'], ['2025', 8, '398.81 J'], ['2025', 10, '18.57 min'], ['2025', 11, '0.74456'],
  ['2025', 16, '0.94675 m/s²', '0.61538 m/s'], ['2025', 24, '(360 mA)'],
  ['202405', 1, '1.141 ± 0.011'], ['202405', 3, '68 m'], ['202405', 14, '(1.99 cm)'],
  ['202506', 4, '80.36 m'], ['202506', 7, '(7.612 cm)'], ['202506', 8, '10 m/s²'], ['202506', 10, '80.36 N'], ['202506', 11, 'v_A = 3 m/s'],
  ['202506', 12, '0.2 (20.00%) / 0.8'], ['202506', 14, '9.102 min'], ['202506', 15, '2464.2 W'], ['202506', 19, '80 kJ', '40% (0.4)'],
  ['2025train', 1, '20400 ± 2100'], ['2025train', 2, '140.56 m'], ['2025train', 6, '(84.18 kJ)'], ['2025train', 8, '264.95 N'],
  ['2025train', 10, '1.4904e+8 km'], ['2025train', 11, '0.62674 m/s'], ['2025train', 14, '-1.9103 J/K'], ['2025train', 19, '9.4500e-6 N'],
];

test('Exam Hub buttons show the official number', () => {
  const p = openPage();
  for (const [set, n, ...parts] of EXPECT) {
    const out = p.open(set, n);
    for (const part of parts) assert.ok(out.includes(part), `${set} Q${n}: missing "${part}" in: ${out.slice(0, 400)}`);
  }
});

// Pasted question -> prefill -> real solver: example values left in a card must not contradict the question
const P = lib.loadPrefill();
const CARDS = new Map(lib.loadCards(process.env.ROUTER_CARDS || null).map(c => [c.key, c]));
const PASTED = [
  ['tpOut', 'calcThermoProcess', '2.0 mol of an ideal gas expands isothermally at 350 K from 10 L to 35 L. How much work does the gas do?', '7291.2 J'],
  ['tpOut', 'calcThermoProcess', 'A monatomic ideal gas at 300 K and 1.0 bar is compressed adiabatically from 6.0 L to 2.0 L. What is the final temperature?', '624 K', '-972.08 J'],
  ['tpOut', 'calcThermoProcess', 'A diatomic ideal gas at 27 °C and 2.0 bar expands adiabatically from 1.0 L to 3.0 L. What is the final pressure?', '43000 Pa'],
  ['sprOut', 'calcSpring', 'A force of 18 N stretches a spring by 6.0 cm. What is the spring constant?', '300 N/m'],
  ['sprOut', 'calcSpring', 'A spring with k = 250 N/m is pulled with a force of 40 N. How far does it stretch?', '0.16 m'],
  ['sprOut', 'calcSpring', 'A 0.75 kg mass hangs at rest from a spring with spring constant 120 N/m. How much is the spring stretched?', '0.061375 m'],
  ['htOut', 'calcHeatTransfer', 'A wall of area 12 m^2 and thickness 0.20 m has a thermal conductivity of 0.60 W/(m K). The heat flow is 540 W. What is the temperature difference?', 'ΔT=15 K'],
  ['htOut', 'calcHeatTransfer', 'A heat flow of 85 W passes through a 3.0 cm thick plate with area 0.50 m^2 when the temperature difference is 20 K. What is the thermal conductivity?', 'k₁=0.255 W'],
];
test('pasted questions are not blocked by the example values of the card', () => {
  for (const [key, calc, q, ...parts] of PASTED) {
    const page = openPage(), p = P.planPrefill(q, CARDS.get(key));
    for (const s of p.selects) page.el(s.id).value = s.value;
    for (const id of p.clearIds) page.el(id).value = '';
    for (const f of [...p.fills, ...p.textFills]) { page.el(f.id).value = String(f.value); if (f.unitSelectId) page.el(f.unitSelectId).value = f.unitSelectVal; }
    page.run(calc);
    const out = page.el(key).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const part of parts) assert.ok(out.includes(part), `${q}\nmissing "${part}" in: ${out.slice(0, 500)}`);
  }
});

test('a question that states g = 9.81 does not change g for the next question', () => {
  const p = openPage();
  assert.equal(p.g(), 9.82);
  p.open('2025train', 8);
  assert.equal(p.g(), 9.81);
  p.open('2025train', 6);
  assert.equal(p.g(), 9.81);
  p.open('2025train', 7);
  assert.equal(p.g(), 9.82);
  assert.equal(p.el('bungeeBox').style.display, '');
  assert.equal(p.el('enOut').innerHTML, ''); // the example energies must not pass for the bungee jumper's
  p.open('2025train', 6);
  p.el('globalG').value = '9.8'; // the user's own later choice stays
  p.open('2025train', 7);
  assert.equal(p.g(), 9.8);
});
