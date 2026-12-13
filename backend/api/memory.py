from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from db.engine import engine
from services import memory
from services.embedding import EmbeddingService

router = APIRouter(prefix="/memories", tags=["memories"])
embedder = EmbeddingService()
MODEL = embedder.model_name


class MemoryIn(BaseModel):
    kind: Literal["project", "hypothesis", "idea", "preference"]
    content: str = Field(min_length=1, max_length=1000)


@router.post("", status_code=201)
def create(body: MemoryIn):
    vector = [float(x) for x in embedder.embed_one(body.content)]
    with Session(engine) as db:
        memory.add(db, body.kind, body.content, vector, MODEL)
    return {"ok": True}


@router.get("")
def list_all():
    with Session(engine) as db:
        rows = db.execute(text(
            "SELECT id, kind, content, created_at FROM research_memories "
            "WHERE status = 'active' ORDER BY id DESC")).mappings().all()
        return [dict(r) for r in rows]


@router.delete("/{memory_id}", status_code=204)
def remove(memory_id: int):
    with Session(engine) as db:
        memory.archive(db, memory_id)