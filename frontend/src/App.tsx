
import { ReactNode, useEffect, useState } from 'react';
import { NotesPage } from './pages/notes';
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { PapersPage } from './pages/Papers';
import { PaperDetailPage } from './pages/PaperDetail';
import { SearchPage } from './pages/Search';
import { QAPage } from './pages/QA';
import { UploadPage } from './pages/Upload';
import { SettingsPage } from './pages/Settings';

const sidebarItems = [
  { label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard' as const },
  { label: 'Papers', href: '/papers', icon: 'FileText' as const },
  { label: 'Discover', href: '/search', icon: 'Search' as const },
  { label: 'Upload', href: '/upload', icon: 'Upload' as const },
  { label: 'Notes', href: '/notes', icon: 'StickyNote' as const },
  { label: 'Settings', href: '/settings', icon: 'Settings' as const },
];

const AppRoutes = (): ReactNode => {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatKey, setChatKey] = useState(0);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  const handleNewChat = () => {
    setChatKey((k) => k + 1);
    navigate('/c');
    setSidebarOpen(false);
  };

  const isChat = location.pathname === '/' || location.pathname.startsWith('/c/');

  return (
    <div className="h-screen flex flex-col bg-background text-foreground">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        items={sidebarItems}
      />

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="md:hidden h-12 border-b flex items-center px-3 gap-3 shrink-0">
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-2 rounded-md hover:bg-accent/10"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="font-semibold">Jim</span>
      </div>

      <main className={`flex-1 min-h-0 md:pl-64 ${isChat ? '' : 'overflow-y-auto px-4 sm:px-6'}`}>
        <Routes>
          <Route path="/c/:conversationId?" element={<QAPage key={chatKey} />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/papers" element={<PapersPage />} />
          <Route path="/papers/:id" element={<PaperDetailPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/qa" element={<Navigate to="/c" replace />} />
          <Route path="/" element={<Navigate to="/c" replace />} />
          <Route path="*" element={<Navigate to="/c" replace />} />
        </Routes>
      </main>
    </div>
  );
};

export const App = (): ReactNode => (
  <Router>
    <AppRoutes />
  </Router>
);
