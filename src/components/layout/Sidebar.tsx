import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Terminal,
  X,
} from 'lucide-react';
import {
  NAVIGATION_GROUPS,
  findNavItemByPath,
  type NavItem,
} from '@/config/navigation';
import { useApp } from '@/context/AppContext';

function NavItemLink({
  item,
  isActive,
  collapsed,
  badgeCount,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  badgeCount?: number;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      to={item.path}
      onClick={onNavigate}
      title={collapsed ? `${item.label} — ${item.description}` : undefined}
      aria-current={isActive ? 'page' : undefined}
      className={[
        'group flex items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors',
        collapsed ? 'justify-center px-2 py-2' : 'px-2.5 py-1.5',
        isActive
          ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
      ].join(' ')}
    >
      <Icon
        className={[
          'h-4 w-4 shrink-0 transition-colors',
          isActive
            ? 'text-[var(--accent-primary)]'
            : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]',
        ].join(' ')}
      />
      {!collapsed && (
        <>
          <span className="truncate flex-1">{item.label}</span>
          {typeof badgeCount === 'number' && badgeCount > 0 && (
            <span
              className={[
                'inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-mono font-semibold leading-none',
                isActive
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
              ].join(' ')}
            >
              {badgeCount}
            </span>
          )}
        </>
      )}
    </Link>
  );
}

function SidebarContent({
  collapsed,
  onNavigate,
  isMobile = false,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  isMobile?: boolean;
}) {
  const location = useLocation();
  const {
    expandedGroups,
    toggleNavGroup,
    toggleSidebarCollapsed,
    setMobileSidebarOpen,
    badges,
  } = useApp();

  const activeItem = findNavItemByPath(location.pathname);

  return (
    <div className="flex h-full flex-col bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] select-none">
      {/* Brand header */}
      <div
        className={[
          'flex h-12 shrink-0 items-center border-b border-[var(--border-subtle)]',
          collapsed ? 'justify-center px-2' : 'justify-between px-3',
        ].join(' ')}
      >
        {!collapsed && (
          <Link
            to="/overview"
            onClick={onNavigate}
            className="flex items-center gap-2 min-w-0"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white">
              <Terminal className="h-4 w-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold tracking-tight text-[var(--text-primary)] leading-none">
                AUSO
              </span>
              <span className="text-[10px] font-mono text-[var(--text-muted)] leading-tight truncate">
                Command Centre
              </span>
            </div>
          </Link>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3"
      >
        {NAVIGATION_GROUPS.map((group) => {
          const isExpanded = expandedGroups[group.id] ?? group.defaultExpanded;
          const hasActiveChild = group.items.some(
            (item) => item.id === activeItem?.id,
          );

          if (collapsed) {
            return (
              <div
                key={group.id}
                className="space-y-0.5 border-b border-[var(--border-subtle)] pb-2 last:border-b-0"
              >
                {group.items.map((item) => (
                  <NavItemLink
                    key={item.id}
                    item={item}
                    isActive={activeItem?.id === item.id}
                    collapsed={true}
                    badgeCount={
                      item.badgeKey ? badges[item.badgeKey] : undefined
                    }
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            );
          }

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleNavGroup(group.id)}
                aria-expanded={isExpanded}
                className={[
                  'flex w-full items-center justify-between rounded px-2 py-1 text-left transition-colors',
                  hasActiveChild
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
                ].join(' ')}
              >
                <span className="text-[10px] font-semibold tracking-wider uppercase truncate">
                  {group.label}
                </span>
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
                ) : (
                  <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />
                )}
              </button>

              {isExpanded && (
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavItemLink
                      key={item.id}
                      item={item}
                      isActive={activeItem?.id === item.id}
                      collapsed={false}
                      badgeCount={
                        item.badgeKey ? badges[item.badgeKey] : undefined
                      }
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer status */}
      <div
        className={[
          'shrink-0 border-t border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]',
          collapsed ? 'flex justify-center' : 'flex items-center justify-between',
        ].join(' ')}
      >
        {collapsed ? (
          <span
            className="h-2 w-2 rounded-full bg-[var(--status-warning)]"
            title="Phase 1 Demo Mode (Simulated)"
          />
        ) : (
          <>
            <span className="flex items-center gap-1.5 truncate">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warning)] shrink-0" />
              <span className="truncate">Phase 1 Simulation</span>
            </span>
            <span className="font-mono text-[10px]">v0.1</span>
          </>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, mobileSidebarOpen, setMobileSidebarOpen } = useApp();

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileSidebarOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen, setMobileSidebarOpen]);

  return (
    <>
      {/* Desktop fixed/sticky sidebar */}
      <aside
        className={[
          'hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200',
          sidebarCollapsed ? 'w-16' : 'w-60',
        ].join(' ')}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-xl">
            <SidebarContent
              collapsed={false}
              isMobile={true}
              onNavigate={() => setMobileSidebarOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  );
}
