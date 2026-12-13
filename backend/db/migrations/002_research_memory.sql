CREATE TABLE IF NOT EXISTS research_memories (
    id INTEGER PRIMARY KEY,
    kind VARCHAR NOT NULL,       -- project | hypothesis | idea | preference
    content TEXT NOT NULL,
    vector TEXT NOT NULL,
    model VARCHAR NOT NULL,
    source_memory_id INTEGER REFERENCES memories(id) ON DELETE SET NULL,
    status VARCHAR NOT NULL DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);