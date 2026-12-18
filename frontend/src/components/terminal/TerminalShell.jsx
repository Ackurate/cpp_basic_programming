import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AppSidebar, AppTopBar, PublicTopBar } from '@/components/common/AppSidebar.jsx';
import { TerminalPageTransition } from '@/components/terminal/TerminalPageTransition.jsx';
import { useAuth } from '@/context/AuthContext.jsx';

const SIDEBAR_STORAGE_KEY = 'cpp_sidebar_open';

function readSavedSidebarPreference() {
  try {
    const val = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function TerminalShell({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const showSidebarShell = Boolean(user) && !isAuthPage;

  const [desktopOpen, setDesktopOpen] = useState(() => {
    const saved = readSavedSidebarPreference();
    return saved !== null ? saved : true;
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  // Auto-close mobile drawer on route navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  // Keyboard shortcut: Ctrl+B / Cmd+B (only when sidebar shell is active)
  useEffect(() => {
    if (!showSidebarShell) return undefined;
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        const tag = e.target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSidebarShell]);

  const skipLink = (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:border focus:border-primary focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary"
    >
      Chuyển đến nội dung chính
    </a>
  );

  const footer = (
    <footer
      aria-label="Thông tin nền tảng"
      className="hidden items-center justify-between border-t border-border bg-[#07080a] px-6 py-2 font-mono text-[11px] text-muted-foreground md:flex"
    >
      <span translate="no">C++ Silicon Lab • Chuẩn C++17</span>
      <span>Nền tảng học lý thuyết C++ căn bản tích hợp AI</span>
    </footer>
  );

  if (!showSidebarShell) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        {skipLink}
        <PublicTopBar isAuthPage={isAuthPage} />
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-12 sm:px-6 md:pt-7"
        >
          <AnimatePresence mode="wait" initial={false}>
            <TerminalPageTransition key={location.pathname}>
              {children}
            </TerminalPageTransition>
          </AnimatePresence>
        </main>
        {footer}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {skipLink}

      <AppSidebar
        desktopOpen={desktopOpen}
        onToggleDesktop={toggleDesktopSidebar}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopBar
          desktopOpen={desktopOpen}
          onToggleDesktop={toggleDesktopSidebar}
          onToggleMobile={() => setMobileOpen((prev) => !prev)}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-12 sm:px-6 md:pt-7"
        >
          <AnimatePresence mode="wait" initial={false}>
            <TerminalPageTransition key={location.pathname}>
              {children}
            </TerminalPageTransition>
          </AnimatePresence>
        </main>

        {footer}
      </div>
    </div>
  );
}
