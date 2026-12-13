
from __future__ import annotations

import asyncio
from dataclasses import dataclass

from sqlalchemy.orm import Session

from services import memory
from services.embedding import EmbeddingService, embedding_service
from services.llm_client import LLMClient
from services.search import SearchResult, semantic_search


SYSTEM_PROMPT = (
    "You are Jim, a research assistant. Answer the question using ONLY the "
    "numbered excerpts from the user's papers. Be concise. Cite excerpts inline "
    "like [1] or [2]. If the excerpts don't contain the answer, say so."
)


@dataclass
class Answer:
    text: str
    sources: list[SearchResult]


async def ask(
    db: Session,
    question: str,
    llm: LLMClient,
    top_k: int = 5,
    paper_id: int | None = None,
    embedder: EmbeddingService = embedding_service,
    model: str = "local-model",
    history: list = (),
) -> Answer:

    search_text = (
        f"{history[-1].question} {question}"
        if history
        else question
    )

    sources = await asyncio.to_thread(
        semantic_search,
        db,
        search_text,
        top_k,
        paper_id,
        embedder,
    )

    facts = []

    if not sources:
        query_vector = await asyncio.to_thread(
            embedder.embed_query,
            search_text,
        )

        facts = memory.search(
            db,
            query_vector,
            embedder.model_name,
            min_score=0.5,
        )

        if not facts:
            return Answer(
                text="I couldn't find anything in your library relevant to that question yet.",
                sources=[],
            )

    excerpts = "\n\n".join(
        f"[{i + 1}] (page {s.page}) {s.content}"
        for i, s in enumerate(sources)
    )

    notes = "\n".join(
        f"- ({f.kind}) {f.content}"
        for f in facts
    )

    system = SYSTEM_PROMPT

    if notes:
        system += (
            "\nThe user's own research notes are below. Use them as context and "
            "for questions about the user's work. Do not cite them with [n].\n"
            + notes
        )

    messages = [{"role": "system", "content": system}]

    for turn in history:
        messages += [
            {"role": "user", "content": turn.question},
            {"role": "assistant", "content": turn.answer},
        ]

    messages.append({
        "role": "user",
        "content": f"Excerpts:\n{excerpts}\n\nQuestion: {question}",
    })

    answer_text = await llm.generate(messages, model=model)

    return Answer(text=answer_text, sources=sources)
