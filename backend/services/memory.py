import json
import math
from sqlalchemy import text

def _cosine(a, b):
    norm = math.hypot(*a) * math.hypot(*b)
    return sum(x * y for x, y in zip(a, b)) / norm if norm else 0.0

def add(db, kind, content, vector, model, source_id=None):
    db.execute(text(
        "INSERT INTO research_memories (kind, content, vector, model, source_memory_id) "
        "VALUES (:k, :c, :v, :m, :s)"),
        {"k": kind, "c": content, "v": json.dumps(vector), "m": model, "s": source_id})
    db.commit()

def search(db, query_vector, model, k=3, min_score=0.6):  # tune min_score
    rows = db.execute(text(
        "SELECT id, kind, content, vector FROM research_memories "
        "WHERE status = 'active' AND model = :m"), {"m": model})
    scored = [(_cosine(query_vector, json.loads(r.vector)), r) for r in rows]
    scored.sort(key=lambda s: s[0], reverse=True)
    return [r for score, r in scored[:k] if score >= min_score]

def archive(db, memory_id):
    db.execute(text("UPDATE research_memories SET status = 'archived' WHERE id = :i"),
               {"i": memory_id})
    db.commit()

def history(db, conversation_id, limit=3):
    rows = db.execute(text(
        "SELECT question, answer FROM memories WHERE conversation_id = :c "
        "ORDER BY id DESC LIMIT :n"), {"c": conversation_id, "n": limit}).all()
    return rows[::-1]

def save_turn(db, conversation_id, question, answer):
    db.execute(text(
        "INSERT INTO memories (conversation_id, question, answer, created_at) "
        "VALUES (:c, :q, :a, CURRENT_TIMESTAMP)"),
        {"c": conversation_id, "q": question, "a": answer})
    db.commit()