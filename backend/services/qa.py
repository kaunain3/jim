from __future__ import annotations

import asyncio
from dataclasses import dataclass

from sqlalchemy.orm import Session

from services import memory
from services.embedding import EmbeddingService, embedding_service
from services.llm_client import LLMClient
from services.search import SearchResult, semantic_search

MIN_SCORE = 0.55  # tune: chunks scoring below this count as "not relevant"

LIBRARY_PROMPT = (
    "You are Jim, a research assistant. Answer the question using ONLY the "
    "numbered excerpts from the user's papers. Be concise. Cite excerpts inline "
    "like [1] or [2]. If the excerpts don't contain the answer, say so."
)
GENERAL_PROMPT = (
    "You are Jim, a research assistant. Answer from your general knowledge. "
    "Be accurate and concise. If you are unsure, say so. "
    "Never invent citations, papers or authors."
)
GENERAL_NOTE = "(Not from your library.)\n\n"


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
    search_text = f"{history[-1].question} {question}" if history else question

    found = await asyncio.to_thread(
        semantic_search, db, search_text, top_k, paper_id, embedder
    )
    # print([round(s.score, 2) for s in found])  # uncomment to tune MIN_SCORE
    sources = [s for s in found if s.score >= MIN_SCORE]

    if not sources and paper_id is not None:
        return Answer(
            text="I couldn't find anything relevant to that question in this paper.",
            sources=[],
        )

    query_vector = await asyncio.to_thread(embedder.embed_query, search_text)
    facts = memory.search(db, query_vector, embedder.model_name, min_score=0.5)
    notes = "\n".join(f"- ({f.kind}) {f.content}" for f in facts)

    system = LIBRARY_PROMPT if sources else GENERAL_PROMPT
    if notes:
        system += (
            "\nThe user's own research notes are below. Use them as context and "
            "for questions about the user's work. Do not cite them with [n].\n" + notes
        )

    if sources:
        excerpts = "\n\n".join(
            f"[{i + 1}] (page {s.page}) {s.content}" for i, s in enumerate(sources)
        )
        user_content = f"Excerpts:\n{excerpts}\n\nQuestion: {question}"
    else:
        user_content = question

    messages = [{"role": "system", "content": system}]
    for turn in history:
        messages += [
            {"role": "user", "content": turn.question},
            {"role": "assistant", "content": turn.answer},
        ]
    messages.append({"role": "user", "content": user_content})

    text = await llm.generate(messages, model=model)
    if not sources:
        text = GENERAL_NOTE + text
    return Answer(text=text, sources=sources)
