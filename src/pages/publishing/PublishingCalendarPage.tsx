import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  List,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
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
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Toggle,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  ApprovalPolicyMode,
  Campaign,
  CampaignCategory,
  ContentItem,
  ContentVariant,
  Platform,
  PostStatus,
  PublishingAccount,
  PublishingPolicy,
  Repository,
  ScheduledPost,
} from '@/types/domain';

type CalendarViewMode = 'daily' | 'weekly' | 'monthly' | 'list';

const ALL_PLATFORMS: Platform[] = [
  'x',
  'instagram',
  'reddit',
  'linkedin',
  'threads',
  'hackernews',
];

const ALL_POST_STATUSES: PostStatus[] = [
  'idea',
  'researching',
  'draft',
  'generating',
  'revising',
  'quality_evaluation',
  'ready',
  'scheduled',
  'publishing',
  'published',
  'failed',
  'paused',
];

const ALL_CATEGORIES: CampaignCategory[] = [
  'new_product_announcement',
  'feature_launch',
  'product_demo',
  'tutorial',
  'technical_explanation',
  'problem_solution',
  'comparison',
  'use_case',
  'developer_education',
  'project_milestone',
  'community_contribution',
  'evergreen',
];

const PLATFORM_LABELS: Record<Platform, string> = {
  x: 'X (Twitter)',
  instagram: 'Instagram',
  reddit: 'Reddit',
  linkedin: 'LinkedIn',
  threads: 'Threads',
  hackernews: 'Hacker News',
};

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET/CEST)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
];

const APPROVAL_MODE_OPTIONS: Array<{ value: ApprovalPolicyMode; label: string }> = [
  { value: 'autonomous', label: 'Autonomous (No follower/engagement gate)' },
  { value: 'manual_high_risk', label: 'Manual for High-Risk Only' },
  { value: 'manual_selected_platforms', label: 'Manual for Selected Platforms' },
  { value: 'manual_selected_campaigns', label: 'Manual for Selected Campaigns' },
];

interface CalendarEntry {
  id: string;
  title: string;
  platform: Platform;
  repositoryId: string;
  repositoryName: string;
  language: string;
  campaignId: string;
  campaignName: string;
  category: CampaignCategory;
  postStatus: PostStatus;
  scheduledFor: string;
  timezone: string;
  approvalRequired: boolean;
  approved: boolean;
  retryCount: number;
  maxRetries: number;
  lastError: string | null;
  isSimulatedScheduled: boolean;
}

function formatEnumLabel(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function mapScheduledToPostStatus(status: ScheduledPost['status']): PostStatus {
  switch (status) {
    case 'awaiting_approval':
      return 'ready';
    case 'cancelled':
      return 'paused';
    default:
      return status;
  }
}

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 16) + ' UTC';
}

