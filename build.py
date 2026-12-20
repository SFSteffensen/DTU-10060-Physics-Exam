#!/usr/bin/env python3
"""
Zero-dependency builder for the DTU 10060 Physics Offline Exam Toolkit.

Assembles modular CSS, HTML, and JavaScript files under `src/` into a single
100% offline, self-contained HTML file at `dist/DTU_10060_Physics_Exam_Toolkit.html`.

Usage:
    python3 build.py            # Build once
    python3 build.py --watch    # Rebuild automatically on changes in src/
    python3 build.py --check    # Build + run offline guard & JS syntax checks
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DEFAULT_OUT = ROOT / "dist" / "DTU_10060_Physics_Exam_Toolkit.html"

JS_STAGE_DIRS = [
    SRC / "vendor" / "katex",
    SRC / "js" / "core",
    SRC / "js" / "modules",
    SRC / "js" / "exams",
    SRC / "js" / "diagrams",
    SRC / "js" / "app",
]

EXTERNAL_REF_RE = re.compile(
    r"""(?:(?:src|href)\s*=\s*["']https?://|@import\s+(?:url\()?\s*["']?https?://|\bfetch\s*\(\s*["']https?://)""",
    re.IGNORECASE,
)


def read_utf8(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def join_dir(directory: Path, pattern: str) -> str:
    if not directory.is_dir():
        raise FileNotFoundError(f"Expected directory not found: {directory}")
    files = sorted(directory.glob(pattern))
    return "".join(read_utf8(f) for f in files)


def build(out_path: Path = DEFAULT_OUT) -> tuple[str, int]:
    template = read_utf8(SRC / "index.template.html")

    vendor_css_dir = SRC / "vendor" / "katex"
    vendor_styles = join_dir(vendor_css_dir, "*.css") if vendor_css_dir.is_dir() else ""
    styles = vendor_styles + join_dir(SRC / "styles", "*.css")
    topbar = read_utf8(SRC / "html" / "layout" / "topbar.html")
    sidebar = read_utf8(SRC / "html" / "layout" / "sidebar.html")
    drawer = read_utf8(SRC / "html" / "layout" / "drawer.html")

    diagram_panes = join_dir(SRC / "html" / "diagrams", "*.html")
    modules_html = join_dir(SRC / "html" / "modules", "*.html").replace(
        "{{DIAGRAM_PANES}}", diagram_panes
    )

    scripts_parts: list[str] = []
    file_count = 4  # template + topbar + sidebar + drawer
    if vendor_css_dir.is_dir():
        file_count += len(list(vendor_css_dir.glob("*.css")))
    file_count += len(list((SRC / "styles").glob("*.css")))
    file_count += len(list((SRC / "html" / "modules").glob("*.html")))
    file_count += len(list((SRC / "html" / "diagrams").glob("*.html")))

    for stage_dir in JS_STAGE_DIRS:
        js_files = sorted(stage_dir.glob("*.js"))
        file_count += len(js_files)
        for js_file in js_files:
            scripts_parts.append(read_utf8(js_file))
    scripts = "".join(scripts_parts)

    html = (
        template.replace("{{STYLES}}", styles)
        .replace("{{TOPBAR}}", topbar)
        .replace("{{SIDEBAR}}", sidebar)
        .replace("{{MODULES}}", modules_html)
        .replace("{{DRAWER}}", drawer)
        .replace("{{SCRIPTS}}", scripts)
    )

    leftover = re.findall(r"\{\{[A-Z_]+\}\}", html)
    if leftover:
        raise ValueError(f"Unresolved template placeholders: {leftover}")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding="utf-8")
    return html, file_count


def run_checks(html: str) -> bool:
    ok = True

    # 1. Offline guard check
    ext_hits = EXTERNAL_REF_RE.findall(html)
    if ext_hits:
        print(f"[FAIL] External URL reference(s) found: {ext_hits}", file=sys.stderr)
        ok = False
    else:
        print("[OK]   Offline guard passed (zero external CDN/network references).")

    # 2. JavaScript syntax check via node (if available)
    node_bin = shutil.which("node")
    if node_bin:
        scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.DOTALL)
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".js", encoding="utf-8", delete=False
        ) as tmp:
            tmp.write("\n".join(scripts))
            tmp_path = Path(tmp.name)
        try:
            proc = subprocess.run(
                [node_bin, "--check", str(tmp_path)],
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                print("[FAIL] Node JS syntax check failed:", file=sys.stderr)
                print(proc.stderr, file=sys.stderr)
                ok = False
            else:
                print("[OK]   JavaScript syntax check passed (node --check).")
        finally:
            tmp_path.unlink(missing_ok=True)
    else:
        print("[SKIP] Node.js not found — skipped JS syntax check.")

    return ok


def snapshot_mtimes() -> dict[Path, int]:
    return {
        p: p.stat().st_mtime_ns
        for p in SRC.rglob("*")
        if p.is_file()
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build the single-file offline DTU 10060 Physics Exam Toolkit."
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=DEFAULT_OUT,
        help=f"Output HTML path (default: {DEFAULT_OUT.relative_to(ROOT)})",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Run offline guard and JS syntax checks after building.",
    )
    parser.add_argument(
        "--watch",
        action="store_true",
        help="Watch src/ and rebuild automatically when files change.",
    )
    args = parser.parse_args()

    def do_build() -> bool:
        t0 = time.perf_counter()
        html, n_files = build(args.output)
        dt_ms = (time.perf_counter() - t0) * 1000
        size_kb = len(html.encode("utf-8")) / 1024
        rel_out = args.output
        try:
            rel_out = args.output.resolve().relative_to(ROOT)
        except ValueError:
            pass
        print(f"[BUILD] {rel_out} ({size_kb:.1f} KiB from {n_files} source files in {dt_ms:.0f} ms)")
        if args.check:
            return run_checks(html)
        return True

    if not do_build():
        return 1

    if args.watch:
        print("[WATCH] Watching src/ for changes (Ctrl+C to stop)...")
        prev = snapshot_mtimes()
        try:
            while True:
                time.sleep(0.4)
                curr = snapshot_mtimes()
                if curr != prev:
                    changed = [
                        str(p.relative_to(ROOT))
                        for p in set(curr) | set(prev)
                        if curr.get(p) != prev.get(p)
                    ]
                    print(f"[CHANGE] {', '.join(sorted(changed))}")
                    try:
                        do_build()
                    except Exception as exc:
                        print(f"[ERROR] {exc}", file=sys.stderr)
                    prev = curr
        except KeyboardInterrupt:
            print("\n[WATCH] Stopped.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
