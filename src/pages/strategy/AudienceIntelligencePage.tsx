import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, GitBranch, Globe, Search, Target, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Drawer,
  EmptyState,
  Input,
  MetricCard,
  PageHeader,
  Select,
  StatusPill,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import { mockAudienceProfiles } from '@/data/mockData';
import type { AudienceProfile, Platform, Repository } from '@/types/domain';

const EXPERIENCE_LABELS: Record<AudienceProfile['experienceLevel'], string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  senior: 'Senior',
  staff_plus: 'Staff / Principal',
  mixed: 'Mixed Depth',
};

const PLATFORM_LABELS: Record<Platform, string> = {
  x: 'X',
  reddit: 'Reddit',
  hackernews: 'Hacker News',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  threads: 'Threads',
};

function inferRegionSegment(activeHoursUtc: string[]): {
  region: string;
  languages: string[];
} {
  const joined = activeHoursUtc.join(' ');
  if (joined.includes('12:00') || joined.includes('13:00')) {
    return {
      region: 'EU / UK + US East Overlap',
      languages: ['English', 'German', 'French'],
    };
  }
  if (joined.includes('14:00') || joined.includes('15:00')) {
    return {
      region: 'North America + Western Europe',
      languages: ['English', 'Spanish'],
    };
  }
  return {
    region: 'Global Distributed',
    languages: ['English'],
  };
}

