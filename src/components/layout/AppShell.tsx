import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { FlaskConical, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationDrawer } from './NotificationDrawer';

export function AppShell() {
  const location = useLocation();
  const {
    simulationBannerVisible,
    dismissSimulationBanner,
    expandGroupForPath,
    setMobileSidebarOpen,
  } = useApp();

  // Keep active route's nav group expanded and close mobile sidebar on route change
  useEffect(() => {
    expandGroupForPath(location.pathname);
    setMobileSidebarOpen(false);
  }, [location.pathname, expandGroupForPath, setMobileSidebarOpen]);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {simulationBannerVisible && (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical className="h-3.5 w-3.5 text-[var(--status-warning)] shrink-0" />
              <span className="truncate">
                Simulated Environment — External APIs &amp; Publishing are mocked
                in Phase 1
              </span>
            </div>
            <button
              type="button"
              onClick={dismissSimulationBanner}
              aria-label="Dismiss simulation notice"
              className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <TopBar />

        <main className="flex-1 min-w-0 p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <GlobalSearchModal />
      <NotificationDrawer />
    </div>
  );
}
