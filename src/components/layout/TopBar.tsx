import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { findNavGroupByPath, findNavItemByPath } from '@/config/navigation';
import { useApp } from '@/context/AppContext';

export function TopBar() {
  const location = useLocation();
  const {
    theme,
    toggleTheme,
    toggleMobileSidebar,
    openGlobalSearch,
    toggleNotificationDrawer,
    unreadCount,
  } = useApp();

  const currentItem = findNavItemByPath(location.pathname);
  const currentGroup = findNavGroupByPath(location.pathname);

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur px-4">
      {/* Left: Mobile menu button + Breadcrumbs */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[13px] min-w-0"
        >
          {currentGroup && (
            <>
              <span className="hidden sm:inline text-[var(--text-muted)] truncate">
                {currentGroup.shortLabel}
              </span>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
            </>
          )}
          <span className="font-semibold text-[var(--text-primary)] truncate">
            {currentItem ? currentItem.label : 'AUSO Command Centre'}
          </span>
        </nav>
      </div>

      {/* Right: Search, Demo indicator, Theme toggle, Notifications, Settings */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={openGlobalSearch}
          aria-label="Open global search"
          className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search routes...</span>
          <kbd className="hidden sm:inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            ⌘K
          </kbd>
        </button>

        {/* Phase 1 Demo Mode Indicator */}
        <span
          className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
          title="All external APIs, GitHub, Stitch, and social publishing are mocked in Phase 1"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warning)]" />
          Phase 1 Demo Mode
        </span>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
          }
          title={
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
          }
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Notification Bell */}
        <button
          type="button"
          onClick={toggleNotificationDrawer}
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
          title="Notifications"
          className="relative rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 font-mono text-[10px] font-semibold text-white leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {/* Quick Settings Link */}
        <Link
          to="/settings"
          aria-label="Workspace settings"
          title="Settings"
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Settings className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}
