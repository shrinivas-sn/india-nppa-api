"""
Coordinate-based PyMuPDF parser for NPPA Therapeutic Category Wise Ceiling Price PDFs.

Each table page (pages 2..N of the slide-sized 1152x648 pt PDFs) contains drawn
cell rectangles (`re` items in `page.get_drawings()`). Reading `pdftotext` stream
order scrambles rows and drops serial numbers; extracting words/spans inside each
outer cell rectangle reconstructs every row with 100% column and serial fidelity.
"""

import json
import re
import sys
import pymupdf


def parse_pdf_date(raw_date):
    """Convert PDF metadata date like D:20260506150602+05'30' to ISO-8601."""
    if not raw_date:
        return None
    m = re.match(
        r"^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})([+-]\d{2})'(\d{2})'?$",
        raw_date.strip(),
    )
    if m:
        y, mo, d, h, mi, s, tzh, tzm = m.groups()
        return f"{y}-{mo}-{d}T{h}:{mi}:{s}{tzh}:{tzm}"
    m_z = re.match(r"^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z?$", raw_date.strip())
    if m_z:
        y, mo, d, h, mi, s = m_z.groups()
        return f"{y}-{mo}-{d}T{h}:{mi}:{s}Z"
    return raw_date.strip()


def get_row_boxes(page):
    """Extract outer table cell rectangles grouped into visual rows by y0."""
    rects = []
    for d in page.get_drawings():
        for item in d["items"]:
            if item[0] == "re":
                r = item[1]
                # Exclude full-slide backgrounds (>=1100pt wide) and tiny glyph artifacts
                if 20 < r.width < 1100 and 10 < r.height < 600:
                    rects.append((round(r.x0, 2), round(r.y0, 2), round(r.x1, 2), round(r.y1, 2)))

    # Keep only outer cell rectangles (drop inner padding/header boxes strictly inside a larger cell)
    outer = []
    for r in rects:
        contained = False
        r_area = (r[2] - r[0]) * (r[3] - r[1])
        for o in rects:
            if o == r:
                continue
            if o[0] <= r[0] + 0.5 and o[1] <= r[1] + 0.5 and o[2] >= r[2] - 0.5 and o[3] >= r[3] - 0.5:
                o_area = (o[2] - o[0]) * (o[3] - o[1])
                if o_area > r_area + 1.0:
                    contained = True
                    break
        if not contained:
            outer.append(r)

    outer = sorted(set(outer), key=lambda r: (r[1], r[0]))
    rows = []
    for r in outer:
        if not rows or abs(r[1] - rows[-1][0][1]) > 2.5:
            rows.append([r])
        else:
            rows[-1].append(r)
    return rows


def join_visual_lines(lines):
    """Join wrapped lines inside a cell without inserting spaces inside mid-word wraps."""
    if not lines:
        return ""
    out = lines[0]
    for nxt in lines[1:]:
        if not out:
            out = nxt
        elif out.endswith((" ", "/", "-", "(", "+")) or nxt.startswith((" ", ")", "+")):
            out += nxt
        elif out[-1].isalpha() and nxt[0].islower():
            # Mid-word wrap (e.g. "TenofovirDisproxilFum" + "arate")
            out += nxt
        else:
            out += " " + nxt
    return re.sub(r"\s+", " ", out).strip()


def extract_cell_spans(page_dict, rect):
    """Extract and join text spans whose centers fall inside the cell rectangle."""
    x0, y0, x1, y1 = rect
    spans = []
    for b in page_dict.get("blocks", []):
        if b.get("type") != 0:
            continue
        for ln in b.get("lines", []):
            for sp in ln.get("spans", []):
                sx0, sy0, sx1, sy1 = sp["bbox"]
                cx = (sx0 + sx1) / 2
                cy = (sy0 + sy1) / 2
                if x0 - 1.5 <= cx <= x1 + 1.5 and y0 - 1.5 <= cy <= y1 + 1.5:
                    spans.append((sy0, sx0, sp["text"]))
    if not spans:
        return ""

    spans.sort(key=lambda s: (s[0], s[1]))
    lines = []
    cur = [spans[0]]
    cur_y = spans[0][0]
    for s in spans[1:]:
        if abs(s[0] - cur_y) <= 5.0:
            cur.append(s)
        else:
            cur.sort(key=lambda x: x[1])
            lines.append("".join(x[2] for x in cur))
            cur = [s]
            cur_y = s[0]
    cur.sort(key=lambda x: x[1])
    lines.append("".join(x[2] for x in cur))
    return join_visual_lines(lines)


