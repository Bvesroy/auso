import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Palette,
  RefreshCw,
  Save,
  Sparkles,
  Type,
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
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  Textarea,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type { BrandColorPalette, BrandIdentity, Repository } from '@/types/domain';

const PALETTE_KEYS: Array<{ key: keyof BrandColorPalette; label: string }> = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
  { key: 'background', label: 'Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'textPrimary', label: 'Text Primary' },
  { key: 'textMuted', label: 'Text Muted' },
];

function linesToArray(value: string): string[] {
  return value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function commaToArray(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function BrandIdentityPage() {
  const services = useServices();

  const [master, setMaster] = useState<BrandIdentity | null>(null);
  const [projectIdentities, setProjectIdentities] = useState<BrandIdentity[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const [activeTier, setActiveTier] = useState<'master' | 'project'>('master');
  const [selectedProjectIdentityId, setSelectedProjectIdentityId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable draft state
  const [draft, setDraft] = useState<BrandIdentity | null>(null);

  const loadBrands = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [masterRes, projRes, repoRes] = await Promise.all([
        services.brand.getMasterIdentity(),
        services.brand.listProjectIdentities(),
        services.repositories.list(),
      ]);
      if (masterRes.error) setError(masterRes.error);
      else setMaster(masterRes.data);
      if (projRes.error) setError((prev) => prev ?? projRes.error ?? null);
      else setProjectIdentities(projRes.data);
      if (repoRes.error) setError((prev) => prev ?? repoRes.error ?? null);
      else setRepositories(repoRes.data);
      if (projRes.data[0]) {
        setSelectedProjectIdentityId((prev) => prev || projRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load brand identities.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  const activeIdentity = useMemo(() => {
    if (activeTier === 'master') return master;
    return (
      projectIdentities.find((p) => p.id === selectedProjectIdentityId) ??
      projectIdentities[0] ??
      null
    );
  }, [activeTier, master, projectIdentities, selectedProjectIdentityId]);

  useEffect(() => {
    if (activeIdentity) {
      setDraft(structuredClone(activeIdentity));
      setSavedNotice(null);
    }
  }, [activeIdentity]);

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const updates = {
        name: draft.name,
        tagline: draft.tagline,
        palette: draft.palette,
        typography: draft.typography,
        voice: draft.voice,
        visualMotifs: draft.visualMotifs,
        status: draft.status,
      };
      if (draft.scope === 'master') {
        const res = await services.brand.updateMasterIdentity(updates);
        if (res.error) {
          setError(res.error);
          return;
        }
        setMaster(res.data);
      } else {
        const res = await services.brand.updateProjectIdentity(draft.id, updates);
        if (res.error) {
          setError(res.error);
          return;
        }
        setProjectIdentities((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item)),
        );
      }
      setSavedNotice(`Saved ${draft.name} at ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save brand identity.');
    } finally {
      setSaving(false);
    }
  };

  const repoNameForIdentity = (repoId: string | null) => {
    if (!repoId) return 'Global';
    return repositories.find((r) => r.id === repoId)?.fullName ?? repoId;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Identity"
        description="Two-tier persistent brand system: Master Identity guidelines inherited and specialized by Per-Project Identities."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadBrands()}
              loading={loading}
            >
              Reload
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Save className="h-3.5 w-3.5" />}
              onClick={() => void handleSave()}
              loading={saving}
              disabled={!draft}
            >
              Save Identity
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadBrands()}>
            Retry
          </Button>
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--status-success)]/35 bg-[var(--status-success)]/10 px-4 py-2 text-xs text-[var(--status-success)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'master', label: 'Master Brand Identity', count: master ? 1 : 0 },
          {
            id: 'project',
            label: 'Per-Project Identities',
            count: projectIdentities.length,
          },
        ]}
        activeTab={activeTier}
        onChange={(id) => setActiveTier(id as 'master' | 'project')}
      />

      {activeTier === 'project' && projectIdentities.length > 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="w-full max-w-sm">
              <Select
                label="Select Project Identity"
                value={selectedProjectIdentityId}
                onChange={(e) => setSelectedProjectIdentityId(e.target.value)}
                options={projectIdentities.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${repoNameForIdentity(p.repositoryId)})`,
                }))}
              />
            </div>
            {draft?.inheritsFromMasterId && (
              <Badge variant="info">
                Inherits from Master ({draft.inheritsFromMasterId})
              </Badge>
            )}
          </CardContent>
        </Card>
      )}

      {!draft ? (
        <EmptyState
          icon={<Palette className="h-5 w-5" />}
          title="No brand identity found"
          description="Master or project brand identity data is not yet loaded."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Visual Brand Guide Preview Card */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>{draft.name}</CardTitle>
                    <CardDescription>{draft.tagline}</CardDescription>
                  </div>
                  <StatusPill status={draft.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Logo SVG Preview */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Logo Mark
                  </span>
                  <div
                    className="flex h-28 items-center justify-center rounded-lg border border-[var(--border-subtle)] p-4 [&>svg]:max-h-16 [&>svg]:w-auto"
                    style={{ backgroundColor: draft.palette.background }}
                  >
                    {draft.logoSvg ? (
                      <div
                        className="flex items-center justify-center [&>svg]:max-h-16 [&>svg]:w-auto"
                        dangerouslySetInnerHTML={{ __html: draft.logoSvg }}
                      />
                    ) : (
                      <span
                        className="text-base font-bold tracking-tight"
                        style={{ color: draft.palette.textPrimary }}
                      >
                        {draft.name}
                      </span>
                    )}
                  </div>
                </div>

                {/* Color Swatches */}
                <div className="space-y-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Color Swatches
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PALETTE_KEYS.map(({ key, label }) => (
                      <div
                        key={key}
                        className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
                      >
                        <span
                          className="h-6 w-6 rounded border border-black/15 shrink-0"
                          style={{ backgroundColor: draft.palette[key] }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                            {label}
                          </div>
                          <div className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                            {draft.palette[key]}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Typography Preview */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    <Type className="h-3.5 w-3.5" />
                    <span>Typography</span>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        Heading: {draft.typography.headingFont}
                      </span>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        Deterministic Developer Tooling
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        Body: {draft.typography.bodyFont}
                      </span>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Built for verifiable workflows without marketing fluff.
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        Mono: {draft.typography.monoFont}
                      </span>
                      <p className="font-mono text-xs text-[var(--accent-primary)]">
                        npx auso verify --strict
                      </p>
                    </div>
                  </div>
                </div>

                {/* Voice & Prohibited Styles */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Writing Voice</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {draft.voice.toneKeywords.map((kw) => (
                      <Badge key={kw} variant="default">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {draft.voice.writingStyle}
                  </p>
                </div>

                <div className="space-y-2 rounded-lg border border-[var(--status-danger)]/25 bg-[var(--status-danger)]/5 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--status-danger)]">
                    <Ban className="h-3.5 w-3.5" />
                    <span>Prohibited Styles & Anti-Hype Rules</span>
                  </div>
                  <ul className="list-disc pl-4 text-[11px] text-[var(--text-secondary)] space-y-0.5">
                    {draft.voice.dontList.map((rule, idx) => (
                      <li key={`dont-${idx}`}>{rule}</li>
                    ))}
                    {draft.voice.antiHypeRules.map((rule, idx) => (
                      <li key={`hype-${idx}`}>{rule}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Editable Rules Form */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle>Edit Brand Guidelines & Rules</CardTitle>
                <CardDescription>
                  Changes persist via `services.brand.*` and immediately update the live visual guide.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Brand Name"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                  <Input
                    label="Tagline"
                    value={draft.tagline}
                    onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {PALETTE_KEYS.slice(0, 4).map(({ key, label }) => (
                    <Input
                      key={key}
                      label={`${label} Hex`}
                      value={draft.palette[key]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          palette: { ...draft.palette, [key]: e.target.value },
                        })
                      }
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Heading Font"
                    value={draft.typography.headingFont}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        typography: { ...draft.typography, headingFont: e.target.value },
                      })
                    }
                  />
                  <Input
                    label="Body Font"
                    value={draft.typography.bodyFont}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        typography: { ...draft.typography, bodyFont: e.target.value },
                      })
                    }
                  />
                  <Input
                    label="Mono Font"
                    value={draft.typography.monoFont}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        typography: { ...draft.typography, monoFont: e.target.value },
                      })
                    }
                  />
                </div>

                <Input
                  label="Tone Keywords (comma-separated)"
                  value={draft.voice.toneKeywords.join(', ')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      voice: {
                        ...draft.voice,
                        toneKeywords: commaToArray(e.target.value),
                      },
                    })
                  }
                />

                <Textarea
                  label="Writing Style"
                  rows={2}
                  value={draft.voice.writingStyle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      voice: { ...draft.voice, writingStyle: e.target.value },
                    })
                  }
                />

                <Input
                  label="Preferred CTA Style"
                  value={draft.voice.preferredCtaStyle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      voice: { ...draft.voice, preferredCtaStyle: e.target.value },
                    })
                  }
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Textarea
                    label="Do List (one rule per line)"
                    rows={4}
                    value={draft.voice.doList.join('\n')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        voice: { ...draft.voice, doList: linesToArray(e.target.value) },
                      })
                    }
                  />
                  <Textarea
                    label="Prohibited Styles / Don't List (one per line)"
                    rows={4}
                    value={draft.voice.dontList.join('\n')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        voice: { ...draft.voice, dontList: linesToArray(e.target.value) },
                      })
                    }
                  />
                </div>

                <Textarea
                  label="Anti-Hype Rules (one rule per line)"
                  rows={3}
                  value={draft.voice.antiHypeRules.join('\n')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      voice: {
                        ...draft.voice,
                        antiHypeRules: linesToArray(e.target.value),
                      },
                    })
                  }
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
