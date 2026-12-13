
from __future__ import annotations

from uuid import uuid4

import httpx

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from config import settings
from db.engine import get_db
from schema import AskRequest, AskResponse, SourceOut
from services import memory
from services.llm_client import build_llm_client
from services.qa import ask as ask_qa


router = APIRouter(tags=["chat"])


@router.post("/ask", response_model=AskResponse)
async def ask(request: AskRequest, db: Session = Depends(get_db)):

    llm = build_llm_client(settings.llm_base_url)

    # Get or create conversation ID
    conversation_id = request.conversation_id or str(uuid4())

    # Retrieve previous conversation history
    history = memory.history(db, conversation_id)

    try:
        answer = await ask_qa(
            db,
            request.question,
            llm,
            top_k=request.top_k,
            paper_id=request.paper_id,
            model=settings.llm_model,
            history=history,
        )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="The LLM timed out."
        )

    except httpx.HTTPError as e:
        raise HTTPException(
            status_code=502,
            detail=f"LLM request failed: {e}"
        )

    # Save the current question and answer
    memory.save_turn(
        db,
        conversation_id,
        request.question,
        answer.text,
    )

    return AskResponse(
        answer=answer.text,
        conversation_id=conversation_id,
        sources=[
            SourceOut(
                chunk_id=source.chunk_id,
                paper_id=source.paper_id,
                page=source.page,
                title=source.title,
                score=source.score,
                excerpt=source.content[:300],
            )
            for source in answer.sources
        ],
    )
