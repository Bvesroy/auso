import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { AppProvider } from '@/context/AppContext';
import { ServicesProvider } from '@/context/ServicesContext';
import { ActivityCentrePage, OverviewPage } from '@/pages/command';
import {
  GitHubProjectsPage,
  ProjectIntelligencePage,
  RepositoryDiscoveryPage,
} from '@/pages/projects';
import {
  AudienceIntelligencePage,
  CampaignsPage,
  CommunityIntelligencePage,
  ContentInventoryPage,
} from '@/pages/strategy';
import {
  AssetLibraryPage,
  BrandIdentityPage,
  ContentStudioPage,
  CreativeStudioPage,
  GoogleStitchPage,
} from '@/pages/creative';
import {
  PlatformAccountsPage,
  PublishedPostsPage,
  PublishingCalendarPage,
} from '@/pages/publishing';
import {
  AnalyticsPage,
  ConversionAttributionPage,
  ExperimentsPage,
  LearningEnginePage,
  ReportsPage,
} from '@/pages/intelligence';
import {
  AgentCentrePage,
  AutomationLogsPage,
  WorkflowMonitorPage,
} from '@/pages/automation';
import { IntegrationsPage, SettingsPage } from '@/pages/system';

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
