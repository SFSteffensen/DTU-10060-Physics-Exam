'use strict';
// Question-router tests: node --test tests/router/   (node:test + assert, no dependencies)
//
// Card docs come from the current dist/ page via extract_cards.py, so the coverage checks follow
// whatever cards exist. Run `python3 build.py` first (or `python3 build.py --test`).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const L = require('./lib.js');

const QR = L.loadRouter();
const CARDS = L.loadCards(process.env.ROUTER_CARDS || null);
const OUT_IDS = L.runExtractor(['--out-ids']);
const DOCS = L.makeDocs(CARDS, QR.PROFILES);
const rank = QR.makeFieldRouter(DOCS);
const keyset = new Set(CARDS.map(c => c.key));

// Word tokens (no ph_/u_/eq_/ask_/opt_ features, no bigrams) and all qtf keys from the query path.
const SYNTH = /^(?:ph|u|eq|ask|opt)_/;
const allToks = text => [...QR.analyzeQuery(text).qtf.keys()];
const wordToks = text => allToks(text).filter(t => !SYNTH.test(t) && !t.includes('_'));
const top = (q, n) => rank(q).filter(r => r.score > 0).slice(0, n).map(r => r.key);

// ------------------------------------------------------------------------------------------------
// Coverage: every routable result box has a profile and metadata, and every profile has a box.
// ------------------------------------------------------------------------------------------------
test.describe('coverage', () => {
  test('the page has card sections', () => {
    assert.ok(CARDS.length > 0, 'extract_cards.py found no card sections; is dist/ built?');
  });

  test('section keys are unique', () => {
    const seen = new Set(), dups = [];
    for (const c of CARDS) { if (seen.has(c.key)) dups.push(c.key); seen.add(c.key); }
    assert.deepEqual(dups, []);
  });

  test('every .out-box[id] inside a card becomes a router section', () => {
    assert.deepEqual(OUT_IDS.filter(id => !keyset.has(id)), []);
  });

  test('every .out-box[id] inside a card has a PROFILES entry', () => {
    assert.deepEqual(OUT_IDS.filter(id => !(id in QR.PROFILES)), []);
  });

  test('every .out-box[id] inside a card has a META entry', () => {
    assert.deepEqual(OUT_IDS.filter(id => !(id in QR.META)), []);
  });

  test('every PROFILES key has a card section', () => {
    assert.deepEqual(Object.keys(QR.PROFILES).filter(k => !keyset.has(k)), []);
  });

  test('every META key has a card section', () => {
    assert.deepEqual(Object.keys(QR.META).filter(k => !keyset.has(k)), []);
  });

  test('every dev.json target is a card section', () => {
    const bad = [];
    for (const [suite, items] of Object.entries(L.loadSuites(L.DEV_JSON))) {
      for (const it of items) for (const t of it.targets) if (!keyset.has(t)) bad.push(`${suite}/${it.id}: ${t}`);
    }
    assert.deepEqual(bad, []);
  });
});

// ------------------------------------------------------------------------------------------------
// Regression floor on dev data: top-3 may drop at most 2 points and MRR at most 0.02 per suite.
// Refresh the baseline after a deliberate improvement:
//   node tests/router/eval.js --json tests/router/baseline.dev.json
// ------------------------------------------------------------------------------------------------
test.describe('regression floor (dev.json vs baseline.dev.json)', () => {
  const base = JSON.parse(fs.readFileSync(L.BASELINE_DEV, 'utf8'));
  const suites = L.loadSuites(L.DEV_JSON);
  for (const [name, b] of Object.entries(base.suites)) {
    test(name, () => {
      assert.ok(suites[name], `suite ${name} is in the baseline but not in dev.json`);
      const { metrics: m } = L.evaluate(rank, suites[name]);
      assert.ok(m.top3 >= b.top3 - 0.02, `top-3 ${(100 * m.top3).toFixed(1)}% < baseline ${(100 * b.top3).toFixed(1)}% − 2`);
      assert.ok(m.mrr >= b.mrr - 0.02, `MRR ${m.mrr.toFixed(3)} < baseline ${b.mrr.toFixed(3)} − 0.02`);
    });
  }
});

