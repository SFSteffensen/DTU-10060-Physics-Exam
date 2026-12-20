# AGENTS.md — DTU 10060 Physics Exam Toolkit

This repository contains the modular source code and zero-dependency builder for an offline, single-file interactive exam toolkit and study reference for **DTU 10060 (and 10063) Physics**, alongside source lecture slides and past exam PDFs.

---

## 1. Repository Layout

- `build.py` — Zero-dependency Python 3 script that assembles `src/` into a single self-contained offline HTML file at `dist/DTU_10060_Physics_Exam_Toolkit.html`.
- `dist/` — **Gitignored** build output (`dist/DTU_10060_Physics_Exam_Toolkit.html`). Never commit compiled files in `dist/`.
- `src/` — Modular source files (edit these!):
  - `src/index.template.html` — Document shell (`<head>`, `<style>`, layout placeholders, `<script>`).
  - `src/styles/` — Split CSS (`01-theme.css`, `02-layout.css`, `03-components.css`, `04-diagrams.css`).
  - `src/html/layout/` — Shared shell chrome (`topbar.html`, `sidebar.html`, `drawer.html`).
  - `src/html/modules/` — One HTML file per physics module (`00-overview.html`, `00b-diagrams.html`, `01-kinematics.html` … `12-exam.html`).
  - `src/html/diagrams/` — One HTML file per Visual Diagram Studio pane (`01-elec.html` … `11-efield.html`).
  - `src/js/core/` — Physical constants, helpers, and canvas plotting (`01-constants-helpers.js`, `02-canvas-plot.js`).
  - `src/js/modules/` — One JS solver file per module (`00-overview.js` … `11-mag.js`, `11b-em-extras.js`).
  - `src/js/exams/` — Past exam datasets & hub (`01-exam-2024.js`, `02-exam-2025.js`, `03-exam-patterns.js`, `04-exam-hub.js`).
  - `src/js/diagrams/` — Diagram engine (`00-engine.js`) + one JS file per sketchpad (`01-elec.js` … `11-efield.js`).
  - `src/js/app/` — Global search/navigation/theme (`01-search-nav-theme.js`) and `DOMContentLoaded` startup (`02-init.js`).
- `Slides/` — **Read-only** reference material (Spring mechanics L1–L13, Autumn thermo/gravitation/EM E00–E13, and `202412 - Exam.pdf`).
  - **Never modify, rename, or delete files in `Slides/`** unless explicitly requested.

### How `build.py` Discovers Files

`build.py` concatenates files in sorted filename order within each folder (`01-...`, `02-...`, etc.) in these JS stages:
`core` → `modules` → `exams` → `diagrams` → `app`.

Adding a new module, diagram pane, or exam dataset does **not** require editing `build.py` — just give the new file a numbered filename in the right folder, wire its sidebar button / search entry / init call if needed, and rebuild.

---

## 2. Non-Negotiable Technical Constraints

1. **100% Offline, Zero External Dependencies**
   - The compiled bundle in `dist/DTU_10060_Physics_Exam_Toolkit.html` is designed for an exam environment with **no internet access** and must open cleanly from `file://`.
   - **Never** add external CDNs, remote `<script>` / `<link>` tags, web fonts, MathJax/KaTeX CDN imports, or network `fetch()` calls.
   - Keep `build.py` 100% Python 3 standard library (no `pip install` or `npm install`).
2. **Edit `src/`, Never `dist/`**
   - Always make changes in `src/` and regenerate `dist/DTU_10060_Physics_Exam_Toolkit.html` with `python3 build.py`.
3. **Light & Dark Theme Compatibility**
   - Always use the existing CSS custom properties (`--bg`, `--surface`, `--ink`, `--accent`, `--ok`, `--warn`, `--err`, `--canvas-bg`, etc.) and `getCanvasColors()` for `<canvas>` rendering so both `data-theme="light"` and `data-theme="dark"` remain legible.
4. **Reuse Existing Helpers & Conventions**
   - Use the shared utilities from `src/js/core/`: `$()`, `num()`, `isNum()`, `fmt()`, `formatDTU()`, `evalMath()`, `resGrid()`, `setOut()`, `clearInputs()`, `drawPlot()`, `getCanvasColors()`, `renderMath()`, and `tex()`.
   - Pre-compute sensible defaults inside `src/js/app/02-init.js` (`DOMContentLoaded`) so every calculator displays valid live output on load.
   - When adding a new module, solver, or formula card, add its sidebar button in `src/html/layout/sidebar.html` and search entry in `src/js/app/01-search-nav-theme.js`.
