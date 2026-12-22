
"""Connect PDF extraction, chunking, embeddings, and database persistence."""

from __future__ import annotations

import asyncio
import hashlib
from pathlib import Path

from sqlalchemy.orm import Session

from db.models import ChunksModel, EmbeddingsModel, PapersModel
from services.chunking import split_text
from services.embedding import EmbeddingService, embedding_service
from services.extractor import ExtractionResult, PDFExtractor
from services.simple_extract import strip_references


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


async def ingest_paper(
    db: Session,
    pdf_path: str | Path,
    extractor: PDFExtractor,
    embedder: EmbeddingService = embedding_service,
    title: str | None = None,
    authors: str | None = None,
    year: int | None = None,
    arxiv_id: str | None = None,
    abstract: str | None = None,
    use_ocr: bool = False,
    extraction_result: ExtractionResult | None = None,
) -> PapersModel:
    """Extract, chunk, embed, and persist a PDF in one transaction.

    An existing extraction_result can be supplied to avoid re-extracting
    a PDF. Duplicate PDFs are rejected using their SHA-256 hash.
    """
    source_path = Path(pdf_path)

    if not source_path.is_file():
        raise FileNotFoundError(f"PDF not found: {source_path}")

    sha256 = _sha256(source_path)

    existing = db.query(PapersModel).filter_by(sha256=sha256).first()
    if existing is not None:
        raise ValueError(
            f"Paper already ingested (id={existing.id}, sha256={sha256})"
        )

    # Reuse a supplied extraction result, otherwise extract text from the PDF
    # and strip its references section.
    if extraction_result is not None:
        units = [
            (section.heading, section.page, section.text)
            for section in extraction_result.sections
            if section.text.strip()
        ]
    else:
        pages = await asyncio.to_thread(strip_references, source_path)
        units = [
            (None, page_number, text)
            for page_number, text in pages
            if text.strip()
        ]

    if not units:
        message = "No extractable text found in PDF"
        if not use_ocr:
            message += "; enable OCR for scanned documents"
        raise ValueError(message)

    try:
        paper = PapersModel(
            title=title or source_path.stem,
            authors=authors,
            year=year,
            path=str(source_path),
            sha256=sha256,
            arxiv_id=arxiv_id,
            abstract=abstract,
        )
        db.add(paper)
        db.flush() 

        chunk_rows: list[ChunksModel] = []
        embed_texts: list[str] = []

        for heading, page_no, text in units:
            for piece in split_text(
                text,
                max_words=180,
                overlap=40,
            ):
                if not piece.strip():
                    continue

                chunk = ChunksModel(
                    paper_id=paper.id,
                    title=heading,
                    page=page_no,
                    content=piece,
                    order=len(chunk_rows),
                )
                db.add(chunk)
                chunk_rows.append(chunk)

                # Add the paper title for embedding context, while keeping
                # the stored chunk content unchanged.
                embedding_text = f"{title or source_path.stem}\n{piece}".strip()
                embed_texts.append(embedding_text)

        if not chunk_rows:
            raise ValueError("No chunks produced from PDF")

        db.flush()  # Assigns chunk IDs before creating embedding rows.

        vectors = await asyncio.to_thread(embedder.embed, embed_texts)

        if len(vectors) != len(chunk_rows):
            raise ValueError(
                f"Embedding count mismatch: expected {len(chunk_rows)}, "
                f"received {len(vectors)}"
            )

        for chunk, vector in zip(chunk_rows, vectors):
            db.add(
                EmbeddingsModel(
                    chunk_id=chunk.id,
                    vector=embedder.serialize(vector),
                    model=embedder.model_name,
                )
            )

        db.commit()
        db.refresh(paper)
        return paper

    except Exception:
        db.rollback()
        raise
