import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  NAVIGATION_GROUPS,
  findNavGroupByPath,
  type NavGroupId,
} from '@/config/navigation';
import type { Notification } from '@/types/domain';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'auso.ui.theme';
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'auso.ui.sidebarCollapsed';

const INITIAL_DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif-1',
    title: 'Release v0.9.0-rc1 detected on auso-core',
    message:
      'GitHub Watcher ingested tag v0.9.0-rc1 and queued a multi-platform launch campaign.',
    severity: 'info',
    category: 'github',
    actionRoute: '/projects',
    relatedEntityId: 'repo-1',
    status: 'unread',
    readAt: null,
    createdAt: '2026-12-30T16:45:00.000Z',
    updatedAt: '2026-12-30T16:45:00.000Z',
  },
  {
    id: 'notif-2',
    title: 'Creative batch ready for review',
    message:
      'Visual Critic scored batch #3 (92/100) for termcraft-cli terminal showcase.',
    severity: 'success',
    category: 'agent',
    actionRoute: '/creative-studio',
    relatedEntityId: 'batch-3',
    status: 'unread',
    readAt: null,
    createdAt: '2026-12-30T16:10:00.000Z',
    updatedAt: '2026-12-30T16:10:00.000Z',
  },
  {
    id: 'notif-3',
    title: 'Simulated X rate-limit fallback triggered',
    message:
      'Simulated publish to @auso_dev hit mock 429 rate limit; retry scheduled in 15m.',
    severity: 'warning',
    category: 'publishing',
    actionRoute: '/published',
    relatedEntityId: 'pub-6',
    status: 'unread',
    readAt: null,
    createdAt: '2026-12-30T15:30:00.000Z',
    updatedAt: '2026-12-30T15:30:00.000Z',
  },
  {
    id: 'notif-4',
    title: 'High-fit Hacker News thread discovered',
    message:
      'Community Intelligence found "Show HN: Zero-config CLI linters" (relevance 0.94).',
    severity: 'info',
    category: 'approval',
    actionRoute: '/community',
    relatedEntityId: 'disc-2',
    status: 'read',
    readAt: '2026-12-30T14:20:00.000Z',
    createdAt: '2026-12-30T14:00:00.000Z',
    updatedAt: '2026-12-30T14:20:00.000Z',
  },
];

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'dark';
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'dark';
}

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getInitialExpandedGroups(): Record<NavGroupId, boolean> {
  return NAVIGATION_GROUPS.reduce<Record<NavGroupId, boolean>>(
    (acc, group) => {
      acc[group.id] = group.defaultExpanded;
      return acc;
    },
    {} as Record<NavGroupId, boolean>,
  );
}

export interface AppContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;

  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  toggleMobileSidebar: () => void;

  expandedGroups: Record<NavGroupId, boolean>;
  toggleNavGroup: (groupId: NavGroupId) => void;
  setNavGroupExpanded: (groupId: NavGroupId, expanded: boolean) => void;
  expandGroupForPath: (pathname: string) => void;

  globalSearchOpen: boolean;
  setGlobalSearchOpen: (open: boolean) => void;
  openGlobalSearch: () => void;
  closeGlobalSearch: () => void;

  notificationDrawerOpen: boolean;
  setNotificationDrawerOpen: (open: boolean) => void;
  openNotificationDrawer: () => void;
  closeNotificationDrawer: () => void;
  toggleNotificationDrawer: () => void;

  simulationBannerVisible: boolean;
  setSimulationBannerVisible: (visible: boolean) => void;
  dismissSimulationBanner: () => void;

  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  unreadCount: number;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;

  badges: Record<string, number>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export interface AppProviderProps {
  children: React.ReactNode;
  initialNotifications?: Notification[];
}

export function AppProvider({
  children,
  initialNotifications = INITIAL_DEMO_NOTIFICATIONS,
}: AppProviderProps) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(
    getInitialSidebarCollapsed,
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [expandedGroups, setExpandedGroups] = useState<
    Record<NavGroupId, boolean>
  >(getInitialExpandedGroups);
  const [globalSearchOpen, setGlobalSearchOpen] = useState<boolean>(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] =
    useState<boolean>(false);
  const [simulationBannerVisible, setSimulationBannerVisible] =
    useState<boolean>(true);
  const [notifications, setNotifications] =
    useState<Notification[]>(initialNotifications);

  // Sync .dark class on document.documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  // Persist sidebar collapsed preference
  useEffect(() => {
    try {
      window.localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        String(sidebarCollapsed),
      );
    } catch {
      // Ignore storage access errors
    }
  }, [sidebarCollapsed]);

  // Global Cmd+K / Ctrl+K shortcut for Global Search Modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsedState((prev) => !prev);
  }, []);

  const toggleMobileSidebar = useCallback(() => {
    setMobileSidebarOpen((prev) => !prev);
  }, []);

  const toggleNavGroup = useCallback((groupId: NavGroupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  const setNavGroupExpanded = useCallback(
    (groupId: NavGroupId, expanded: boolean) => {
      setExpandedGroups((prev) => ({
        ...prev,
        [groupId]: expanded,
      }));
    },
    [],
  );

  const expandGroupForPath = useCallback((pathname: string) => {
    const group = findNavGroupByPath(pathname);
    if (!group) {
      return;
    }
    setExpandedGroups((prev) => {
      if (prev[group.id]) {
        return prev;
      }
      return { ...prev, [group.id]: true };
    });
  }, []);

  const openGlobalSearch = useCallback(() => setGlobalSearchOpen(true), []);
  const closeGlobalSearch = useCallback(() => setGlobalSearchOpen(false), []);

  const openNotificationDrawer = useCallback(
    () => setNotificationDrawerOpen(true),
    [],
  );
  const closeNotificationDrawer = useCallback(
    () => setNotificationDrawerOpen(false),
    [],
  );
  const toggleNotificationDrawer = useCallback(
    () => setNotificationDrawerOpen((prev) => !prev),
    [],
  );

  const dismissSimulationBanner = useCallback(
    () => setSimulationBannerVisible(false),
    [],
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notificationId && item.status === 'unread'
          ? { ...item, status: 'read', readAt: now, updatedAt: now }
          : item,
      ),
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) =>
        item.status === 'unread'
          ? { ...item, status: 'read', readAt: now, updatedAt: now }
          : item,
      ),
    );
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.status === 'unread').length,
    [notifications],
  );

  const badges = useMemo<Record<string, number>>(
    () => ({
      unreadNotifications: unreadCount,
      activeAgents: 15,
    }),
    [unreadCount],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      toggleMobileSidebar,
      expandedGroups,
      toggleNavGroup,
      setNavGroupExpanded,
      expandGroupForPath,
      globalSearchOpen,
      setGlobalSearchOpen,
      openGlobalSearch,
      closeGlobalSearch,
      notificationDrawerOpen,
      setNotificationDrawerOpen,
      openNotificationDrawer,
      closeNotificationDrawer,
      toggleNotificationDrawer,
      simulationBannerVisible,
      setSimulationBannerVisible,
      dismissSimulationBanner,
      notifications,
      setNotifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      badges,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      mobileSidebarOpen,
      toggleMobileSidebar,
      expandedGroups,
      toggleNavGroup,
      setNavGroupExpanded,
      expandGroupForPath,
      globalSearchOpen,
      openGlobalSearch,
      closeGlobalSearch,
      notificationDrawerOpen,
      openNotificationDrawer,
      closeNotificationDrawer,
      toggleNotificationDrawer,
      simulationBannerVisible,
      dismissSimulationBanner,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      badges,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
