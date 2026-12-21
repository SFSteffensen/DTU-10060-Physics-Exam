# Question router tests

Tests and evaluation for `src/js/app/03-question-router.js`. Python 3 and Node.js standard library only.

## Running

```bash
python3 build.py --test                 # build, --check, then node --test tests/router/
node --test tests/router/               # tests only (needs an up-to-date dist/ page)
node tests/router/eval.js               # accuracy per suite on data/dev.json
```

`eval.js` flags:

| Flag | Effect |
|---|---|
| `--data <file>` | Questions to score (default `data/dev.json`). Shape `{suite: [...]}` or `{"items": [...]}`. |
| `--cards <file>` | Card docs from a file instead of running `extract_cards.py`. |
| `--misses` | List every question whose target is not ranked first. |
| `--json <out>` | Write the metrics as JSON. |
| `--compare <baseline.json>` | Print per-suite deltas against an earlier `--json` output. |

Each suite reports n, top-1/3/5, MRR, and 95% Wilson intervals on top-1 and top-3. A question scores at the rank of its best-placed target among results with a score above zero, the list the UI shows.

## Files

- `extract_cards.py` builds the router's card documents from `dist/DTU_10060_Physics_Exam_Toolkit.html` with the same logic as `QRUI.build()`, so new cards are picked up on the next build. `--out-ids` lists every `.out-box[id]` inside a card instead. Content that page scripts add at runtime (filled-in `<select>` options, result grids) is not in the built HTML, so `ucOut` and `moiOut` have a slightly shorter `ui` field than in the browser. Ranking on dev data is identical either way.
- `router.test.js` covers profile/metadata coverage, a regression floor against `baseline.dev.json`, and behaviour that once failed (grouped under `target:`): single-line answer options, linear-time analysis of 5,000-char pastes, Danish stemming and compounds, English stemming, and short-query routing. Set `ROUTER_CARDS=<file>` to test against saved card docs, such as a browser export of `QRUI.targets()`.
- `adversarial.test.js` holds questions and inputs that once gave a wrong number without a warning; `hub-values.test.js` runs the Exam Hub buttons with the real solvers and compares the shown number with the official answer.
- `baseline.dev.json` holds the dev metrics the regression floor compares against: top-3 may drop at most 2 points and MRR at most 0.02 per suite. After a deliberate improvement, refresh it with `node tests/router/eval.js --json tests/router/baseline.dev.json` and commit it with the change.

## Dev and test data

`data/dev.json` holds questions that were used while tuning the router. Use it freely for development, `--misses` and the regression floor; its scores are optimistic.

`data/test.json` is the frozen test set: 96 questions (54 exam-style, 15 copied from PDF with broken lines and symbols, 10 pasted on one line, 17 short typed queries; 52 English, 44 Danish) covering 107 of the 117 cards. It was written blind from card titles and input labels, and its labels were checked against the card UIs and solver code by someone who never ran the router. Run it only for final reporting, never while tuning profiles, weights or rules, and never look at its misses to fix them. Once a test question has informed a change, move it to `dev.json`.

```bash
node tests/router/eval.js --data tests/router/data/test.json
```

| Run | top-1 | top-3 | top-5 | MRR |
|---|---|---|---|---|
| `00c010f` (before the test suite) | 75.0% [65.5, 82.6] | 89.6% [81.9, 94.2] | 93.8% | 0.832 |
| Router fixes (this suite's first commit) | 76.0% [66.6, 83.5] | 91.7% [84.4, 95.7] | 94.8% | 0.846 |

These Node runs keep line breaks and rank every input. In the page, a pasted question loses its line breaks, and short input goes to keyword search unless it looks like a physics problem.

## How the search box decides

`QRUI.isQuestion` sends input to the router when it has at least 7 words, or at least 2 words and `QR.looksLikeProblem` sees a number with a unit or two different physics concepts. Everything else goes to keyword search, and the router takes over when keyword search finds nothing. Input is analysed up to `QR.MAX_CHARS` (4,000) characters, 150 ms after the last keystroke.

## Adding questions

Add an item to a suite in `data/dev.json` (or a new suite array):

```json
{"set": "202412", "id": "202412:Q7", "text": "<full question, options included>", "targets": ["ktOut"]}
```

`targets` are `.out-box` ids of the solvers that answer the question; any of them counts as a hit. The coverage test fails if a target is not a card on the page. Re-run `eval.js --compare tests/router/baseline.dev.json`, then refresh the baseline so the floor includes the new items.
