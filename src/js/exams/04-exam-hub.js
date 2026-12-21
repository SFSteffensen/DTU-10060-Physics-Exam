let currentExamSet = '2025';
let currentExamCat = 'all';

const EXAM_SETS = {
  '2025':      { arr: () => EXAM_2025,       name: 'EXAM_2025',       prefix: 'Q' },
  '202506':    { arr: () => EXAM_202506,     name: 'EXAM_202506',     prefix: 'Q' },
  '2025train': { arr: () => EXAM_2025_TRAIN, name: 'EXAM_2025_TRAIN', prefix: 'Q' },
  '2024':      { arr: () => EXAM_QS,         name: 'EXAM_QS',         prefix: 'Q' },
  '202405':    { arr: () => EXAM_202405,     name: 'EXAM_202405',     prefix: 'Q' },
  'patterns':  { arr: () => EXAM_PATTERNS,   name: 'EXAM_PATTERNS',   prefix: 'Pattern ' }
};

function getActiveExamMeta() {
  return EXAM_SETS[currentExamSet] || EXAM_SETS.patterns;
}

function getActiveExamArray() {
  return getActiveExamMeta().arr();
}

// "Open in Calculator": open the card that owns outId, fill in the question's numbers, run it.
// A question that states its own g sets the global selector; the next question gives the user's choice back
let examPrevG = null;
function loadCard(outId, values = {}, calc) {
  const G = $('globalG');
  if ('globalG' in values) examPrevG = examPrevG || { old: G.value, set: values.globalG };
  else if (examPrevG) {
    if (G.value === examPrevG.set) { G.value = examPrevG.old; G.dispatchEvent(new Event('change')); }
    examPrevG = null;
  }
  const out = $(outId);
  const pane = out.closest('.diag-pane');
  if (pane) openDiagram(pane.id);
  else switchMod(out.closest('.module').id);
  const set = (id, v) => { $(id)[typeof v === 'boolean' ? 'checked' : 'value'] = v; };
  // Selects first: their change handlers show (and sometimes pre-fill) the dependent fields.
  Object.entries(values).forEach(([id, v]) => {
    if ($(id).tagName !== 'SELECT') return;
    set(id, v);
    $(id).dispatchEvent(new Event('change'));
  });
  Object.entries(values).forEach(([id, v]) => set(id, v));
  if (calc) calc();
  else setOut(outId, '');
  out.scrollIntoView({ block: 'center' });
}

function renderExam(filter = currentExamCat) {
  currentExamCat = filter;
  const meta = getActiveExamMeta();
  const arr = meta.arr();
  const list = filter === 'all' ? arr : arr.filter(x => x.cat === filter);
  if (!list.length) {
    $('examList').innerHTML = '<div class="exam-q" style="color:var(--ink-muted); font-size:13px">No questions in this category for the selected exam set.</div>';
    return;
  }
  $('examList').innerHTML = list.map(q => {
    const origIdx = arr.indexOf(q);
    return `
    <div class="exam-q">
      <div class="exam-q-head">
        <strong>${meta.prefix}${q.q}. ${q.title}</strong>
        <span class="exam-ans">${q.ans}</span>
      </div>
      <div style="font-size:13px; color:var(--ink-2); margin-bottom:6px">${q.steps}</div>
      ${q.trap ? `<div class="callout trap" style="padding:7px 10px; margin:6px 0; font-size:12.5px"><strong>Exam Trap:</strong> ${q.trap}</div>` : ''}
      <button class="btn btn-sm" onclick="${meta.name}[${origIdx}].load()">Open in Calculator →</button>
    </div>`;
  }).join('');
  renderMath($('examList'));
}

function switchExamSet(set, btn) {
  currentExamSet = set;
  document.querySelectorAll('#examSetTabs .subtab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderExam(currentExamCat);
}

function filterExam(cat, btn) {
  document.querySelectorAll('#examFilterRow .pill-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderExam(cat);
}

// ---------- NAVIGATION, GLOBAL SEARCH & THEME ----------

