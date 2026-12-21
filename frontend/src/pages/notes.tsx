import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';

const KINDS = ['project', 'hypothesis', 'idea', 'preference'] as const;

interface Note {
  id: number;
  kind: string;
  content: string;
}

export const NotesPage = (): ReactNode => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [kind, setKind] = useState<string>('project');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch('/memories')
      .then((r) => (r.ok ? r.json() : []))
      .then(setNotes)
      .catch(() => setNotes([]));
  }, []);

  useEffect(load, [load]);

  const add = async () => {
    if (!content.trim()) return;
    setError(null);
    const res = await fetch('/memories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, content: content.trim() }),
    });
    if (!res.ok) return setError('Could not save the note.');
    setContent('');
    load();
  };

  const remove = async (id: number) => {
    await fetch(`/memories/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <section className="max-w-3xl mx-auto py-8">
      <h1 className="text-2xl font-bold">Notes</h1>
      <p className="text-muted-foreground mb-6">
        Jim recalls these in any chat when they're relevant.
      </p>

      <div className="rounded-lg border border-border bg-card p-3 mb-6">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="e.g. My thesis tests whether reranking improves RAG on scientific papers"
          rows={3}
          maxLength={1000}
          className="w-full resize-none bg-transparent text-sm focus:outline-none"
        />
        <div className="flex items-center justify-between mt-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="text-xs bg-transparent border border-border rounded-md px-2 py-1"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
          <button
            onClick={add}
            disabled={!content.trim()}
            className="px-3 py-1.5 rounded-md text-sm bg-primary text-primary-foreground disabled:opacity-40"
          >
            Save note
          </button>
        </div>
        {error && <p role="alert" className="text-destructive text-sm mt-2">{error}</p>}
      </div>

      {notes.length === 0 ? (
        <p className="text-muted-foreground text-sm">No notes yet.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="group flex items-start gap-3 rounded-lg border border-border p-3">
              <span className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-muted-foreground shrink-0">
                {n.kind}
              </span>
              <p className="flex-1 text-sm whitespace-pre-wrap">{n.content}</p>
              <button
                onClick={() => remove(n.id)}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                aria-label="Delete note"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};