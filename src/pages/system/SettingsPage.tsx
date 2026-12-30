import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  FolderGit2,
  Globe,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  Toggle,
  type TabItem,
} from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useServices } from '@/context/ServicesContext';
import type {
  ApprovalPolicyMode,
  Campaign,
  Platform,
  PublishingPolicy,
  Repository,
  SystemSettings,
} from '@/types/domain';

type SettingsTabId =
  | 'general'
  | 'projects'
  | 'content'
  | 'publishing'
  | 'budgets'
  | 'approvals';

const SETTINGS_TABS: TabItem[] = [
  { id: 'general', label: 'General' },
  { id: 'projects', label: 'Projects' },
  { id: 'content', label: 'Content' },
  { id: 'publishing', label: 'Publishing' },
  { id: 'budgets', label: 'Budget Controls' },
  { id: 'approvals', label: 'Approval Policies' },
];

const ALL_PLATFORMS: Array<{ id: Platform; label: string }> = [
  { id: 'x', label: 'X (Twitter)' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'threads', label: 'Threads' },
  { id: 'hackernews', label: 'Hacker News' },
];

const APPROVAL_POLICY_OPTIONS: Array<{
  mode: ApprovalPolicyMode;
  title: string;
  badge?: string;
  description: string;
}> = [
  {
    mode: 'autonomous',
    title: '1. Fully autonomous publishing after quality & compliance checks',
    badge: 'Default',
    description:
      'Posts passing Editor-Critic, Fact-Checking, and minimum quality score thresholds publish automatically.',
  },
  {
    mode: 'manual_selected_campaigns',
    title: '2. Manual approval for selected campaigns',
    description:
      'Require human sign-off before publishing posts belonging to specific high-visibility campaigns.',
  },
  {
    mode: 'manual_selected_platforms',
    title: '3. Manual approval for selected platforms',
    description:
      'Require human sign-off for designated platforms while keeping other channels autonomous.',
  },
  {
    mode: 'manual_high_risk',
    title: '4. Manual approval for high-risk categories',
    description:
      'Automatically hold comparisons, competitive claims, or flagged community replies for human review.',
  },
];

interface ExtendedWorkspaceConfig {
  language: string;
  notifyOnApproval: boolean;
  notifyOnPublishFailure: boolean;
  notifyOnGithubRelease: boolean;
  repoPriorities: Record<string, 'high' | 'normal' | 'low'>;
  defaultBrandVoice: string;
  campaignBatchSize: number;
  maxRevisionLoops: number;
  minClarityScore: number;
  duplicateSimilarityThreshold: number;
  duplicateLookbackDays: number;
  maxPublishRetries: number;
  retryBackoffStrategy: 'exponential' | 'linear';
  aiMonthlyBudgetUsd: number;
  designMonthlyBudgetUsd: number;
  storageBudgetGb: number;
  dailyLlmCallLimit: number;
  monthlyPostLimit: number;
}

const DEFAULT_EXTENDED_CONFIG: ExtendedWorkspaceConfig = {
  language: 'en-US',
  notifyOnApproval: true,
  notifyOnPublishFailure: true,
  notifyOnGithubRelease: true,
  repoPriorities: {},
  defaultBrandVoice: 'Technical, grounded, anti-hype',
  campaignBatchSize: 4,
  maxRevisionLoops: 3,
  minClarityScore: 78,
  duplicateSimilarityThreshold: 82,
  duplicateLookbackDays: 30,
  maxPublishRetries: 3,
  retryBackoffStrategy: 'exponential',
  aiMonthlyBudgetUsd: 250,
  designMonthlyBudgetUsd: 100,
  storageBudgetGb: 25,
  dailyLlmCallLimit: 1500,
  monthlyPostLimit: 180,
};

