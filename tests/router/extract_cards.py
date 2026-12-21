#!/usr/bin/env python3
"""
Extract question-router card documents from the built page (stdlib only).

Mirrors QRUI.build() in src/js/app/03-question-router.js: one document per
`.out-box[id]` inside a `.module .card` or `.diag-pane .card`, with the same
title / meta / ui / fields / mod / pane values the browser builds from the DOM.

The page is read as authored. Content that page scripts add at runtime
(populated <select> options, result grids inside output boxes) is absent.

The router's profile filter (`key in QR_PROFILES`) is applied by the JS side
(eval.js, router.test.js), so every section is written here, profiled or not.

Usage:
    python3 tests/router/extract_cards.py                 # JSON to stdout
    python3 tests/router/extract_cards.py -o cards.json
    python3 tests/router/extract_cards.py --html other.html
    python3 tests/router/extract_cards.py --out-ids       # every .out-box[id] inside a card
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_HTML = ROOT / "dist" / "DTU_10060_Physics_Exam_Toolkit.html"

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
        "meta", "param", "source", "track", "wbr"}
# Start tags that implicitly close an open element of the listed kinds.
IMPLIED_CLOSE = {"option": {"option"}, "optgroup": {"option", "optgroup"},
                 "li": {"li"}, "tr": {"tr", "td", "th"}, "td": {"td", "th"}, "th": {"td", "th"}}


# ---- Minimal DOM -------------------------------------------------------------------------------
class El:
    __slots__ = ("tag", "attrs", "children", "parent", "classes")

    def __init__(self, tag: str, attrs: dict[str, str], parent: "El | None"):
        self.tag = tag
        self.attrs = attrs
        self.children: list["El | str"] = []
        self.parent = parent
        self.classes = set((attrs.get("class") or "").split())

    def elements(self) -> list["El"]:
        return [c for c in self.children if isinstance(c, El)]

    def descendants(self):
        """Element descendants in document order (excluding self)."""
        stack = list(reversed(self.elements()))
        while stack:
            e = stack.pop()
            yield e
            stack.extend(reversed(e.elements()))

    def text(self) -> str:
        """textContent."""
        out: list[str] = []
        stack: list["El | str"] = [self]
        while stack:
            n = stack.pop()
            if isinstance(n, str):
                out.append(n)
            else:
                stack.extend(reversed(n.children))
        return "".join(out)

    def prev_el(self) -> "El | None":
        sib = self.parent.elements()
        i = next(k for k, e in enumerate(sib) if e is self)
        return sib[i - 1] if i > 0 else None

    def next_el(self) -> "El | None":
        sib = self.parent.elements()
        i = next(k for k, e in enumerate(sib) if e is self)
        return sib[i + 1] if i + 1 < len(sib) else None

    def closest(self, pred) -> "El | None":
        e = self
        while e is not None:
            if pred(e):
                return e
            e = e.parent
        return None


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = El("#document", {}, None)
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        closes = IMPLIED_CLOSE.get(tag)
        if closes and self.stack[-1].tag in closes:
            self.stack.pop()
        el = El(tag, {k: (v if v is not None else "") for k, v in attrs}, self.stack[-1])
        self.stack[-1].children.append(el)
        if tag not in VOID:
            self.stack.append(el)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID and self.stack[-1].tag == tag:
            self.stack.pop()

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def parse(html: str) -> El:
    b = TreeBuilder()
    b.feed(html)
    b.close()
    return b.root


# ---- Selectors used by QRUI --------------------------------------------------------------------
def txt(el: "El | None") -> str:
    return re.sub(r"\s+", " ", el.text() if el is not None else "").strip()


def is_out(e: El) -> bool:                      # '.out-box[id]'
    return "out-box" in e.classes and "id" in e.attrs


def is_head(e: El) -> bool:                     # QRUI HEAD selector
    st = e.attrs.get("style")
    return (("card-sub" in e.classes and st is not None)
            or e.tag in ("h3", "h4")
            or (st is not None and ("font-weight:700" in st or "font-weight: 700" in st)))


def has_class(cls):
    return lambda e: cls in e.classes


def q_all(el: El, pred) -> list[El]:
    return [d for d in el.descendants() if pred(d)]


def q_one(el: El, pred) -> "El | None":
    return next((d for d in el.descendants() if pred(d)), None)


def contains_out(e: El) -> bool:                # p.matches(OUTS) || p.querySelector(OUTS)
    return is_out(e) or q_one(e, is_out) is not None


def sections(card: El):
    outs = q_all(card, is_out)
    secs = []
    for i, out in enumerate(outs):
        c = out
        while c.parent is not card and len(q_all(c.parent, is_out)) == 1:
            c = c.parent
        els = [c]
        p = c.prev_el()
        while p is not None and not contains_out(p):
            els.insert(0, p)
            p = p.prev_el()
        if i == len(outs) - 1:
            n = c.next_el()
            while n is not None and not contains_out(n):
                els.append(n)
                n = n.next_el()
        head = next((h for h in ((e if is_head(e) else q_one(e, is_head)) for e in els) if h is not None), None)
        has_card_head = any("card-head" in e.classes or q_one(e, has_class("card-head")) for e in els)
        secs.append({"out": out, "els": els, "head": txt(head) if (not has_card_head and head is not None) else None})
    return secs


def card_sub_of(card: El) -> "El | None":       # card.querySelector('.card-head .card-sub')
    for d in card.descendants():
        if "card-sub" in d.classes and d.parent is not None and d.parent.closest(has_class("card-head")):
            return d
    return None


def find_cards(root: El) -> list[El]:              # '.module .card, .diag-pane .card'
    in_scope = lambda e: "module" in e.classes or "diag-pane" in e.classes
    return [e for e in root.descendants()
            if "card" in e.classes and e.parent is not None and e.parent.closest(in_scope)]


def out_ids(root: El) -> list[str]:
    """Every `.out-box[id]` inside a card, whether or not the router can build a section for it."""
    seen: dict[str, None] = {}
    for card in find_cards(root):
        for o in q_all(card, is_out):
            seen[o.attrs["id"]] = None
    return list(seen)


def build(root: El) -> list[dict]:
    is_module = has_class("module")
    is_pane = has_class("diag-pane")
    docs = []
    for card in find_cards(root):
        card_title = txt(q_one(card, has_class("card-title")))
        card_sub = txt(card_sub_of(card))
        secs = sections(card)
        if not card_title or not secs:
            continue
        mod = card.closest(is_module)
        pane = card.closest(is_pane)
        for s in secs:
            labels, ui_parts, fields = [], [], []
            if s["head"]:
                ui_parts.append(card_title)
            elif card_sub:
                labels.append(card_sub)
            for e in s["els"]:
                labels += [txt(x) for x in q_all(e, lambda d: d.tag == "label")]
                ui_parts += [txt(x) for x in q_all(e, lambda d: d.tag in ("option", "button"))]
                for fl in q_all(e, has_class("field")):
                    units = [txt(x) for x in q_all(fl, has_class("unit"))]
                    unit_sel_id = None
                    unit_opts = []
                    for row in q_all(fl, has_class("input-unit-row")):
                        for sel in q_all(row, lambda d: d.tag == "select"):
                            if unit_sel_id is None:
                                unit_sel_id = sel.attrs.get("id")
                            for o in q_all(sel, lambda d: d.tag == "option"):
                                t_opt = txt(o)
                                units.append(t_opt)
                                unit_opts.append({"value": o.attrs.get("value", t_opt), "label": t_opt})
                    ph = " ".join(x.attrs.get("placeholder", "") for x in
                                  q_all(fl, lambda d: d.tag == "input" and "placeholder" in d.attrs))
                    inp = q_one(fl, lambda d: d.tag == "input" and d.attrs.get("type", "text") != "checkbox")
                    sel_only = None if inp is not None else q_one(fl, lambda d: d.tag == "select")
                    ta = None if (inp is not None or sel_only is not None) else q_one(fl, lambda d: d.tag == "textarea")
                    ctrl = inp or sel_only or ta
                    ctrl_id = ctrl.attrs.get("id") if ctrl is not None else None
                    ctrl_type = (
                        inp.attrs.get("type", "text") if inp is not None
                        else ("select" if sel_only is not None else ("textarea" if ta is not None else None))
                    )
                    sel_opts = (
                        [{"value": o.attrs.get("value", txt(o)), "label": txt(o)}
                         for o in q_all(sel_only, lambda d: d.tag == "option")]
                        if sel_only is not None else []
                    )
                    st = fl.attrs.get("style", "")
                    hidden = "display:none" in st.replace(" ", "").lower()
                    default_val = inp.attrs.get("value") if (inp is not None and "value" in inp.attrs) else None
                    fields.append({
                        "id": ctrl_id,
                        "type": ctrl_type,
                        "label": txt(q_one(fl, lambda d: d.tag == "label")),
                        "units": units,
                        "unitSelectId": unit_sel_id,
                        "unitOptions": unit_opts,
                        "selectOptions": sel_opts,
                        "ph": ph,
                        "hidden": hidden,
                        "defaultVal": default_val,
                    })
            docs.append({
                "key": s["out"].attrs["id"],
                "cardKey": secs[0]["out"].attrs["id"],
                "sub": bool(s["head"]),
                "title": s["head"] or card_title,
                "cardTitle": card_title,
                "meta": " ".join(labels),
                "ui": " ".join(ui_parts),
                "fields": fields,
                "mod": mod.attrs.get("id") if mod else None,
                "pane": pane.attrs.get("id") if pane else None,
            })
    return docs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--html", type=Path, default=DEFAULT_HTML, help="built page (default: dist/…Toolkit.html)")
    ap.add_argument("-o", "--output", type=Path, help="write JSON here instead of stdout")
    ap.add_argument("--out-ids", action="store_true",
                    help="write the ids of all .out-box[id] elements inside cards instead of card docs")
    args = ap.parse_args()
    if not args.html.is_file():
        print(f"[extract_cards] {args.html} is missing; run `python3 build.py` first.", file=sys.stderr)
        return 2
    root = parse(args.html.read_text(encoding="utf-8"))
    docs = out_ids(root) if args.out_ids else build(root)
    out = json.dumps(docs, ensure_ascii=False, indent=1)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(out + "\n", encoding="utf-8")
        print(f"[extract_cards] {len(docs)} {'ids' if args.out_ids else 'sections'} → {args.output}", file=sys.stderr)
    else:
        sys.stdout.reconfigure(encoding="utf-8")  # Windows defaults to cp1252
        sys.stdout.write(out + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