def is_header_row(cells):
    c_left = f"{cells[0]} {cells[1]}".lower()
    c_right = f"{cells[3]} {cells[4]}".lower()
    return ("s.no" in c_left or "s. no" in c_left or "formulation" in c_left) and (
        "ceiling price" in c_right or "unit" in c_right
    )


def parse_pdf(pdf_path):
    """Parse an NPPA category ceiling price PDF into structured raw rows + metadata."""
    doc = pymupdf.open(pdf_path)
    cover_text = re.sub(r"\s+", " ", doc[0].get_text()).strip() if len(doc) > 0 else ""

    rows = []
    as_on_candidates = []
    footnotes = []
    seen_footnotes = set()
    skipped_rows = []

    for pno in range(2, len(doc) + 1):
        page = doc[pno - 1]
        pdict = page.get_text("dict")
        row_groups = get_row_boxes(page)
        max_table_y = max((r[3] for rg in row_groups for r in rg), default=0)

        for b in pdict.get("blocks", []):
            if b.get("type") != 0:
                continue
            for ln in b.get("lines", []):
                if ln["bbox"][1] > max_table_y + 2:
                    txt = re.sub(r"\s+", " ", "".join(sp["text"] for sp in ln["spans"])).strip()
                    if not txt:
                        continue
                    if re.search(r"as\s+on\s+", txt, re.I):
                        as_on_candidates.append(txt)
                    if txt not in seen_footnotes and not re.search(r"^www\.nppa\.gov\.in$", txt, re.I):
                        # Skip non-ASCII Hindi footer prompt ("अधिक जानकारी के लिए वेबसाइट देखें")
                        if all(ord(ch) < 128 for ch in txt):
                            seen_footnotes.add(txt)
                            footnotes.append(txt)

        for rg in row_groups:
            rg_sorted = sorted(rg, key=lambda r: r[0])
            if len(rg_sorted) != 5:
                skipped_rows.append({"page": pno, "reason": f"expected_5_cols_got_{len(rg_sorted)}"})
                continue
            cells = [extract_cell_spans(pdict, r) for r in rg_sorted]
            if not any(cells):
                continue
            if is_header_row(cells):
                continue

            serial_raw = cells[0].strip()
            serial_m = re.fullmatch(r"\d+", serial_raw)
            if not serial_m:
                skipped_rows.append({"page": pno, "reason": f"non_numeric_serial:{serial_raw!r}", "cells": cells})
                continue

            rows.append({
                "page": pno,
                "serial_no": int(serial_raw),
                "formulation": cells[1],
                "strength_dosage_form": cells[2],
                "unit": cells[3],
                "price_raw": cells[4] if cells[4] else None,
            })

    return {
        "pages": len(doc),
        "cover_text": cover_text,
        "pdf_created_at": parse_pdf_date(doc.metadata.get("creationDate")),
        "as_on_raw": as_on_candidates[0] if as_on_candidates else None,
        "footnotes": footnotes,
        "rows": rows,
        "skipped_rows": skipped_rows,
    }


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python parse_nppa.py <input.pdf> <output_raw.json>", file=sys.stderr)
        sys.exit(1)
    payload = parse_pdf(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False)
    print(f"[parse_nppa] pages={payload['pages']} rows={len(payload['rows'])} skipped={len(payload['skipped_rows'])}")
