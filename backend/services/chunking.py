from __future__ import annotations


def split_text(text: str, max_words: int = 150, overlap: int = 30) -> list[str]:
    """Split text into overlapping word windows that fit the embedder's limit."""
    words = text.split()
    if not words:
        return []
    if len(words) <= max_words:
        return [" ".join(words)]
    chunks, step = [], max_words - overlap
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + max_words]))
        if start + max_words >= len(words):
            break
    return chunks