let currentExamSet = '2025';
let currentExamCat = 'all';

function getActiveExamArray() {
  if (currentExamSet === '2025') return EXAM_2025;
  if (currentExamSet === '2024') return EXAM_QS;
  return EXAM_PATTERNS;
}

function renderExam(filter = currentExamCat) {
  currentExamCat = filter;
  const arr = getActiveExamArray();
  const list = filter === 'all' ? arr : arr.filter(x => x.cat === filter);
  const arrName = currentExamSet === '2025' ? 'EXAM_2025' : currentExamSet === '2024' ? 'EXAM_QS' : 'EXAM_PATTERNS';
  const prefix = currentExamSet === 'patterns' ? 'Pattern ' : 'Q';
  $('examList').innerHTML = list.map(q => {
    const origIdx = arr.indexOf(q);
    return `
    <div class="exam-q">
      <div class="exam-q-head">
        <strong>${prefix}${q.q}. ${q.title}</strong>
        <span class="exam-ans">${q.ans}</span>
      </div>
      <div style="font-size:13px; color:var(--ink-2); margin-bottom:6px">${q.steps}</div>
      ${q.trap ? `<div class="callout trap" style="padding:7px 10px; margin:6px 0; font-size:12.5px"><strong>Exam Trap:</strong> ${q.trap}</div>` : ''}
      <button class="btn btn-sm" onclick="${arrName}[${origIdx}].load()">Open in Calculator →</button>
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

