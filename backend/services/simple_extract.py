from __future__ import annotations

import re
from pathlib import Path

import pymupdf

_REFS = re.compile(r"^\s*(references|bibliography)\s*$", re.IGNORECASE | re.MULTILINE)


def extract_pages(pdf_path: str | Path) -> list[tuple[int, str]]:
    """Return [(page_number, clean_text)] using PyMuPDF's native reading order."""
    pages: list[tuple[int, str]] = []
    with pymupdf.open(pdf_path) as doc:
        for number, page in enumerate(doc, start=1):
            text = page.get_text("text", sort=True)
            text = re.sub(r"-\n(?=[a-z])", "", text)        # de-hyphenate
            text = re.sub(r"[\x00-\x08\x0b-\x1f]", " ", text)  # control chars
            text = re.sub(r"\s*\n\s*", " ", text)           # join lines
            text = re.sub(r"\s{2,}", " ", text).strip()
            pages.append((number, text))

    # Drop everything from the last "References" heading onward (second half only)
    joined_offsets, pos = [], 0
    for number, text in pages:
        joined_offsets.append(pos)
        pos += len(text) + 1
    return pages


def strip_references(pdf_path: str | Path) -> list[tuple[int, str]]:
    pages = extract_pages(pdf_path)
    with pymupdf.open(pdf_path) as doc:
        raw = [p.get_text("text", sort=True) for p in doc]
    cut_page = None
    for i in range(len(raw) // 2, len(raw)):
        if _REFS.search(raw[i]):
            cut_page = i
            break
    if cut_page is not None:
        pages = pages[: cut_page + 1]
        # keep only the text before the heading on that page
        m = _REFS.search(raw[cut_page])
        before = re.sub(r"\s+", " ", raw[cut_page][: m.start()]).strip()
        pages[-1] = (pages[-1][0], before)
    return [(n, t) for n, t in pages if len(t) > 50]