export function SettingsPage() {
  const services = useServices();
  const { theme, setTheme } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [policy, setPolicy] = useState<PublishingPolicy | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [ext, setExt] = useState<ExtendedWorkspaceConfig>(DEFAULT_EXTENDED_CONFIG);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, policyRes, reposRes, campaignsRes] = await Promise.all([
        services.settings.getSettings(),
        services.publishing.getPolicy(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);

      if (!settingsRes.error) {
        setSettings(settingsRes.data);
      } else {
        setError(settingsRes.error);
      }

      if (!policyRes.error) {
        setPolicy(policyRes.data);
      }
      if (!reposRes.error) {
        setRepositories(reposRes.data);
      }
      if (!campaignsRes.error) {
        setCampaigns(campaignsRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error loading settings');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveAll = async () => {
    if (!settings) return;
    setSaving(true);
    setSaveBanner(null);
    setError(null);

    try {
      const settingsRes = await services.settings.updateSettings({
        workspaceName: settings.workspaceName,
        demoModeEnabled: settings.demoModeEnabled,
        defaultApprovalPolicy: settings.defaultApprovalPolicy,
        defaultTimezone: settings.defaultTimezone,
        githubAutoScanIntervalMinutes: settings.githubAutoScanIntervalMinutes,
        maxConcurrentWorkflows: settings.maxConcurrentWorkflows,
        factCheckRequiredBeforePublish: settings.factCheckRequiredBeforePublish,
        minQualityScoreThreshold: settings.minQualityScoreThreshold,
        utmTrackingEnabled: settings.utmTrackingEnabled,
        updatedBy: settings.updatedBy,
      });

      if (settingsRes.error) {
        setError(settingsRes.error);
        return;
      }
      setSettings(settingsRes.data);

      if (policy) {
        const policyRes = await services.publishing.updatePolicy({
          mode: settings.defaultApprovalPolicy,
          selectedCampaignIds: policy.selectedCampaignIds,
          selectedPlatforms: policy.selectedPlatforms,
          highRiskRequiresApproval: policy.highRiskRequiresApproval,
          quietHoursUtc: policy.quietHoursUtc,
          maxDailyPostsPerPlatform: policy.maxDailyPostsPerPlatform,
        });
        if (!policyRes.error) {
          setPolicy(policyRes.data);
        }
      }

      setSaveBanner('Settings persisted via services.settings.updateSettings.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRepoPromotion = async (repo: Repository, nextEnabled: boolean) => {
    const res = await services.repositories.togglePromotion(repo.id, nextEnabled);
    if (!res.error) {
      setRepositories((prev) => prev.map((r) => (r.id === repo.id ? res.data : r)));
    }
  };

  const togglePolicyPlatform = (platform: Platform) => {
    if (!policy) return;
    const exists = policy.selectedPlatforms.includes(platform);
    const next = exists
      ? policy.selectedPlatforms.filter((p) => p !== platform)
      : [...policy.selectedPlatforms, platform];
    setPolicy({ ...policy, selectedPlatforms: next });
  };

  const togglePolicyCampaign = (campaignId: string) => {
    if (!policy) return;
    const exists = policy.selectedCampaignIds.includes(campaignId);
    const next = exists
      ? policy.selectedCampaignIds.filter((id) => id !== campaignId)
      : [...policy.selectedCampaignIds, campaignId];
    setPolicy({ ...policy, selectedCampaignIds: next });
  };

  if (loading || !settings) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          description="Loading workspace configuration, publishing policies, and budget controls..."
        />
        <Card>
          <CardContent className="py-10 text-center text-xs text-[var(--text-muted)]">
            Loading settings...
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure workspace defaults, repository promotion rules, content quality gates, publishing limits, budgets, and approval policies."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                setSaveBanner(null);
                setExt(DEFAULT_EXTENDED_CONFIG);
                void loadAll();
              }}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Save className="h-3.5 w-3.5" />}
              loading={saving}
              onClick={() => void handleSaveAll()}
            >
              Save Changes
            </Button>
          </div>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40">
          <CardContent className="flex items-center justify-between gap-3 py-3 text-xs text-[var(--status-danger)]">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void loadAll()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {saveBanner && (
        <Card className="border-[var(--status-success)]/40 bg-[var(--status-success)]/10">
          <CardContent className="flex items-center gap-2 py-2.5 text-xs text-[var(--status-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveBanner}</span>
          </CardContent>
        </Card>
      )}

      <Tabs
        tabs={SETTINGS_TABS}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as SettingsTabId)}
      />

      {/* 1. General */}
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Workspace & Localization</CardTitle>
              </div>
              <CardDescription>
                Core workspace identity, appearance, timezone, and demo telemetry flags.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Workspace Name"
                value={settings.workspaceName}
                onChange={(e) =>
                  setSettings({ ...settings, workspaceName: e.target.value })
                }
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Theme"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value === 'light' ? 'light' : 'dark')}
                  options={[
                    { value: 'dark', label: 'Dark (Developer Default)' },
                    { value: 'light', label: 'Light' },
                  ]}
                />
                <Select
                  label="Language"
                  value={ext.language}
                  onChange={(e) => setExt({ ...ext, language: e.target.value })}
                  options={[
                    { value: 'en-US', label: 'English (US)' },
                    { value: 'en-GB', label: 'English (UK)' },
                    { value: 'de-DE', label: 'Deutsch' },
                    { value: 'ja-JP', label: '日本語' },
                  ]}
                />
              </div>

              <Select
                label="Default Timezone"
                value={settings.defaultTimezone}
                onChange={(e) =>
                  setSettings({ ...settings, defaultTimezone: e.target.value })
                }
                options={[
                  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
                  { value: 'America/New_York', label: 'America/New_York (ET)' },
                  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
                  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
                  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET)' },
                  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
                ]}
              />

              <Toggle
                checked={settings.demoModeEnabled}
                onChange={(checked) =>
                  setSettings({ ...settings, demoModeEnabled: checked })
                }
                label="Phase 1 Demo / Simulation Mode"
                description="Use deterministic mock adapters and explicit demo provenance badges."
              />

              <Toggle
                checked={settings.utmTrackingEnabled}
                onChange={(checked) =>
                  setSettings({ ...settings, utmTrackingEnabled: checked })
                }
                label="Automatic UTM Link Tagging"
                description="Append campaign and platform UTM parameters to outbound repository links."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Control which operational events surface in the Command Centre notification drawer.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Toggle
                checked={ext.notifyOnApproval}
                onChange={(checked) => setExt({ ...ext, notifyOnApproval: checked })}
                label="Approval Queue Alerts"
                description="Notify when a campaign, platform post, or high-risk item awaits manual sign-off."
              />
              <Toggle
                checked={ext.notifyOnPublishFailure}
                onChange={(checked) => setExt({ ...ext, notifyOnPublishFailure: checked })}
                label="Publishing & Rate-Limit Warnings"
                description="Alert immediately when an outbound adapter hits HTTP 429 or delivery failure."
              />
              <Toggle
                checked={ext.notifyOnGithubRelease}
                onChange={(checked) => setExt({ ...ext, notifyOnGithubRelease: checked })}
                label="GitHub Release & Milestone Triggers"
                description="Notify when GitHub Watcher detects a release tag or star velocity spike."
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* 2. Projects */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Repository Ingestion & Concurrency</CardTitle>
              </div>
              <CardDescription>
                Global GitHub polling cadence and workflow execution limits.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                type="number"
                min={5}
                max={1440}
                label="GitHub Auto-Scan Interval (minutes)"
                value={settings.githubAutoScanIntervalMinutes}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    githubAutoScanIntervalMinutes: Math.max(5, Number(e.target.value) || 15),
                  })
                }
              />
              <Input
                type="number"
                min={1}
                max={16}
                label="Max Concurrent Workflows"
                value={settings.maxConcurrentWorkflows}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxConcurrentWorkflows: Math.max(1, Number(e.target.value) || 4),
                  })
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Included & Excluded Repositories</CardTitle>
              <CardDescription>
                Toggle promotional eligibility and set relative priority per repository.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {repositories.map((repo) => {
                const priority = ext.repoPriorities[repo.id] ?? 'normal';
                return (
                  <div
                    key={repo.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[var(--text-primary)] font-mono">
                          {repo.fullName}
                        </span>
                        <StatusPill status={repo.promotionStatus} />
                        {repo.primaryLanguage && (
                          <Badge variant="neutral">{repo.primaryLanguage}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {repo.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Select
                        aria-label={`Priority for ${repo.fullName}`}
                        value={priority}
                        onChange={(e) =>
                          setExt({
                            ...ext,
                            repoPriorities: {
                              ...ext.repoPriorities,
                              [repo.id]: e.target.value as 'high' | 'normal' | 'low',
                            },
                          })
                        }
                        options={[
                          { value: 'high', label: 'High Priority' },
                          { value: 'normal', label: 'Normal Priority' },
                          { value: 'low', label: 'Low Priority' },
                        ]}
                        className="h-7 text-xs w-36"
                      />
                      <Toggle
                        checked={repo.promotionEnabled && !repo.excluded}
                        onChange={(checked) => void handleToggleRepoPromotion(repo, checked)}
                        aria-label={`Promote ${repo.fullName}`}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 3. Content */}
      {activeTab === 'content' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Brand Defaults & Generation Limits</CardTitle>
              </div>
              <CardDescription>
                Default voice guardrails, campaign batch sizing, and critic loop caps.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Default Brand Voice Baseline"
                value={ext.defaultBrandVoice}
                onChange={(e) => setExt({ ...ext, defaultBrandVoice: e.target.value })}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  type="number"
                  min={1}
                  max={20}
                  label="Default Campaign Batch Size"
                  value={ext.campaignBatchSize}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      campaignBatchSize: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
                <Input
                  type="number"
                  min={1}
                  max={10}
                  label="Max Revision Loops (Critic)"
                  value={ext.maxRevisionLoops}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      maxRevisionLoops: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quality & Verification Criteria</CardTitle>
              <CardDescription>
                Minimum thresholds enforced before any draft can enter Ready or Scheduled status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  label="Min Overall Quality Score (0–100)"
                  value={settings.minQualityScoreThreshold}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minQualityScoreThreshold: Math.min(
                        100,
                        Math.max(0, Number(e.target.value) || 0),
                      ),
                    })
                  }
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  label="Min Clarity & Human-Tone Score"
                  value={ext.minClarityScore}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      minClarityScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                />
              </div>

              <Toggle
                checked={settings.factCheckRequiredBeforePublish}
                onChange={(checked) =>
                  setSettings({ ...settings, factCheckRequiredBeforePublish: checked })
                }
                label="Require Fact-Checking Agent Sign-Off"
                description="Block publishing if any technical claim, benchmark, or version tag is unverified."
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* 4. Publishing */}
      {activeTab === 'publishing' && policy && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Platform Permissions & Daily Frequency</CardTitle>
              </div>
              <CardDescription>
                Enable autonomous publishing per channel and cap maximum daily posts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ALL_PLATFORMS.map((plat) => {
                const enabled = policy.selectedPlatforms.includes(plat.id);
                const maxDaily = policy.maxDailyPostsPerPlatform[plat.id] ?? 1;
                return (
                  <div
                    key={plat.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <Toggle
                      checked={enabled}
                      onChange={() => togglePolicyPlatform(plat.id)}
                      label={plat.label}
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-[var(--text-muted)]">Max/day</span>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        aria-label={`Max daily posts for ${plat.label}`}
                        value={maxDaily}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            maxDailyPostsPerPlatform: {
                              ...policy.maxDailyPostsPerPlatform,
                              [plat.id]: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="h-7 w-16 text-center font-mono"
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Windows, Duplicate Prevention & Retries</CardTitle>
              <CardDescription>
                Quiet hours, semantic deduplication thresholds, and transient error retry rules.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min={0}
                  max={23}
                  label="Quiet Hours Start (UTC)"
                  value={policy.quietHoursUtc?.startHour ?? 2}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      quietHoursUtc: {
                        startHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                        endHour: policy.quietHoursUtc?.endHour ?? 6,
                      },
                    })
                  }
                />
                <Input
                  type="number"
                  min={0}
                  max={23}
                  label="Quiet Hours End (UTC)"
                  value={policy.quietHoursUtc?.endHour ?? 6}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      quietHoursUtc: {
                        startHour: policy.quietHoursUtc?.startHour ?? 2,
                        endHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                      },
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min={50}
                  max={99}
                  label="Duplicate Similarity Block (%)"
                  value={ext.duplicateSimilarityThreshold}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      duplicateSimilarityThreshold: Math.min(
                        99,
                        Math.max(50, Number(e.target.value) || 82),
                      ),
                    })
                  }
                />
                <Input
                  type="number"
                  min={1}
                  max={365}
                  label="Duplicate Lookback (days)"
                  value={ext.duplicateLookbackDays}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      duplicateLookbackDays: Math.max(1, Number(e.target.value) || 30),
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min={0}
                  max={10}
                  label="Max Publish Retries"
                  value={ext.maxPublishRetries}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      maxPublishRetries: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
                <Select
                  label="Retry Backoff"
                  value={ext.retryBackoffStrategy}
                  onChange={(e) =>
                    setExt({
                      ...ext,
                      retryBackoffStrategy: e.target.value as 'exponential' | 'linear',
                    })
                  }
                  options={[
                    { value: 'exponential', label: 'Exponential (15m / 30m / 60m)' },
                    { value: 'linear', label: 'Linear (15m fixed)' },
                  ]}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 5. Budget Controls */}
      {activeTab === 'budgets' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-[var(--text-muted)]" />
                  <CardTitle>Monthly Spend & Storage Caps</CardTitle>
                </div>
                <ProvenanceBadge provenance="estimated" />
              </div>
              <CardDescription>
                Hard ceilings for AI inference, Stitch design generation, and media storage.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="number"
                min={0}
                label="AI API Monthly Budget (USD)"
                value={ext.aiMonthlyBudgetUsd}
                onChange={(e) =>
                  setExt({ ...ext, aiMonthlyBudgetUsd: Math.max(0, Number(e.target.value) || 0) })
                }
                hint="Simulated Phase 1 estimate: $48.20 / month used."
              />
              <Input
                type="number"
                min={0}
                label="Design Generation Budget (USD)"
                value={ext.designMonthlyBudgetUsd}
                onChange={(e) =>
                  setExt({
                    ...ext,
                    designMonthlyBudgetUsd: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                hint="Simulated Phase 1 estimate: $14.50 / month used."
              />
              <Input
                type="number"
                min={1}
                label="Asset Storage Cap (GB)"
                value={ext.storageBudgetGb}
                onChange={(e) =>
                  setExt({ ...ext, storageBudgetGb: Math.max(1, Number(e.target.value) || 1) })
                }
                hint="Simulated Phase 1 estimate: 0.14 GB used."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Daily & Monthly Volume Limits</CardTitle>
              <CardDescription>
                Prevent runaway agent loops by capping daily LLM calls and monthly outbound posts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="number"
                min={50}
                label="Daily LLM Call Limit"
                value={ext.dailyLlmCallLimit}
                onChange={(e) =>
                  setExt({ ...ext, dailyLlmCallLimit: Math.max(50, Number(e.target.value) || 50) })
                }
              />
              <Input
                type="number"
                min={1}
                label="Monthly Outbound Post Limit"
                value={ext.monthlyPostLimit}
                onChange={(e) =>
                  setExt({ ...ext, monthlyPostLimit: Math.max(1, Number(e.target.value) || 1) })
                }
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* 6. Approval Policies */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Publishing Approval Policy</CardTitle>
              </div>
              <CardDescription>
                Choose how AUSO gates outbound publishing across campaigns, platforms, and risk
                levels.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {APPROVAL_POLICY_OPTIONS.map((opt) => {
                const selected = settings.defaultApprovalPolicy === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() =>
                      setSettings({ ...settings, defaultApprovalPolicy: opt.mode })
                    }
                    className={`flex flex-col items-start gap-1.5 rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {opt.title}
                      </span>
                      {opt.badge && <Badge variant="default">{opt.badge}</Badge>}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {policy && settings.defaultApprovalPolicy === 'manual_selected_campaigns' && (
            <Card>
              <CardHeader>
                <CardTitle>Selected Campaigns Requiring Manual Approval</CardTitle>
                <CardDescription>
                  Posts in checked campaigns will pause at Ready until approved by a human.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {camp.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {camp.category} · {camp.targetPlatforms.join(', ')}
                      </p>
                    </div>
                    <Toggle
                      checked={policy.selectedCampaignIds.includes(camp.id)}
                      onChange={() => togglePolicyCampaign(camp.id)}
                      aria-label={`Require manual approval for ${camp.name}`}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {policy && settings.defaultApprovalPolicy === 'manual_selected_platforms' && (
            <Card>
              <CardHeader>
                <CardTitle>Selected Platforms Requiring Manual Approval</CardTitle>
                <CardDescription>
                  Posts targeting checked platforms will require manual approval before publishing.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_PLATFORMS.map((plat) => (
                  <div
                    key={plat.id}
                    className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {plat.label}
                    </span>
                    <Toggle
                      checked={policy.selectedPlatforms.includes(plat.id)}
                      onChange={() => togglePolicyPlatform(plat.id)}
                      aria-label={`Require manual approval on ${plat.label}`}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {policy && settings.defaultApprovalPolicy === 'manual_high_risk' && (
            <Card>
              <CardHeader>
                <CardTitle>High-Risk Guardrails</CardTitle>
                <CardDescription>
                  High-risk categories include competitive comparisons, unverified benchmarks, and
                  sensitive community replies.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Toggle
                  checked={policy.highRiskRequiresApproval}
                  onChange={(checked) =>
                    setPolicy({ ...policy, highRiskRequiresApproval: checked })
                  }
                  label="Hold all high-risk items for human review"
                  description="Low- and medium-risk posts continue autonomously when quality & fact-check gates pass."
                />
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
