
import { ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { usePapers } from '../hooks/useApi';
import { Paper } from '../types';

interface Source {
  chunk_id: string | number;
  title?: string | null;
  page?: number | null;
  excerpt?: string | null;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  isError?: boolean;
}

export const QAPage = (): ReactNode => {
  const { listPapers } = usePapers();

  const { conversationId: routeId } = useParams();
  const navigate = useNavigate();

  const [papers, setPapers] = useState<Paper[]>([]);
  const [paperId, setPaperId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [draft, setDraft] = useState<{ index: number; text: string } | null>(null);
  const [savedIndex, setSavedIndex] = useState<number | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listPapers()
      .then((data) => setPapers(data || []))
      .catch(() => setPapers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load an existing conversation when opening its URL.
  useEffect(() => {
    if (!routeId || routeId === conversationId) return;

    fetch(`/conversations/${routeId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        setMessages(data.messages);
        setConversationId(routeId);
      })
      .catch(() =>
        setMessages([
          {
            role: 'assistant',
            content: 'Could not load this conversation.',
            isError: true,
          },
        ]),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = async () => {
    const question = input.trim();
    if (!question || loading) return;

    setMessages((m) => [...m, { role: 'user', content: question }]);
    setInput('');
    setLoading(true);

    try {
      const body: Record<string, unknown> = { question, top_k: 5 };
      if (paperId) body.paper_id = Number(paperId);
      if (conversationId) body.conversation_id = conversationId;

      const res = await fetch('/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let detail = `Request failed (${res.status})`;
        try {
          const err = await res.json();
          if (err?.detail) detail = String(err.detail);
        } catch {
          /* keep default message */
        }
        throw new Error(detail);
      }

      const data = await res.json();

      if (data.conversation_id) setConversationId(data.conversation_id);

      if (data.conversation_id && !routeId) {
        navigate(`/c/${data.conversation_id}`, { replace: true });
      }

      window.dispatchEvent(new Event('conversations-changed'));

      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: data.answer || 'No answer generated.',
          sources: data.sources || [],
        },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: e instanceof Error ? e.message : 'Something went wrong.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const saveNote = async () => {
    if (!draft || !draft.text.trim()) return;

    const res = await fetch('/memories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'idea',
        content: draft.text.trim().slice(0, 1000),
      }),
    });

    if (res.ok) setSavedIndex(draft.index);
    setDraft(null);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="text-center mt-24">
              <h1 className="text-2xl font-semibold">
                What are you researching?
              </h1>
              <p className="text-muted-foreground mt-2">
                Ask about your papers, or about the notes you've saved.
              </p>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl px-4 py-2 bg-card border border-border whitespace-pre-wrap">
                  {m.content}
                </div>
              </div>
            ) : (
              <div key={i} className="space-y-2">
                <p
                  className={`whitespace-pre-wrap ${
                    m.isError ? 'text-destructive' : ''
                  }`}
                >
                  {m.content}
                </p>

                {m.sources && m.sources.length > 0 && (
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer select-none">
                      {m.sources.length} sources
                    </summary>

                    <div className="mt-2 space-y-2">
                      {m.sources.map((s, j) => (
                        <div
                          key={s.chunk_id ?? j}
                          className="border-l-2 border-border pl-3"
                        >
                          <span className="font-medium">
                            [{j + 1}] {s.title || 'Untitled'}, p.{s.page ?? '?'}
                          </span>
                          {s.excerpt && (
                            <p className="line-clamp-3 mt-1">{s.excerpt}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {!m.isError && (
                  draft?.index === i ? (
                    <div className="rounded-lg border border-border p-2 space-y-2">
                      <textarea
                        value={draft.text}
                        onChange={(e) =>
                          setDraft({ index: i, text: e.target.value })
                        }
                        rows={3}
                        className="w-full resize-none bg-transparent text-sm focus:outline-none"
                      />
                      <div className="flex gap-2 justify-end text-xs">
                        <button
                          onClick={() => setDraft(null)}
                          className="text-muted-foreground"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={saveNote}
                          className="px-2 py-1 rounded bg-primary text-primary-foreground"
                        >
                          Save note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() =>
                        setDraft({ index: i, text: m.content.slice(0, 300) })
                      }
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {savedIndex === i ? '✓ Saved' : 'Remember this'}
                    </button>
                  )
                )}
              </div>
            ),
          )}

          {loading && (
            <p className="text-muted-foreground">Thinking…</p>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="px-4 pb-4">
        <div className="max-w-3xl mx-auto">
          <div className="rounded-2xl border border-border bg-card p-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask anything about your research…"
              rows={2}
              className="w-full resize-none bg-transparent px-2 py-1 text-sm focus:outline-none"
            />

            <div className="flex items-center justify-between">
              <select
                value={paperId}
                onChange={(e) => setPaperId(e.target.value)}
                className="max-w-[60%] text-xs bg-transparent text-muted-foreground border border-border rounded-md px-2 py-1"
                aria-label="Search scope"
              >
                <option value="">Whole library</option>
                {papers.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.title.length > 60
                      ? p.title.slice(0, 60) + '…'
                      : p.title}
                  </option>
                ))}
              </select>

              <button
                onClick={send}
                disabled={loading || !input.trim()}
                className="p-2 rounded-full bg-primary text-primary-foreground disabled:opacity-40"
                aria-label="Send"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
