# Jim — Project Progress Report

Jim is a local-first PhD research companion: ingest papers (PDF / arXiv), embed them locally, and answer questions grounded in the library and your own research notes through a user-provided local LLM.

**Last updated:** 2026-12-14 (persistent memory and conversation history working in the backend)

## Working Rules
- Do not run `git commit` / `git add` unless the user explicitly asks.
- Preserve user-created files and unrelated worktree changes.
- Run backend tests with `.venv/bin/pytest -q` (Windows: `uv run pytest -q`).
- Working copy: `Documents\jim-main-14dec\jim-main`.

---

## 1. Executive Summary

| Area | Status |
|---|---|
| Backend foundations (FastAPI, SQLite, job runner, SSE) | ✅ Complete |
| PDF ingestion (extract → chunk → embed → store) | ✅ Working |
| Semantic retrieval | ✅ Working |
| RAG question answering via local LLM (Ollama) | ✅ Working |
| arXiv discovery + one-click ingest from UI | ✅ Working |
| Research memory (saved notes, recalled in `/ask`) | ✅ Working (backend) |
| Conversation history (follow-up questions) | ✅ Working (backend); frontend not wired |
| Web frontend (Vite + React + TS + Tailwind) | ✅ Working; Tauri shell scaffolded |
| Reranker | ❌ Not started |
| Knowledge graph | ❌ Not started |
| SearXNG web fallback | ❌ Not started |
| OCR fallback | ⚠️ Code present, not operational |
| SSE streaming chat + citation UI polish | ⚠️ Partial |
| Docker / e2e tests | ❌ Not started |

---

## 2. Architecture

```
React UI (Vite) ──HTTP──▶ FastAPI backend
                              │
       ┌──────────────────────┼──────────────────────┐
       ▼                      ▼                      ▼
 Ingestion pipeline     Retrieval (cosine):     LLM client (httpx)
 PyMuPDF → chunking     paper chunks + notes    OpenAI-compatible
 → bge-small                  │                 → Ollama
       └────────▶ SQLite (data/jim.db) ◀────────┘
```

- **Storage:** SQLite via SQLAlchemy (`papers`, `chunks`, `embeddings`, `graph_nodes`, `graph_edges`, `memories`, `research_memories`, `jobs`). Vectors stored as JSON text.
- **Schema creation:** `Base.metadata.create_all` in `main.py`. The `.sql` migration files are not run at startup.
- **Embeddings:** `BAAI/bge-small-en-v1.5`, with query prefix via `embed_query()`.
- **LLM:** Ollama at `http://127.0.0.1:11434`, set by `JIM_LLM_BASE_URL` and `JIM_LLM_MODEL`.

---

## 3. Memory Design

| Data | Table | Embedded | Scope |
|---|---|---|---|
| Paper chunks | `chunks` + `embeddings` | Yes | Every question |
| Research notes | `research_memories` | Yes | All conversations, when relevant |
| Chat turns | `memories` | No | Last 3 turns of one conversation |

- Note kinds: `project`, `hypothesis`, `idea`, `preference`.
- Up to 3 notes with similarity of at least 0.5 are added to the prompt, without `[n]` citations.
- Follow-up retrieval combines the previous question with the current one.
- Deleting a note archives it.

---

## 4. Changes This Session

| File | Change |
|---|---|
| `db/models.py` | Added `ResearchMemory` model |
| `services/memory.py` (new) | `add`, `search`, `archive`, `history`, `save_turn` |
| `api/memory.py` (new) | `POST`, `GET`, `DELETE /memories` |
| `main.py` | Registered the memory router |
| `services/qa.py` | Notes and history in the prompt; follow-up retrieval |
| `api/chat.py` | `conversation_id`, turn saving, 502/504 error handling |
| Request/response schema | Added `conversation_id` to `AskRequest` and `AskResponse` |

### Issues resolved
- The Documents folder held older code; the newer RAG code was copied over from Downloads.
- `NameError: app is not defined`: the router was included before `app` was created.
- `ImportError: embed_query`: the older folder still had the previous embedding service.
- `504` from `/ask`: the LLM timed out on limited hardware; a smaller model (`qwen2.5:1.5b`) was recommended.
- `"paper_id": 0` in a test request restricted retrieval to a nonexistent paper. Omit it to search the whole library.

---

## 5. Phase Status

- **Phase 0, Foundations:** ✅
- **Phase 1, PDF ingestion:** ✅ OCR still not operational.
- **Phase 2, Search:** ⚠️ Embeddings and cosine search done; no reranker; `/papers/search` is keyword-only.
- **Phase 3, RAG chat:** ⚠️ Working, not streamed.
- **Phase 4, Persistent memory:** ⚠️ Backend working; UI and automatic note suggestions not started.
- **Phase 5, Knowledge graph:** ❌
- **Phase 6, Discovery:** ⚠️ arXiv done; no SearXNG fallback.
- **Phases 7–8, Frontend:** ⚠️ Main pages done; no streaming, PDF viewer, graph view or memory UI.
- **Phase 9, Testing and packaging:** ⚠️ Test suite not re-run since these changes; no e2e or Docker.

---

## 6. Environment Setup

```powershell
# Terminal 1: LLM
ollama pull qwen2.5:1.5b

# Terminal 2: backend (from backend/)
$env:JIM_LLM_BASE_URL="http://127.0.0.1:11434"
$env:JIM_LLM_MODEL="qwen2.5:1.5b"
uv run uvicorn main:app --reload --port 8000

# Terminal 3: frontend (from frontend/)
npx vite --open
```

---

## 7. Known Limitations
- Chat turns are not searchable across conversations.
- The frontend does not yet send `conversation_id`, so UI follow-ups have no history.
- `create_all` does not alter existing tables; column changes need a migration.
- Vector search is brute-force cosine in Python.
- Small local models may give weak answers or citations.
- Scanned PDFs yield no text without OCR.

---

## 8. Next Steps
1. Send and keep `conversation_id` in the Ask page.
2. Add a "Remember this" button and a memory list in the UI.
3. Run `uv run pytest -q`; add tests for memory and conversation history.
4. Confirm papers are present in the Documents copy, then remove the Downloads and backup folders.
5. Commit, after checking that `.venv`, `node_modules` and `data` are ignored.
6. Add a reranker.
7. Stream `/ask` over SSE with clickable citations.
8. Later: suggested memories, knowledge graph, SearXNG, OCR, Docker.
