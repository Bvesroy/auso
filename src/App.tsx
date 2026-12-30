import { type ComponentType, Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { AppProvider } from '@/context/AppContext';
import { ServicesProvider } from '@/context/ServicesContext';

/** Wraps a named-export page module for route-level React.lazy splitting. */
function lazyPage<
  T extends Record<string, ComponentType<object>>,
  K extends keyof T,
>(loader: () => Promise<T>, name: K) {
  return lazy(() => loader().then((m) => ({ default: m[name] })));
}

// Command Centre
const OverviewPage = lazyPage(
  () => import('@/pages/command/OverviewPage'),
  'OverviewPage',
);
const ActivityCentrePage = lazyPage(
  () => import('@/pages/command/ActivityCentrePage'),
  'ActivityCentrePage',
);

// Project Intelligence
const GitHubProjectsPage = lazyPage(
  () => import('@/pages/projects/GitHubProjectsPage'),
  'GitHubProjectsPage',
);
const RepositoryDiscoveryPage = lazyPage(
  () => import('@/pages/projects/RepositoryDiscoveryPage'),
  'RepositoryDiscoveryPage',
);
const ProjectIntelligencePage = lazyPage(
  () => import('@/pages/projects/ProjectIntelligencePage'),
  'ProjectIntelligencePage',
);

// Strategy & Research
const CampaignsPage = lazyPage(
  () => import('@/pages/strategy/CampaignsPage'),
  'CampaignsPage',
);
const AudienceIntelligencePage = lazyPage(
  () => import('@/pages/strategy/AudienceIntelligencePage'),
  'AudienceIntelligencePage',
);
const CommunityIntelligencePage = lazyPage(
  () => import('@/pages/strategy/CommunityIntelligencePage'),
  'CommunityIntelligencePage',
);
const ContentInventoryPage = lazyPage(
  () => import('@/pages/strategy/ContentInventoryPage'),
  'ContentInventoryPage',
);

// Creative Production
const ContentStudioPage = lazyPage(
  () => import('@/pages/creative/ContentStudioPage'),
  'ContentStudioPage',
);
const CreativeStudioPage = lazyPage(
  () => import('@/pages/creative/CreativeStudioPage'),
  'CreativeStudioPage',
);
const GoogleStitchPage = lazyPage(
  () => import('@/pages/creative/GoogleStitchPage'),
  'GoogleStitchPage',
);
const BrandIdentityPage = lazyPage(
  () => import('@/pages/creative/BrandIdentityPage'),
  'BrandIdentityPage',
);
const AssetLibraryPage = lazyPage(
  () => import('@/pages/creative/AssetLibraryPage'),
  'AssetLibraryPage',
);

// Publishing
const PublishingCalendarPage = lazyPage(
  () => import('@/pages/publishing/PublishingCalendarPage'),
  'PublishingCalendarPage',
);
const PublishedPostsPage = lazyPage(
  () => import('@/pages/publishing/PublishedPostsPage'),
  'PublishedPostsPage',
);
const PlatformAccountsPage = lazyPage(
  () => import('@/pages/publishing/PlatformAccountsPage'),
  'PlatformAccountsPage',
);

// Intelligence & Performance
const AnalyticsPage = lazyPage(
  () => import('@/pages/intelligence/AnalyticsPage'),
  'AnalyticsPage',
);
const ConversionAttributionPage = lazyPage(
  () => import('@/pages/intelligence/ConversionAttributionPage'),
  'ConversionAttributionPage',
);
const ExperimentsPage = lazyPage(
  () => import('@/pages/intelligence/ExperimentsPage'),
  'ExperimentsPage',
);
const LearningEnginePage = lazyPage(
  () => import('@/pages/intelligence/LearningEnginePage'),
  'LearningEnginePage',
);
const ReportsPage = lazyPage(
  () => import('@/pages/intelligence/ReportsPage'),
  'ReportsPage',
);

// Automation
const AgentCentrePage = lazyPage(
  () => import('@/pages/automation/AgentCentrePage'),
  'AgentCentrePage',
);
const WorkflowMonitorPage = lazyPage(
  () => import('@/pages/automation/WorkflowMonitorPage'),
  'WorkflowMonitorPage',
);
const AutomationLogsPage = lazyPage(
  () => import('@/pages/automation/AutomationLogsPage'),
  'AutomationLogsPage',
);

// System
const IntegrationsPage = lazyPage(
  () => import('@/pages/system/IntegrationsPage'),
  'IntegrationsPage',
);
const SettingsPage = lazyPage(
  () => import('@/pages/system/SettingsPage'),
  'SettingsPage',
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading view"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 shadow-sm">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent-primary)]"
        />
        <span className="text-sm font-medium text-[var(--text-secondary)]">
          Loading module...
        </span>
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-8 py-10 shadow-sm">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)]">
          404 — Route Not Found
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">
          This command route does not exist
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          The requested path could not be matched to an active AUSO workspace
          module.
        </p>
        <Link
          to="/overview"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          Return to Overview
        </Link>
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route element={<AppShell />}>
          {/* Command Centre */}
          <Route path="/" element={<OverviewPage />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/activity" element={<ActivityCentrePage />} />

          {/* Project Intelligence */}
          <Route path="/projects" element={<GitHubProjectsPage />} />
          <Route path="/discovery" element={<RepositoryDiscoveryPage />} />
          <Route path="/intelligence" element={<ProjectIntelligencePage />} />

          {/* Strategy & Research */}
          <Route path="/campaigns" element={<CampaignsPage />} />
          <Route path="/audiences" element={<AudienceIntelligencePage />} />
          <Route path="/community" element={<CommunityIntelligencePage />} />
          <Route path="/inventory" element={<ContentInventoryPage />} />

          {/* Creative Production */}
          <Route path="/content-studio" element={<ContentStudioPage />} />
          <Route path="/creative-studio" element={<CreativeStudioPage />} />
          <Route path="/stitch" element={<GoogleStitchPage />} />
          <Route path="/brand" element={<BrandIdentityPage />} />
          <Route path="/assets" element={<AssetLibraryPage />} />

          {/* Publishing */}
          <Route path="/calendar" element={<PublishingCalendarPage />} />
          <Route path="/published" element={<PublishedPostsPage />} />
          <Route path="/accounts" element={<PlatformAccountsPage />} />

          {/* Intelligence & Performance */}
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/attribution" element={<ConversionAttributionPage />} />
          <Route path="/experiments" element={<ExperimentsPage />} />
          <Route path="/learning" element={<LearningEnginePage />} />
          <Route path="/reports" element={<ReportsPage />} />

          {/* Automation */}
          <Route path="/agents" element={<AgentCentrePage />} />
          <Route path="/workflows" element={<WorkflowMonitorPage />} />
          <Route path="/logs" element={<AutomationLogsPage />} />

          {/* System */}
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />

          {/* Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <ServicesProvider>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </ServicesProvider>
  );
}

export default App;
