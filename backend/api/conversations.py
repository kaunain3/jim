from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from db.engine import get_db

router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("")
def list_conversations(db: Session = Depends(get_db)):
    rows = db.execute(text(
        "SELECT m.conversation_id AS id, m.question AS title "
        "FROM memories m JOIN ("
        "  SELECT MIN(id) AS first_id, MAX(id) AS last_id "
        "  FROM memories GROUP BY conversation_id"
        ") l ON m.id = l.first_id "
        "ORDER BY l.last_id DESC LIMIT 50")).mappings().all()
    return [{"id": r["id"], "title": r["title"][:60]} for r in rows]


@router.get("/{conversation_id}")
def get_conversation(conversation_id: str, db: Session = Depends(get_db)):
    rows = db.execute(text(
        "SELECT question, answer FROM memories "
        "WHERE conversation_id = :c ORDER BY id"), {"c": conversation_id}).all()
    if not rows:
        raise HTTPException(404, "Conversation not found")
    messages = []
    for q, a in rows:
        messages += [{"role": "user", "content": q},
                     {"role": "assistant", "content": a}]
    return {"id": conversation_id, "messages": messages}


@router.delete("/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: str, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM memories WHERE conversation_id = :c"),
               {"c": conversation_id})
    db.commit()