// ================================================================================================
// TARGET BEHAVIOUR. These tests describe fixes still to be made in 03-question-router.js, and most
// fail until then. The few that pass today (one option per line, repeated prose, router-core
// short queries, keyword-search controls) guard against the fixes breaking what already works.
// Do not loosen these tests to make them pass; fix the router.
// ================================================================================================

// a. Options written on one line are still options, and stay out of the setup/ask text.
test.describe('target: answer options on a single line', () => {
  const setup = 'A ball is thrown straight up from the ground with speed 8.0 m/s.';
  const optsLine = 'A) 2.1 m/s B) 3.4 m/s C) 5.0 m/s D) 7.2 m/s';
  const want = ['2.1 m/s', '3.4 m/s', '5.0 m/s', '7.2 m/s'];
  const cases = {
    'one line after an imperative ask': `${setup} Find v. ${optsLine}`,
    'one line after a question mark': `${setup} What is v at t = 0.5 s? ${optsLine}`,
    'one option per line': `${setup} Find v.\nA) 2.1 m/s\nB) 3.4 m/s\nC) 5.0 m/s\nD) 7.2 m/s`,
    'exam UI copy: bare letter line, answer on the next line': `${setup} What is v at t = 0.5 s?\n\nA\n2.1 m/s\n\nB\n3.4 m/s\n\nC\n5.0 m/s\n\nD\n7.2 m/s\n`,
  };
  for (const [name, q] of Object.entries(cases)) {
    test(name, () => {
      const z = QR.splitZones(q);
      assert.equal(z.hasOpts, true);
      assert.deepEqual(z.opts, want);
      for (const o of want) {
        assert.ok(!z.setup.includes(o), `setup swallowed option "${o}": ${z.setup}`);
        assert.ok(!z.ask.includes(o), `ask swallowed option "${o}": ${z.ask}`);
      }
      assert.equal(QR.analyzeQuery(q).domUnitDim, 'vel');
    });
  }
  test('"Part A) … Part B)" in prose is not an option list', () => {
    const z = QR.splitZones('A car brakes from 20 m/s. Part A) find the stopping time. Part B) find the stopping distance.');
    assert.equal(z.hasOpts, false);
  });
});

// Input words that are Object.prototype keys must not reach Object's own properties.
test.describe('input words named like Object.prototype keys', () => {
  for (const w of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    test(w, () => {
      assert.doesNotThrow(() => QR.analyzeQuery(`a block ${w} slides down an incline`));
      assert.doesNotThrow(() => QR.surface(`a block ${w} slides down an incline`));
    });
  }
});

// b. analyzeQuery stays fast on long, repetitive input (no catastrophic regex backtracking).
// Each case runs in a child process so a runaway regex is killed instead of hanging the suite.
test.describe('target: analyzeQuery on 5,000-char input finishes in < 250 ms', () => {
  const LIMIT_MS = 250, KILL_MS = 5000;
  const gen = {
    '"1010…" (5,000 chars)': `'10'.repeat(2500)`,
    '5,000 digits': `(() => { let x = 1, s = ''; while (s.length < 5000) { x = (x * 1103515245 + 12345) % 2147483648; s += x % 10; } return s; })()`,
    'np.array([0.10,0.20,…]) (5,000 chars)': `(() => { let s = 'np.array(['; for (let i = 1; s.length < 4990; i++) s += (i / 10).toFixed(2) + ','; return s.slice(0, -1) + '])'; })()`,
    'repeated prose (5,000 chars)': `'the ball is thrown and the ball lands '.repeat(132).slice(0, 5000)`,
  };
  for (const [name, expr] of Object.entries(gen)) {
    test(name, () => {
      const script = `
        const QR = require(${JSON.stringify(L.ROUTER_JS)});
        const input = ${expr};
        QR.analyzeQuery('A 2.0 kg block slides down a 30 degree incline. Find a.');   // warm-up
        const t0 = performance.now();
        QR.analyzeQuery(input);
        process.stdout.write(JSON.stringify({ ms: performance.now() - t0, len: input.length }));`;
      const r = spawnSync(process.execPath, ['-e', script], { timeout: KILL_MS, killSignal: 'SIGKILL', encoding: 'utf8' });
      assert.ok(!r.signal, `analyzeQuery did not finish within ${KILL_MS / 1000} s (killed)`);
      assert.equal(r.status, 0, r.stderr);
      const { ms, len } = JSON.parse(r.stdout);
      assert.ok(len >= 4990 && len <= 5000, `generated ${len} chars`);
      assert.ok(ms < LIMIT_MS, `took ${ms.toFixed(0)} ms`);
    });
  }
});