5. **Render Math with Bundled Offline KaTeX**
   - KaTeX (`src/vendor/katex/`) is bundled 100% offline with inlined WOFF2 fonts — **never** load KaTeX/MathJax from a CDN.
   - **Wherever mathematical formulas, equations, or math symbols are displayed in HTML or JS outputs** (formula cards `.f-eq`, notes `.f-note`, callouts `.callout`, card subtitles `.card-sub`, form `<label>`s, Exam Hub worked solutions, and solver `resGrid` labels/symbolic formulas), format them with KaTeX delimiters (`$...$` inline, `$$...$$` display).
   - `renderMath(document.body)` runs on `DOMContentLoaded`, `setOut()` automatically calls `renderMath(el)` when output contains math delimiters, and `renderExam()` calls `renderMath($('examList'))`. Any other dynamically injected HTML containing math must call `renderMath(container)`.
   - Keep numeric result readouts and units (e.g. `${fmt(v)} m/s`) cleanly readable outside `$...$`, and leave `<canvas>` text (`drawPlot` / `ctx.fillText`) and `<input>`/`<option>`/`<code>` syntax hints as plain text.
   - **Escaping rules:** In HTML, never put raw `<`, `>`, or `&` inside `$...$` (use `\lt`, `\gt`, `\le`, `\ge`). In JS strings/template literals, double every LaTeX backslash (`\\frac`, `\\sqrt`, `\\theta`, `\\Delta`) and never place `$` directly before `${...}`.

---

## 3. Physics & DTU 10060 Standards

1. **Verify Against `Slides/`**
   - Treat the PDFs/PPTX in `Slides/` (especially `Slides/202412 - Exam.pdf` and the relevant lecture slides) as the authoritative source for course definitions, sign conventions, and notation.
   - Read them through a cheap subagent, not directly — see [§6](#6-reading-pdfs--binary-files-via-subagents).
2. **Independent Numerical Verification**
   - Before adding or modifying a physics solver or worked exam solution, independently check the math and edge cases (e.g., with `python3` or `node`) to ensure formulas, signs, and units are exact.
3. **Constants & Gravity (`g`)**
   - Pull physical constants from `PHYS`. Respect the `#globalG` selector wherever gravitational acceleration `g` is used (DTU commonly uses `9.82 m/s²` in Denmark or `9.81 m/s²` depending on the problem).
4. **DTU Uncertainty Rounding**
   - Use `formatDTU(val, unc)` for uncertainty-formatted outputs (2 significant digits on uncertainty when the leading digit is 1, 2, or 3; 1 significant digit otherwise; value rounded to the same decimal place).
5. **Defensive Input Handling**
   - Label units clearly on every input and output.
   - Guard against blank inputs, `NaN`, division by zero, negative square roots, and non-physical regimes with clear inline messages rather than uncaught exceptions or `NaN` displays.

---

## 4. Verification Checklist (Before Finishing Any Edit)

After editing files in `src/`:

1. **Build + Automated Checks** (offline URL guard + `node --check` JS syntax validation):
   ```bash
   python3 build.py --check
   ```
2. **Physics Spot-Check**: Verify modified formulas/solvers with an independent `python3` calculation on at least one realistic DTU exam test case (including edge cases).
3. **Runtime Smoke Check**: Open `dist/DTU_10060_Physics_Exam_Toolkit.html` in a browser (via `file://`) and verify modified UI/canvas elements render cleanly in both light and dark themes with zero console errors.

---

## 5. Git & Team Collaboration Hygiene

- Work on a short-lived feature branch per module or task (e.g., `fix/lenz-canvas`, `feat/exam-2026`) and merge via pull requests to minimize conflicts.
- Keep commits focused and scoped to the relevant `src/` files.
- Never commit `dist/`, temporary check scripts, browser dumps, or unrelated scratch files.
- Never rewrite history or force-push to `main` unless explicitly instructed.

---

## 6. Reading PDFs & Binary Files via Subagents

PDFs, PPTX, images, and other binary files (everything in `Slides/`, exam PDFs, screenshots) are large and expensive to load into the main agent's context. **Do not read them directly in the main agent.**

1. **Spawn a cheap subagent** — use **Claude Haiku 5.5** (`claude-haiku-5-5`), or the cheapest model your harness offers — for every PDF/binary read. One subagent per file (or small group of related files); run independent reads in parallel.
2. **Give it a focused question**, not "summarize this file" — e.g. *"In `Slides/202412 - Exam.pdf`, extract Q7 verbatim with all given values, units, and answer options."*
3. **The subagent must return what it found to the main agent**, as plain text:
   - The extracted content (problem statements, formulas, definitions, numeric values with units) — **verbatim** where wording, notation, or sign conventions matter.
   - The source for each item: file path + page/slide number.
   - Anything unreadable, ambiguous, or not found, stated explicitly — never guessed.
4. **The main agent works only from that report.** It does the reasoning, physics verification (§3.2), and code edits; it re-spawns a subagent if it needs more detail instead of opening the file itself.
