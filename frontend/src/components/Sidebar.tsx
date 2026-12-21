import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { icons, SquarePen, Trash2, X } from 'lucide-react';

interface ConversationItem {
  id: string;
  title: string;
}

export const Sidebar = ({
  isOpen = false,
  onClose,
  onNewChat,
  items,
}: {
  isOpen?: boolean;
  onClose?: () => void;
  onNewChat?: () => void;
  items: Array<{ label: string; href: string; icon: keyof typeof icons }>;
}): ReactNode => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);

  const load = useCallback(() => {
    fetch('/conversations')
      .then((r) => (r.ok ? r.json() : []))
      .then(setConversations)
      .catch(() => setConversations([]));
  }, []);

  useEffect(() => {
    load();
  }, [pathname, load]);

  useEffect(() => {
    window.addEventListener('conversations-changed', load);
    return () => window.removeEventListener('conversations-changed', load);
  }, [load]);

  const remove = async (id: string) => {
    await fetch(`/conversations/${id}`, { method: 'DELETE' });
    if (pathname === `/c/${id}`) navigate('/c');
    load();
  };

  return (
    <aside
      className={`fixed left-0 top-0 h-full w-64 z-30 bg-background border-r transition-transform duration-300 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-full flex flex-col">
        <div className="p-4 flex items-center justify-between">
          <Link to="/c" className="text-xl font-semibold">Jim</Link>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-accent/10 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-2 pb-2">
          <button
            onClick={onNewChat}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <SquarePen className="h-4 w-4" />
            New chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2">
          {conversations.length > 0 && (
            <p className="px-3 py-1 text-xs text-muted-foreground">Recent</p>
          )}
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id} className="group relative">
                <Link
                  to={`/c/${c.id}`}
                  className={`block truncate px-3 py-2 pr-9 rounded-md text-sm transition-colors ${
                    pathname === `/c/${c.id}`
                      ? 'bg-accent/10 text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/5'
                  }`}
                >
                  {c.title}
                </Link>
                <button
                  onClick={() => remove(c.id)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <nav className="border-t p-2">
          <ul className="space-y-1">
            {items.map((item) => {
              const ItemIcon = icons[item.icon];
              const active = pathname === item.href;
              return (
                <li key={item.label}>
                  <Link
                    to={item.href}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'bg-accent/10 text-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-accent/5'
                    }`}
                  >
                    {ItemIcon && <ItemIcon className="h-4 w-4" />}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
};
