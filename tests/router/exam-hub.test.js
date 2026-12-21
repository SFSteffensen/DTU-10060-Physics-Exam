'use strict';
// Every Exam Hub "Open in Calculator" button must only touch ids, select options and functions
// that exist: node --test tests/router/exam-hub.test.js (needs a built dist/ page).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = process.env.ROUTER_HTML || path.join(ROOT, 'dist', 'DTU_10060_Physics_Exam_Toolkit.html');
const JS = path.join(ROOT, 'src', 'js');
const read = f => fs.readFileSync(f, 'utf8');

// Static markup only: inlined scripts and styles would otherwise contribute false ids.
const page = read(HTML).replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
const tags = new Map([...page.matchAll(/<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"/g)].map(m => [m[2], m[1].toUpperCase()]));
const options = new Map([...page.matchAll(/<select\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)]
  .map(m => [m[1], [...m[2].matchAll(/<option\b[^>]*?\svalue="([^"]*)"/g)].map(o => o[1])]));

function element(id) {
  assert.ok(tags.has(id), `no element with id "${id}" in the built page`);
  let value = '';
  return {
    tagName: tags.get(id),
    get value() { return value; },
    set value(v) {
      if (options.has(id)) assert.ok(options.get(id).includes(String(v)), `select #${id} has no option "${v}"`);
      value = v;
    },
    closest: sel => (sel === '.diag-pane' ? null : { id: 'mod-x' }),
    dispatchEvent() {},
    scrollIntoView() {},
  };
}

// Stubs for every function in src/js: a load() calling anything else throws a ReferenceError.
const context = { Event: class {}, PHYS: { g: 9.82 } };
for (const file of fs.readdirSync(JS, { recursive: true }).filter(f => f.endsWith('.js'))) {
  for (const m of read(path.join(JS, file)).matchAll(/^(?:async )?function (\w+)/gm)) context[m[1]] = () => {};
}
context.$ = element;
vm.createContext(context);
const exams = path.join(JS, 'exams');
const source = fs.readdirSync(exams).sort().map(f => read(path.join(exams, f))).join('\n');
vm.runInContext(source + '\n;globalThis.SETS = EXAM_SETS;', context);

for (const [set, meta] of Object.entries(context.SETS)) {
  test(`exam set ${set}: every load() matches the built page`, () => {
    for (const q of meta.arr()) {
      assert.doesNotThrow(() => q.load(), `${meta.name} Q${q.q}`);
    }
  });
}