// c. Danish words map to the right physics concepts (and substrings of unrelated words do not).
test.describe('target: Danish normalisation', () => {
  const lacks = (text, bad) => {
    const toks = allToks(text);
    for (const t of bad) assert.ok(!toks.includes(t), `"${text}" → [${toks.join(', ')}] contains ${t}`);
  };
  const covers = (text, english) => {
    const toks = wordToks(text), want = wordToks(english);
    assert.ok(want.length > 0);
    for (const t of want) assert.ok(toks.includes(t), `"${text}" → [${toks.join(', ')}] lacks ${t} (from "${english}")`);
  };

  test('udtrykket ("the expression") does not produce pressure', () => {
    lacks('Bestem udtrykket for farten.', [...wordToks('pressure'), 'ask_press']);
  });
  test('afledningen ("the derivative") does not produce wire', () => {
    lacks('Bestem afledningen af positionen.', [...wordToks('wire'), 'ph_wire']);
  });
  test('inertimomenter produces moment of inertia, not torque', () => {
    covers('inertimomenter', 'inertia');
    lacks('inertimomenter', [...wordToks('torque')]);
  });
  test('impulsbevarelse produces momentum and conservation', () => {
    covers('impulsbevarelse', 'momentum conservation');
  });
  test('masserne maps to mass', () => {
    covers('masserne', 'mass');
  });
  test('enatomig maps to monatomic', () => {
    covers('enatomig', 'monatomic');
  });
});

// d. English inflections of one word share a stem.
test.describe('target: English stemming', () => {
  const same = words => {
    const toks = words.map(w => wordToks(w).sort().join(' '));
    assert.ok(toks[0], `"${words[0]}" produced no word token`);
    assert.equal(new Set(toks).size, 1, words.map((w, i) => `${w} → ${toks[i]}`).join(', '));
  };
  test('force / forces', () => same(['force', 'forces']));
  test('accelerate / accelerates / acceleration', () => same(['accelerate', 'accelerates', 'acceleration']));
});

// e. Short, terse queries reach the router and land on the right solver.
test.describe('target: short queries', () => {
  const cases = [
    ['rms speed O2 300K', 'ktOut'],
    ['carnot eff 600K 300K', 'engOut'],
    ['two charges 3uC -5uC 20cm force', 'chgOut'],
  ];
  for (const [q, key] of cases) {
    test(`router core ranks ${key} in the top 3 for "${q}"`, () => {
      const got = top(q, 3);
      assert.ok(got.includes(key), `top 3: [${got.join(', ')}]`);
    });
  }

  // QRUI.isQuestion decides between the router and plain keyword search (01-search-nav-theme.js).
  // The rendered result list itself still needs a browser check.
  const QRUI = L.loadQRUI();
  for (const [q] of cases) {
    test(`QRUI.isQuestion sends "${q}" to the router`, () => {
      assert.equal(QRUI.isQuestion(q), true);
    });
  }
  for (const q of ['momentum', 'carnot', 'moment of inertia']) {
    test(`QRUI.isQuestion leaves the keyword search "${q}" alone`, () => {
      assert.equal(QRUI.isQuestion(q), false);
    });
  }
});