export function AudienceIntelligencePage() {
  const services = useServices();
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [personas] = useState<AudienceProfile[]>(mockAudienceProfiles);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [depthFilter, setDepthFilter] = useState<'all' | AudienceProfile['experienceLevel']>('all');
  const [selectedPersona, setSelectedPersona] = useState<AudienceProfile | null>(null);

  const loadRepos = useCallback(async () => {
    setError(null);
    try {
      const res = await services.repositories.list();
      if (res.error) {
        setError(res.error);
      } else {
        setRepositories(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load repositories.');
    }
  }, [services]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    repoFilter !== 'all' ||
    platformFilter !== 'all' ||
    depthFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setRepoFilter('all');
    setPlatformFilter('all');
    setDepthFilter('all');
  };

  useEffect(() => {
    void loadRepos();
  }, [loadRepos]);

  const repoById = useMemo(() => {
    const map = new Map<string, Repository>();
    for (const r of repositories) map.set(r.id, r);
    return map;
  }, [repositories]);

  const filteredPersonas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return personas.filter((p) => {
      if (repoFilter !== 'all' && p.repositoryId !== repoFilter) return false;
      if (platformFilter !== 'all' && !p.primaryPlatforms.includes(platformFilter)) return false;
      if (depthFilter !== 'all' && p.experienceLevel !== depthFilter) return false;
      if (q) {
        const repoName = p.repositoryId ? repoById.get(p.repositoryId)?.fullName ?? '' : '';
        const haystack = [
          p.name,
          p.roleTitle,
          repoName,
          ...p.technicalInterests,
          ...p.painPoints,
          ...p.decisionDrivers,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [personas, repoFilter, platformFilter, depthFilter, search, repoById]);

  const avgReach = useMemo(() => {
    if (personas.length === 0) return 0;
    return Math.round(personas.reduce((acc, p) => acc + p.estimatedReachScore, 0) / personas.length);
  }, [personas]);

  const uniquePlatforms = useMemo(() => {
    const set = new Set<Platform>();
    personas.forEach((p) => p.primaryPlatforms.forEach((pl) => set.add(pl)));
    return set.size;
  }, [personas]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audience Intelligence"
        description="Developer personas, technical pain points, preferred platforms, depth segments, and repository relevance."
        badge={<Badge variant="default">{personas.length} Personas</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Active Developer Personas"
          value={personas.filter((p) => p.status === 'active').length}
          provenance="demo"
        />
        <MetricCard
          label="Avg. Reach Score"
          value={`${avgReach}/100`}
          provenance="estimated"
        />
        <MetricCard label="Covered Platforms" value={uniquePlatforms} provenance="demo" />
        <MetricCard
          label="Mapped Repositories"
          value={new Set(personas.map((p) => p.repositoryId).filter(Boolean)).size}
          provenance="demo"
        />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search personas, pain points, stack..."
                className="pl-8"
              />
            </div>
            <Select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Repositories' },
                ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
              ]}
            />
            <Select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | Platform)}
              options={[
                { value: 'all', label: 'All Platforms' },
                ...Object.entries(PLATFORM_LABELS).map(([value, label]) => ({ value, label })),
              ]}
            />
            <Select
              value={depthFilter}
              onChange={(e) =>
                setDepthFilter(e.target.value as 'all' | AudienceProfile['experienceLevel'])
              }
              options={[
                { value: 'all', label: 'All Technical Depths' },
                ...Object.entries(EXPERIENCE_LABELS).map(([value, label]) => ({ value, label })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadRepos()}>
            Retry
          </Button>
        </div>
      )}

      {/* Persona Cards */}
      {filteredPersonas.length === 0 ? (
        <EmptyState
          icon={<Users className="h-4 w-4" />}
          title="No personas match your filters"
          description="Clear one or more filters to inspect all developer audience segments."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPersonas.map((persona) => {
            const repo = persona.repositoryId ? repoById.get(persona.repositoryId) : null;
            const segment = inferRegionSegment(persona.activeHoursUtc);

            return (
              <Card
                key={persona.id}
                onClick={() => setSelectedPersona(persona)}
                className="cursor-pointer hover:border-[var(--border-strong)] transition-colors"
              >
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="truncate">{persona.name}</CardTitle>
                      <StatusPill status={persona.status} />
                    </div>
                    <CardDescription>
                      {persona.roleTitle} · {EXPERIENCE_LABELS[persona.experienceLevel]}
                    </CardDescription>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-mono font-semibold tabular-nums text-[var(--accent-primary)]">
                      {persona.estimatedReachScore}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Reach
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3.5">
                  {/* Repository Relevance & Region */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono">
                      <GitBranch className="h-3 w-3 text-[var(--text-muted)]" />
                      {repo ? repo.fullName : 'Global / Cross-Repo'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5">
                      <Globe className="h-3 w-3 text-[var(--text-muted)]" />
                      {segment.region} ({segment.languages.join(', ')})
                    </span>
                  </div>

                  {/* Preferred Platforms & Technical Interests */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--text-muted)]">
                      Preferred Platforms & Stack
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {persona.primaryPlatforms.map((pl) => (
                        <Badge key={pl} variant="default">
                          {PLATFORM_LABELS[pl]}
                        </Badge>
                      ))}
                      {persona.technicalInterests.slice(0, 4).map((tech) => (
                        <Badge key={tech} variant="neutral">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Pain Points */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-[var(--text-muted)]">
                      Core Pain Points
                    </div>
                    <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                      {persona.painPoints.map((pain) => (
                        <li key={pain} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1 w-1 rounded-full bg-[var(--status-warning)] shrink-0" />
                          <span>{pain}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Active Hours */}
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      UTC {persona.activeHoursUtc.join(', ')}
                    </span>
                    <span>Formats: {persona.preferredFormats.join(', ').replace(/_/g, ' ')}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Persona Detail Drawer */}
      <Drawer
        open={Boolean(selectedPersona)}
        onClose={() => setSelectedPersona(null)}
        title={selectedPersona?.name ?? 'Persona Details'}
        description={
          selectedPersona
            ? `${selectedPersona.roleTitle} · ${EXPERIENCE_LABELS[selectedPersona.experienceLevel]}`
            : undefined
        }
        width="lg"
      >
        {selectedPersona && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={selectedPersona.status} />
              <Badge variant="info">Reach Score: {selectedPersona.estimatedReachScore}/100</Badge>
              <Badge variant="neutral">
                {selectedPersona.repositoryId
                  ? repoById.get(selectedPersona.repositoryId)?.fullName ??
                    selectedPersona.repositoryId
                  : 'Global Persona'}
              </Badge>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-[var(--accent-primary)]" />
                  Pain Points & Decision Drivers
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Pain Points
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-[var(--text-primary)]">
                    {selectedPersona.painPoints.map((p) => (
                      <li key={p}>• {p}</li>
                    ))}
                  </ul>
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Decision Drivers
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedPersona.decisionDrivers.map((d) => (
                      <Badge key={d} variant="success">
                        {d}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Channel, Format & Region Segments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Primary Platforms: </span>
                  <span className="font-medium">
                    {selectedPersona.primaryPlatforms.map((p) => PLATFORM_LABELS[p]).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Preferred Formats: </span>
                  <span className="font-medium">
                    {selectedPersona.preferredFormats.join(', ').replace(/_/g, ' ')}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Region / Language Segment: </span>
                  <span className="font-medium">
                    {inferRegionSegment(selectedPersona.activeHoursUtc).region} (
                    {inferRegionSegment(selectedPersona.activeHoursUtc).languages.join(', ')})
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Active Windows (UTC): </span>
                  <span className="font-mono">{selectedPersona.activeHoursUtc.join(', ')}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </Drawer>
    </div>
  );
}