export function PublishingCalendarPage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('weekly');
  const [anchorDate, setAnchorDate] = useState<string>('2026-12-30');

  // Data
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [variants, setVariants] = useState<ContentVariant[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [accounts, setAccounts] = useState<PublishingAccount[]>([]);
  const [policy, setPolicy] = useState<PublishingPolicy | null>(null);

  // Filters
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');

  // Config panel state
  const [showConfigPanel, setShowConfigPanel] = useState(true);
  const [configTimezone, setConfigTimezone] = useState('UTC');
  const [quietStart, setQuietStart] = useState('2');
  const [quietEnd, setQuietEnd] = useState('6');
  const [retryLimit, setRetryLimit] = useState('3');
  const [retryBackoffMinutes, setRetryBackoffMinutes] = useState('15');
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyNotice, setPolicyNotice] = useState<string | null>(null);

  // Schedule Post (Simulated) Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [formRepoId, setFormRepoId] = useState('');
  const [formCampaignId, setFormCampaignId] = useState('');
  const [formContentItemId, setFormContentItemId] = useState('');
  const [formPlatform, setFormPlatform] = useState<Platform>('x');
  const [formDateTime, setFormDateTime] = useState('2026-12-31T15:00');
  const [formTimezone, setFormTimezone] = useState('UTC');
  const [formApprovalRequired, setFormApprovalRequired] = useState(false);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [scheduleBanner, setScheduleBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        schedRes,
        itemsRes,
        reposRes,
        campsRes,
        acctsRes,
        policyRes,
        settingsRes,
      ] = await Promise.all([
        services.publishing.listScheduledPosts(),
        services.content.listItems(),
        services.repositories.list(),
        services.campaigns.list(),
        services.publishing.listAccounts(),
        services.publishing.getPolicy(),
        services.settings.getSettings(),
      ]);

      if (schedRes.error) setError(schedRes.error);
      setScheduledPosts(schedRes.data);
      setContentItems(itemsRes.data);
      setRepositories(reposRes.data);
      setCampaigns(campsRes.data);
      setAccounts(acctsRes.data);
      setPolicy(policyRes.data);
      setConfigTimezone(settingsRes.data.defaultTimezone || 'UTC');
      if (policyRes.data.quietHoursUtc) {
        setQuietStart(String(policyRes.data.quietHoursUtc.startHour));
        setQuietEnd(String(policyRes.data.quietHoursUtc.endHour));
      }

      // Load variants so scheduling modal can pick a valid variantId
      const variantRes = await services.writing.listVariants();
      setVariants(variantRes.data);

      if (reposRes.data.length > 0 && !formRepoId) {
        setFormRepoId(reposRes.data[0].id);
      }
      if (campsRes.data.length > 0 && !formCampaignId) {
        setFormCampaignId(campsRes.data[0].id);
      }
      if (itemsRes.data.length > 0 && !formContentItemId) {
        setFormContentItemId(itemsRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load publishing calendar');
    } finally {
      setLoading(false);
    }
  }, [services, formRepoId, formCampaignId, formContentItemId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoMap = useMemo(
    () => new Map(repositories.map((r) => [r.id, r])),
    [repositories],
  );
  const campaignMap = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c])),
    [campaigns],
  );
  const contentMap = useMemo(
    () => new Map(contentItems.map((ci) => [ci.id, ci])),
    [contentItems],
  );

  // Build unified calendar entries from scheduled posts + unscheduled pipeline items
  const allEntries = useMemo<CalendarEntry[]>(() => {
    const scheduledContentIds = new Set(scheduledPosts.map((sp) => sp.contentItemId));

    const fromScheduled: CalendarEntry[] = scheduledPosts.map((sp) => {
      const repo = repoMap.get(sp.repositoryId);
      const camp = campaignMap.get(sp.campaignId);
      const item = contentMap.get(sp.contentItemId);
      return {
        id: sp.id,
        title: item?.title ?? `Scheduled ${PLATFORM_LABELS[sp.platform]} Post`,
        platform: sp.platform,
        repositoryId: sp.repositoryId,
        repositoryName: repo?.name ?? sp.repositoryId,
        language: repo?.primaryLanguage ?? 'Unknown',
        campaignId: sp.campaignId,
        campaignName: camp?.name ?? sp.campaignId,
        category: item?.category ?? camp?.category ?? 'evergreen',
        postStatus: mapScheduledToPostStatus(sp.status),
        scheduledFor: sp.scheduledFor,
        timezone: sp.timezone,
        approvalRequired: sp.approvalRequired,
        approved: sp.approved,
        retryCount: sp.retryCount,
        maxRetries: sp.maxRetries,
        lastError: sp.lastError,
        isSimulatedScheduled: true,
      };
    });

    const fromPipeline: CalendarEntry[] = contentItems
      .filter((ci) => !scheduledContentIds.has(ci.id))
      .map((ci) => {
        const repo = repoMap.get(ci.repositoryId);
        const camp = campaignMap.get(ci.campaignId);
        const primaryPlatform = ci.targetPlatforms[0] ?? 'x';
        return {
          id: `ci-${ci.id}`,
          title: ci.title,
          platform: primaryPlatform,
          repositoryId: ci.repositoryId,
          repositoryName: repo?.name ?? ci.repositoryId,
          language: repo?.primaryLanguage ?? 'Unknown',
          campaignId: ci.campaignId,
          campaignName: camp?.name ?? ci.campaignId,
          category: ci.category,
          postStatus: ci.status,
          scheduledFor: ci.updatedAt,
          timezone: configTimezone,
          approvalRequired: ci.requiresApproval,
          approved: Boolean(ci.approvedAt),
          retryCount: 0,
          maxRetries: Number(retryLimit) || 3,
          lastError: null,
          isSimulatedScheduled: false,
        };
      });

    return [...fromScheduled, ...fromPipeline].sort((a, b) =>
      a.scheduledFor.localeCompare(b.scheduledFor),
    );
  }, [scheduledPosts, contentItems, repoMap, campaignMap, contentMap, configTimezone, retryLimit]);

  const availableLanguages = useMemo(() => {
    const langs = new Set<string>();
    for (const r of repositories) {
      if (r.primaryLanguage) langs.add(r.primaryLanguage);
    }
    return Array.from(langs).sort();
  }, [repositories]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (platformFilter !== 'all' && entry.platform !== platformFilter) return false;
      if (projectFilter !== 'all' && entry.repositoryId !== projectFilter) return false;
      if (campaignFilter !== 'all' && entry.campaignId !== campaignFilter) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && entry.postStatus !== statusFilter) return false;
      if (languageFilter !== 'all' && entry.language !== languageFilter) return false;
      return true;
    });
  }, [
    allEntries,
    platformFilter,
    projectFilter,
    campaignFilter,
    categoryFilter,
    statusFilter,
    languageFilter,
  ]);

  const resetFilters = () => {
    setPlatformFilter('all');
    setProjectFilter('all');
    setCampaignFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setLanguageFilter('all');
  };

  // Date navigation helpers
  const shiftAnchorDate = (days: number) => {
    const d = new Date(`${anchorDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    setAnchorDate(d.toISOString().slice(0, 10));
  };

  const weekDays = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00Z`);
    const dayOfWeek = base.getUTCDay(); // 0 Sun .. 6 Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(base);
    monday.setUTCDate(base.getUTCDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setUTCDate(monday.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [anchorDate]);

  const monthDays = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00Z`);
    const year = base.getUTCFullYear();
    const month = base.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const last = new Date(Date.UTC(year, month + 1, 0));
    const startPad = first.getUTCDay() === 0 ? 6 : first.getUTCDay() - 1;
    const cells: Array<{ dateKey: string; inMonth: boolean }> = [];
    for (let i = -startPad; i < last.getUTCDate(); i++) {
      const d = new Date(Date.UTC(year, month, i + 1));
      cells.push({
        dateKey: d.toISOString().slice(0, 10),
        inMonth: d.getUTCMonth() === month,
      });
    }
    while (cells.length % 7 !== 0) {
      const lastCell = new Date(`${cells[cells.length - 1].dateKey}T00:00:00Z`);
      lastCell.setUTCDate(lastCell.getUTCDate() + 1);
      cells.push({ dateKey: lastCell.toISOString().slice(0, 10), inMonth: false });
    }
    return cells;
  }, [anchorDate]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of filteredEntries) {
      const key = toDateKey(entry.scheduledFor);
      const existing = map.get(key) ?? [];
      existing.push(entry);
      map.set(key, existing);
    }
    return map;
  }, [filteredEntries]);

  const handleSavePolicy = async () => {
    if (!policy) return;
    setSavingPolicy(true);
    setPolicyNotice(null);
    try {
      const startHour = Math.max(0, Math.min(23, Number(quietStart) || 0));
      const endHour = Math.max(0, Math.min(23, Number(quietEnd) || 0));
      const res = await services.publishing.updatePolicy({
        mode: policy.mode,
        highRiskRequiresApproval: policy.highRiskRequiresApproval,
        quietHoursUtc: { startHour, endHour },
        maxDailyPostsPerPlatform: policy.maxDailyPostsPerPlatform,
      });
      setPolicy(res.data);
      setPolicyNotice('Publishing configuration updated (simulated workspace state).');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formRepoId || !formCampaignId || !formContentItemId) return;
    setSubmittingSchedule(true);
    setScheduleBanner(null);
    try {
      const matchingAccount =
        accounts.find((a) => a.platform === formPlatform) ?? accounts[0];
      const matchingVariant =
        variants.find(
          (v) => v.contentItemId === formContentItemId && v.platform === formPlatform,
        ) ??
        variants.find((v) => v.contentItemId === formContentItemId) ??
        variants[0];

      const isoDate = new Date(formDateTime).toISOString();
      const res = await services.publishing.schedulePost({
        repositoryId: formRepoId,
        campaignId: formCampaignId,
        contentItemId: formContentItemId,
        variantId: matchingVariant?.id ?? `var-sim-${Date.now()}`,
        accountId: matchingAccount?.id ?? `acc-${formPlatform}`,
        platform: formPlatform,
        scheduledFor: isoDate,
        timezone: formTimezone,
        approvalRequired: formApprovalRequired,
      });

      setScheduledPosts((prev) => [res.data, ...prev]);
      setAnchorDate(toDateKey(res.data.scheduledFor));
      setScheduleModalOpen(false);
      setScheduleBanner(
        `Simulated post scheduled for ${PLATFORM_LABELS[formPlatform]} on ${toDateKey(res.data.scheduledFor)} (${res.data.status}).`,
      );
    } finally {
      setSubmittingSchedule(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Publishing Calendar"
        description="Coordinate multi-platform release schedules, autonomous publishing windows, and simulated post queuing across repositories."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfigPanel((prev) => !prev)}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{showConfigPanel ? 'Hide Config' : 'Publishing Config'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setScheduleModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Schedule Post (Simulated)</span>
            </Button>
          </>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40">
          <CardContent className="flex items-center justify-between gap-3 py-3 text-xs text-[var(--status-danger)]">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void loadData()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {scheduleBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-info)]/30 bg-[var(--status-info)]/10 px-4 py-2.5 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--status-info)] shrink-0" />
            <span>{scheduleBanner}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setScheduleBanner(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Autonomous Policy Banner */}
      <Card>
        <CardContent className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 text-[var(--status-success)] shrink-0" />
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Autonomous Publishing Policy Active
                </span>
                <Badge variant="success">NO minimum follower/engagement threshold required</Badge>
                {policy && <StatusPill status={policy.mode} />}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                New and emerging repositories publish on release and cadence triggers without any
                follower-count or baseline-engagement gate. Quality &amp; diff-grounded fact-check
                gates remain enforced.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5" />
            <span>TZ: {configTimezone}</span>
          </div>
        </CardContent>
      </Card>

      {/* Publishing Configuration Panel */}
      {showConfigPanel && policy && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Publishing Configuration</CardTitle>
              <CardDescription>
                Configure time zone, quiet/publishing windows, daily platform limits, retry policy,
                and autonomous approval mode.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              loading={savingPolicy}
              onClick={handleSavePolicy}
            >
              Save Policy
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {policyNotice && (
              <p className="rounded-md border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-3 py-1.5 text-xs text-[var(--status-success)]">
                {policyNotice}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Time Zone"
                value={configTimezone}
                onChange={(e) => setConfigTimezone(e.target.value)}
                options={TIMEZONE_OPTIONS}
              />
              <Select
                label="Approval Policy Mode"
                value={policy.mode}
                onChange={(e) =>
                  setPolicy({ ...policy, mode: e.target.value as ApprovalPolicyMode })
                }
                options={APPROVAL_MODE_OPTIONS}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Quiet Start (UTC hr)"
                  type="number"
                  min={0}
                  max={23}
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                />
                <Input
                  label="Quiet End (UTC hr)"
                  type="number"
                  min={0}
                  max={23}
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Max Retries"
                  type="number"
                  min={0}
                  max={10}
                  value={retryLimit}
                  onChange={(e) => setRetryLimit(e.target.value)}
                />
                <Input
                  label="Retry Backoff (m)"
                  type="number"
                  min={1}
                  max={120}
                  value={retryBackoffMinutes}
                  onChange={(e) => setRetryBackoffMinutes(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-3 lg:grid-cols-2">
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Daily Posting Frequency Limits (per Platform)
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {ALL_PLATFORMS.map((plat) => (
                    <Input
                      key={plat}
                      label={plat.toUpperCase()}
                      type="number"
                      min={0}
                      max={20}
                      value={String(policy.maxDailyPostsPerPlatform[plat] ?? 1)}
                      onChange={(e) =>
                        setPolicy({
                          ...policy,
                          maxDailyPostsPerPlatform: {
                            ...policy.maxDailyPostsPerPlatform,
                            [plat]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                <Toggle
                  checked={policy.highRiskRequiresApproval}
                  onChange={(checked) =>
                    setPolicy({ ...policy, highRiskRequiresApproval: checked })
                  }
                  label="Require human sign-off for high-risk posts"
                  description="Low and medium-risk posts publish autonomously with zero follower or engagement threshold."
                />
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>
                    Active publishing window: {quietEnd.padStart(2, '0')}:00–
                    {quietStart.padStart(2, '0')}:00 UTC
                  </span>
                  <span>
                    Retry policy: {retryLimit} attempts / {retryBackoffMinutes}m backoff
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters & View Switcher */}
      <Card>
        <CardContent className="space-y-3 py-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* View Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 w-fit">
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'list', label: 'List' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === mode.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode.id === 'list' ? (
                    <List className="h-3.5 w-3.5" />
                  ) : (
                    <CalendarIcon className="h-3.5 w-3.5" />
                  )}
                  <span>{mode.label}</span>
                </button>
              ))}
            </div>

            {/* Date Navigation */}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  shiftAnchorDate(
                    viewMode === 'daily' ? -1 : viewMode === 'weekly' ? -7 : -30,
                  )
                }
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Input
                type="date"
                aria-label="Calendar anchor date"
                value={anchorDate}
                onChange={(e) => e.target.value && setAnchorDate(e.target.value)}
                wrapperClassName="w-40"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  shiftAnchorDate(
                    viewMode === 'daily' ? 1 : viewMode === 'weekly' ? 7 : 30,
                  )
                }
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </Button>
            </div>
          </div>

          {/* 6 Filters */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <Select
              label="Platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Platforms' },
                ...ALL_PLATFORMS.map((p) => ({ value: p, label: PLATFORM_LABELS[p] })),
              ]}
            />
            <Select
              label="Project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Projects' },
                ...repositories.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
            <Select
              label="Campaign"
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Campaigns' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              label="Content Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Categories' },
                ...ALL_CATEGORIES.map((cat) => ({
                  value: cat,
                  label: formatEnumLabel(cat),
                })),
              ]}
            />
            <Select
              label="Publication Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All 12 Statuses' },
                ...ALL_POST_STATUSES.map((st) => ({
                  value: st,
                  label: formatEnumLabel(st),
                })),
              ]}
            />
            <Select
              label="Language"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Languages' },
                ...availableLanguages.map((lang) => ({ value: lang, label: lang })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* Calendar / List Content */}
      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-[var(--text-muted)]">
            Loading publishing calendar...
          </CardContent>
        </Card>
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={<Filter className="h-6 w-6" />}
          title="No posts match the current filters"
          description="Try clearing one or more filters or schedule a new simulated post."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Clear Filters
            </Button>
          }
        />
      ) : (
        <>
          {viewMode === 'daily' && (
            <Card>
              <CardHeader>
                <CardTitle>Daily Schedule — {anchorDate}</CardTitle>
                <CardDescription>
                  {(entriesByDate.get(anchorDate) ?? []).length} entries on this date
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(entriesByDate.get(anchorDate) ?? []).length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No posts scheduled for {anchorDate}.
                  </p>
                ) : (
                  (entriesByDate.get(anchorDate) ?? []).map((entry) => (
                    <CalendarEntryRow key={entry.id} entry={entry} />
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {viewMode === 'weekly' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
              {weekDays.map((day) => {
                const items = entriesByDate.get(day) ?? [];
                const isAnchor = day === anchorDate;
                return (
                  <Card
                    key={day}
                    className={
                      isAnchor ? 'border-[var(--accent-primary)]' : undefined
                    }
                  >
                    <CardHeader className="px-3 py-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {day.slice(5)}
                        </span>
                        <Badge variant={items.length > 0 ? 'info' : 'neutral'}>
                          {items.length}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 p-2.5">
                      {items.length === 0 ? (
                        <p className="py-4 text-center text-[11px] text-[var(--text-muted)]">
                          Empty
                        </p>
                      ) : (
                        items.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <Badge variant="default">
                                {entry.platform.toUpperCase()}
                              </Badge>
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                {formatShortTime(entry.scheduledFor).slice(0, 5)}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-[var(--text-primary)] line-clamp-2">
                              {entry.title}
                            </p>
                            <StatusPill status={entry.postStatus} />
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {viewMode === 'monthly' && (
            <Card>
              <CardHeader>
                <CardTitle>Monthly Overview — {anchorDate.slice(0, 7)}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[var(--text-muted)] pb-1.5">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {monthDays.map((cell) => {
                    const items = entriesByDate.get(cell.dateKey) ?? [];
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => {
                          setAnchorDate(cell.dateKey);
                          setViewMode('daily');
                        }}
                        className={`min-h-[84px] rounded-md border p-1.5 text-left transition-colors cursor-pointer ${
                          cell.dateKey === anchorDate
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                        } ${!cell.inMonth ? 'opacity-45' : ''}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-[var(--text-primary)]">
                            {cell.dateKey.slice(8)}
                          </span>
                          {items.length > 0 && (
                            <Badge variant="info">{items.length}</Badge>
                          )}
                        </div>
                        <div className="mt-1 space-y-1">
                          {items.slice(0, 2).map((item) => (
                            <div
                              key={item.id}
                              className="truncate rounded bg-[var(--bg-elevated)] px-1 py-0.5 text-[10px] text-[var(--text-secondary)]"
                            >
                              {item.platform.toUpperCase()}: {item.title}
                            </div>
                          ))}
                          {items.length > 2 && (
                            <div className="text-[10px] text-[var(--text-muted)]">
                              +{items.length - 2} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {viewMode === 'list' && (
            <Card>
              <CardHeader>
                <CardTitle>All Filtered Entries ({filteredEntries.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {filteredEntries.map((entry) => (
                  <CalendarEntryRow key={entry.id} entry={entry} />
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Schedule Post (Simulated) Modal */}
      <Modal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title="Schedule Post (Simulated)"
        description="Queues a simulated scheduled post in the local workspace store without calling external platform APIs."
        size="lg"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Project / Repository"
              required
              value={formRepoId}
              onChange={(e) => setFormRepoId(e.target.value)}
              options={repositories.map((r) => ({
                value: r.id,
                label: `${r.name} (${r.primaryLanguage ?? 'N/A'})`,
              }))}
            />
            <Select
              label="Campaign"
              required
              value={formCampaignId}
              onChange={(e) => setFormCampaignId(e.target.value)}
              options={campaigns.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          </div>

          <Select
            label="Content Item"
            required
            value={formContentItemId}
            onChange={(e) => setFormContentItemId(e.target.value)}
            options={contentItems.map((ci) => ({
              value: ci.id,
              label: `${ci.title} [${formatEnumLabel(ci.status)}]`,
            }))}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Platform"
              value={formPlatform}
              onChange={(e) => setFormPlatform(e.target.value as Platform)}
              options={ALL_PLATFORMS.map((p) => ({
                value: p,
                label: PLATFORM_LABELS[p],
              }))}
            />
            <Input
              label="Scheduled Time"
              type="datetime-local"
              required
              value={formDateTime}
              onChange={(e) => setFormDateTime(e.target.value)}
            />
            <Select
              label="Timezone"
              value={formTimezone}
              onChange={(e) => setFormTimezone(e.target.value)}
              options={TIMEZONE_OPTIONS}
            />
          </div>

          <Toggle
            checked={formApprovalRequired}
            onChange={setFormApprovalRequired}
            label="Require manual approval before publishing"
            description="Unchecked by default under AUSO's autonomous policy (no follower/engagement threshold)."
          />

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setScheduleModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submittingSchedule}>
              Schedule Post (Simulated)
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function CalendarEntryRow({ entry }: { entry: CalendarEntry }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{PLATFORM_LABELS[entry.platform]}</Badge>
          <StatusPill status={entry.postStatus} />
          <Badge variant="neutral">{formatEnumLabel(entry.category)}</Badge>
          <Badge variant="neutral">{entry.language}</Badge>
          {entry.isSimulatedScheduled && (
            <Badge variant="info">Simulated Queue</Badge>
          )}
        </div>
        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
          {entry.title}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)]">
          {entry.repositoryName} · {entry.campaignName}
          {entry.lastError && (
            <span className="ml-2 text-[var(--status-danger)]">
              Error: {entry.lastError}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono text-[var(--text-muted)]">
        <span>{toDateKey(entry.scheduledFor)}</span>
        <span>{formatShortTime(entry.scheduledFor)}</span>
      </div>
    </div>
  );
}