// f. Learned re-ranker (src/js/app/03-question-router-model.js, generated by tests/router/ml/train.js).
test.describe('learned re-ranker', () => {
  const MODEL = require('../../src/js/app/03-question-router-model.js');
  test('model classes are exactly the router sections', () => {
    assert.deepEqual([...MODEL.classes].sort(), [...keyset].sort());
  });
  test('model weights reference valid class indices', () => {
    const C = MODEL.classes.length, bad = [];
    for (const [f, row] of Object.entries(MODEL.weights))
      for (let i = 0; i < row.length; i += 2) if (!(row[i] >= 0 && row[i] < C)) bad.push(f);
    assert.deepEqual(bad, []);
  });
  test('model probabilities form a distribution', () => {
    const p = QR.modelProbs(MODEL, QR.mlFeatures('A 2 kg ball at 3 m/s hits a 1 kg ball at rest and they stick'));
    const s = [...p.values()].reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(s - 1) < 1e-6, `sum ${s}`);
  });
  test('router without the model still ranks (BM25-only fallback)', () => {
    const r = QR.makeFieldRouter(DOCS, { model: null })('carnot efficiency 600 K 300 K');
    assert.equal(r[0].key, 'engOut');
  });
});

// g. Ranking cases where a neighbouring solver used to win or nearly win.
test.describe('target: neighbouring solvers', () => {
  const order = [
    ['stacked boxes, number of forces -> stkOut before dgFbdOut', 'stkOut', 'dgFbdOut',
      'Three crates are placed on top of each other on a rough floor. The bottom crate is pushed by a force F and they move together. How many forces affect the top crate?'],
    ['two constant accelerations in turn -> graphOut before suvOut', 'graphOut', 'suvOut',
      'A trolley starts from rest and has an acceleration of 2.0 m/s^2 for 3.0 s. Then it has an acceleration of 0.50 m/s^2 for 4.0 s. The graph shows the acceleration as a function of time. How far has it moved?'],
    ['a list of launch speeds -> projFamOut before ipOut', 'projFamOut', 'ipOut',
      'The figure shows throws without air resistance. The initial speed is 14 m/s, 15 m/s or 16 m/s and the initial angles are 30 deg, 45 deg and 55 deg. Which throw hits the mark?'],
    ['one process with p, V, T given -> tpOut before flOut', 'tpOut', 'flOut',
      'A monatomic ideal gas of 1.2 mol at a pressure of 2.0 kPa is heated at constant pressure from 20 °C until its volume is 2.5 m^3. How much heat is added to the gas?'],
    ['putty strikes a pivoted rod -> rcOut before swgOut', 'rcOut', 'swgOut',
      'A uniform thin rod of mass M and length L pivoted at one end is struck at its free end by a putty ball of mass m and speed v that sticks to it. Find the angular velocity just after.'],
    ['rod held still by a sideways push -> tcbOut before rodOut', 'tcbOut', 'rodOut',
      'A uniform stick of mass 1.4 kg on a hinge is held at 25 deg from the vertical by a finger that pushes horizontally at the top end. How large is the force?'],
    ['no braking phase -> suvOut before abOut', 'suvOut', 'abOut',
      'A cart starts from rest and has an acceleration of 1.5 m/s^2 for 4.0 s. How far does it move?'],
    ['202506 Q16 cycle statements -> cycOut before pvbOut', 'cycOut', 'pvbOut',
      L.loadSuites(L.DEV_JSON).exams.find(x => x.id === '202506:Q16').text],
  ];
  for (const [name, first, second, q] of order) {
    test(name, () => {
      const keys = rank(q).map(r => r.key);
      assert.ok(keys.indexOf(first) >= 0 && keys.indexOf(first) < keys.indexOf(second), `top 4: [${keys.slice(0, 4).join(', ')}]`);
    });
  }
});
