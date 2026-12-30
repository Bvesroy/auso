import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, X } from 'lucide-react';
import {
  NAVIGATION_GROUPS,
  NAVIGATION_ITEMS,
  type NavItem,
} from '@/config/navigation';
import { useApp } from '@/context/AppContext';

const GROUP_LABEL_MAP = Object.fromEntries(
  NAVIGATION_GROUPS.map((g) => [g.id, g.shortLabel]),
);

export function GlobalSearchModal() {
  const { globalSearchOpen, closeGlobalSearch } = useApp();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filteredItems = useMemo<NavItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return NAVIGATION_ITEMS;
    }
    return NAVIGATION_ITEMS.filter((item) => {
      const groupName = (GROUP_LABEL_MAP[item.groupId] ?? '').toLowerCase();
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q) ||
        groupName.includes(q) ||
        item.keywords?.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [query]);

  // Reset and focus input when opened
  useEffect(() => {
    if (globalSearchOpen) {
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [globalSearchOpen]);

  // Clamp selected index when filtered list shrinks
  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(Math.max(0, filteredItems.length - 1));
    }
  }, [filteredItems.length, selectedIndex]);

  if (!globalSearchOpen) {
    return null;
  }

  const handleSelect = (item: NavItem) => {
    navigate(item.path);
    closeGlobalSearch();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeGlobalSearch();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + filteredItems.length) % filteredItems.length,
        );
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredItems[selectedIndex];
      if (target) {
        handleSelect(target);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global route search"
      onKeyDown={handleKeyDown}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={closeGlobalSearch}
      />

      {/* Modal Panel */}
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to any view, tool, or setting (e.g. campaigns, stitch, agents)..."
            aria-label="Search navigation routes"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={closeGlobalSearch}
            aria-label="Close search modal"
            className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            ESC
          </button>
        </div>

        {/* Results */}
        <div
          role="listbox"
          aria-label="Navigation results"
          className="max-h-[55vh] overflow-y-auto p-1.5"
        >
          {filteredItems.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
              No matching routes found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;
              const groupLabel = GROUP_LABEL_MAP[item.groupId] ?? '';

              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => handleSelect(item)}
                  className={[
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                    isSelected
                      ? 'bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
                  ].join(' ')}
                >
                  <Icon
                    className={[
                      'h-4 w-4 shrink-0',
                      isSelected
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--text-muted)]',
                    ].join(' ')}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium truncate">
                        {item.label}
                      </span>
                      <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        {groupLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-muted)]">
                      {item.path}
                    </span>
                    {isSelected && (
                      <CornerDownLeft className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer quick-jump hints */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono">↑↓</kbd> Navigate
            </span>
            <span>
              <kbd className="font-mono">↵</kbd> Jump to route
            </span>
            <span>
              <kbd className="font-mono">Esc</kbd> Close
            </span>
          </div>
          <span className="font-mono text-[10px]">
            {filteredItems.length} / {NAVIGATION_ITEMS.length} routes
          </span>
        </div>
      </div>
    </div>
  );
}
