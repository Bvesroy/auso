import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDiff,
  Globe,
  Languages,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DiffViewer,
  EmptyState,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  Textarea,
  Toggle,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  ContentItem,
  ContentVariant,
  Platform,
  WritingRevision,
} from '@/types/domain';
import type { CopyEvaluationResult } from '@/types/services';

interface PlatformSpec {
  label: string;
  maxChars: number;
  formatGuide: string;
  structureHint: string;
}

const PLATFORM_SPECS: Record<Platform, PlatformSpec> = {
  instagram: {
    label: 'Instagram',
    maxChars: 2200,
    formatGuide: 'Carousel caption + scannable line breaks + 3–5 niche hashtags',
    structureHint: 'Hook line -> 2-sentence technical insight -> Carousel slide cue -> CTA',
  },
  x: {
    label: 'X (Twitter)',
    maxChars: 280,
    formatGuide: 'Punchy technical hook + concrete metric/code behavior (single or thread)',
    structureHint: 'Sharp first-line claim -> 1 concrete proof point -> Repo link / CTA',
  },
  reddit: {
    label: 'Reddit',
    maxChars: 4000,
    formatGuide: 'Zero-hype technical breakdown + trade-offs + architecture context',
    structureHint: 'Clear non-promotional title -> Problem & constraints -> Benchmark / code',
  },
  linkedin: {
    label: 'LinkedIn',
    maxChars: 3000,
    formatGuide: 'Engineering leadership framing + structured takeaways',
    structureHint: 'Context -> Lesson learned -> Architectural trade-off -> Link',
  },
  threads: {
    label: 'Threads',
    maxChars: 500,
    formatGuide: 'Conversational developer note with concise takeaway',
    structureHint: 'Observation -> Short explanation -> Question for peers',
  },
  hackernews: {
    label: 'Hacker News',
    maxChars: 2000,
    formatGuide: 'Show HN factual summary: what it does, how it works, known limits',
    structureHint: 'Neutral title -> Technical implementation -> Honest limitations',
  },
};

const TARGET_LANGUAGES = [
  { value: 'Spanish', label: 'Spanish (es)' },
  { value: 'German', label: 'German (de)' },
  { value: 'Japanese', label: 'Japanese (ja)' },
  { value: 'French', label: 'French (fr)' },
  { value: 'Portuguese', label: 'Portuguese (pt-BR)' },
];

const VARIATION_ANGLES = [
  { value: 'headline', label: 'Headline & Subject' },
  { value: 'opening_hook', label: 'Opening Hook' },
  { value: 'short_form', label: 'Short-Form Post' },
  { value: 'long_form', label: 'Long-Form Breakdown' },
  { value: 'technical_explanation', label: 'Technical Explanation' },
  { value: 'cta', label: 'Call to Action (CTA)' },
];

interface EvaluationAxis {
  key: string;
  label: string;
  score: number;
  note: string;
}

function buildNineAxisWritingEvaluation(
  variant: ContentVariant,
  evalResult: CopyEvaluationResult | null,
): EvaluationAxis[] {
  const qs = evalResult?.qualityScore ?? variant.qualityScore;
  const base = qs ?? {
    overall: 80,
    clarity: 80,
    technicalAccuracy: 82,
    brandAlignment: 80,
    platformFit: 78,
    hookStrength: 76,
    humanTone: 79,
  };
  const hypePenalty = (evalResult?.antiHypeFlags.length ?? 0) * 10;
  const readability = Math.round((base.clarity + base.platformFit) / 2);
  const originality = Math.min(98, Math.round((base.hookStrength + base.humanTone) / 2) + 2);
  const promoRestraint = Math.max(40, Math.min(99, base.brandAlignment - hypePenalty));

  return [
    { key: 'naturalness', label: 'Naturalness', score: base.humanTone, note: 'Reads like a human engineer' },
    { key: 'authenticity', label: 'Authenticity', score: base.brandAlignment, note: 'Grounded in real repo behavior' },
    { key: 'clarity', label: 'Clarity', score: base.clarity, note: 'Unambiguous technical phrasing' },
    { key: 'technicalAccuracy', label: 'Technical Accuracy', score: base.technicalAccuracy, note: 'Matches implementation & docs' },
    { key: 'readability', label: 'Readability', score: readability, note: 'Scannable structure & pacing' },
    { key: 'relevance', label: 'Relevance', score: Math.round((base.platformFit + base.technicalAccuracy) / 2), note: 'Fits target developer audience' },
    { key: 'originality', label: 'Originality', score: originality, note: 'Avoids generic template phrasing' },
    { key: 'platformSuitability', label: 'Platform Suitability', score: base.platformFit, note: `Formatted for ${PLATFORM_SPECS[variant.platform].label}` },
    { key: 'promotionalExcess', label: 'Anti-Hype Restraint', score: promoRestraint, note: 'Higher = less promotional excess' },
  ];
}

function ScoreMeter({ score }: { score: number }) {
  const color =
    score >= 85
      ? 'bg-[var(--status-success)]'
      : score >= 70
        ? 'bg-[var(--status-warning)]'
        : 'bg-[var(--status-danger)]';
  return (
    <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${color}`}
        style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
      />
    </div>
  );
}

export function ContentStudioPage() {
  const services = useServices();

  const [items, setItems] = useState<ContentItem[]>([]);
  const [variants, setVariants] = useState<ContentVariant[]>([]);
  const [revisions, setRevisions] = useState<WritingRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [activePlatform, setActivePlatform] = useState<Platform>('x');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [variationAngle, setVariationAngle] = useState<string>('opening_hook');
  const [toneOverride, setToneOverride] = useState<string>('');

  const [evalResult, setEvalResult] = useState<CopyEvaluationResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [targetLanguage, setTargetLanguage] = useState<string>('Spanish');
  const [preserveTechTerms, setPreserveTechTerms] = useState<boolean>(true);
  const [translating, setTranslating] = useState(false);
  const [translatedVariant, setTranslatedVariant] = useState<ContentVariant | null>(null);
  const [draftBody, setDraftBody] = useState<string>('');

  const loadStudioData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, variantsRes] = await Promise.all([
        services.content.listItems(),
        services.writing.listVariants(),
      ]);
      setItems(itemsRes.data);
      setVariants(variantsRes.data);

      const firstItem = itemsRes.data[0];
      if (firstItem) {
        setSelectedItemId((prev) => prev || firstItem.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Content Studio data.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadStudioData();
  }, [loadStudioData]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? items[0] ?? null,
    [items, selectedItemId],
  );

  const itemVariants = useMemo(() => {
    if (!selectedItem) return variants;
    const filtered = variants.filter((v) => v.contentItemId === selectedItem.id);
    return filtered.length > 0 ? filtered : variants;
  }, [variants, selectedItem]);

  const platformVariants = useMemo(
    () => itemVariants.filter((v) => v.platform === activePlatform),
    [itemVariants, activePlatform],
  );

  const activeVariant = useMemo(() => {
    const byId = platformVariants.find((v) => v.id === selectedVariantId);
    return byId ?? platformVariants[0] ?? null;
  }, [platformVariants, selectedVariantId]);

  useEffect(() => {
    if (activeVariant) {
      setDraftBody(activeVariant.bodyCopy);
      setEvalResult(null);
      setTranslatedVariant(null);
      void services.writing.listRevisions(activeVariant.id).then((res) => {
        setRevisions(res.data);
      });
    } else {
      setDraftBody('');
      setRevisions([]);
    }
  }, [activeVariant, services]);

  const platformTabs = useMemo(() => {
    const platforms: Platform[] = ['x', 'instagram', 'reddit', 'linkedin', 'threads', 'hackernews'];
    return platforms.map((p) => ({
      id: p,
      label: PLATFORM_SPECS[p].label,
      count: itemVariants.filter((v) => v.platform === p).length,
    }));
  }, [itemVariants]);

  const handleGenerateVariation = async () => {
    if (!selectedItem) return;
    setGenerating(true);
    setError(null);
    try {
      const angleLabel =
        VARIATION_ANGLES.find((a) => a.value === variationAngle)?.label ?? variationAngle;
      const res = await services.writing.generateVariations({
        contentItemId: selectedItem.id,
        platforms: [activePlatform],
        toneOverride: toneOverride.trim()
          ? `${angleLabel} • ${toneOverride.trim()}`
          : angleLabel,
        countPerPlatform: 1,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.data.length > 0) {
        const refreshed = await services.writing.listVariants();
        setVariants(refreshed.data);
        setSelectedVariantId(res.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate copy variation.');
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluateCopy = async () => {
    if (!activeVariant) return;
    setEvaluating(true);
    setError(null);
    try {
      const res = await services.writing.evaluateCopy(activeVariant.id);
      if (res.error) {
        setError(res.error);
        return;
      }
      setEvalResult(res.data);
      const refreshed = await services.writing.listVariants();
      setVariants(refreshed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate copy.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleTranslate = async () => {
    if (!activeVariant) return;
    setTranslating(true);
    setError(null);
    try {
      const res = await services.writing.translateOrAdapt({
        variantId: activeVariant.id,
        targetPlatform: activePlatform,
        targetLanguage,
        preserveTechnicalTerms: preserveTechTerms,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setTranslatedVariant(res.data);
      const refreshed = await services.writing.listVariants();
      setVariants(refreshed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adapt copy.');
    } finally {
      setTranslating(false);
    }
  };

  const latestRevision = revisions[revisions.length - 1] ?? null;
  const spec = PLATFORM_SPECS[activePlatform];
  const axes = activeVariant ? buildNineAxisWritingEvaluation(activeVariant, evalResult) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Studio"
        description="Platform-native technical writing workspace with structured variations, copy diffs, 9-axis quality evaluation, and multilingual adaptation."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadStudioData()}
              loading={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => void handleGenerateVariation()}
              loading={generating}
              disabled={!selectedItem}
            >
              Generate {spec.label} Variation
            </Button>
          </div>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40 bg-[var(--status-danger)]/5 p-3 text-xs text-[var(--status-danger)]">
          {error}
        </Card>
      )}

      {/* Content Item Selector & Variation Controls */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Select
            label="Content Item"
            value={selectedItem?.id ?? ''}
            onChange={(e) => setSelectedItemId(e.target.value)}
            options={items.map((item) => ({
              value: item.id,
              label: `${item.title} (${item.format.replace(/_/g, ' ')})`,
            }))}
          />
          <Select
            label="Variation Focus"
            value={variationAngle}
            onChange={(e) => setVariationAngle(e.target.value)}
            options={VARIATION_ANGLES}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Tone / Angle Override
            </label>
            <input
              type="text"
              value={toneOverride}
              onChange={(e) => setToneOverride(e.target.value)}
              placeholder="e.g. Concise benchmark-first, zero hype"
              className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Platform-Specific Workspace Tabs */}
      <Tabs
        tabs={platformTabs}
        activeTab={activePlatform}
        onChange={(id) => {
          setActivePlatform(id as Platform);
          setSelectedVariantId('');
        }}
      />

      {/* Platform Guidance Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Badge variant="default">{spec.label} Native Format</Badge>
            <span className="text-xs font-medium text-[var(--text-primary)]">
              {spec.formatGuide}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Structure: {spec.structureHint}
          </p>
        </div>
        <div className="text-right font-mono text-xs text-[var(--text-secondary)]">
          Limit: <span className="text-[var(--text-primary)] font-semibold">{spec.maxChars}</span> chars
        </div>
      </div>

      {platformVariants.length === 0 ? (
        <EmptyState
          icon={<Wand2 className="h-5 w-5" />}
          title={`No ${spec.label} variants yet`}
          description={`Generate a platform-specific ${spec.label} draft tailored to ${spec.formatGuide.toLowerCase()}.`}
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => void handleGenerateVariation()}
              loading={generating}
            >
              Generate {spec.label} Draft
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Variations List & Editor */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Platform Copy & Variations</CardTitle>
                  <CardDescription>
                    Select a variation to inspect, edit, or run quality & fact checks.
                  </CardDescription>
                </div>
                {activeVariant && (
                  <div className="flex items-center gap-2">
                    <StatusPill status={activeVariant.factCheckStatus} />
                    <StatusPill status={activeVariant.status} />
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Variant Pills */}
                <div className="flex flex-wrap gap-2">
                  {platformVariants.map((variant, idx) => {
                    const isSelected = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <span className="font-mono font-medium">#{idx + 1}</span>{' '}
                        <span>{variant.headline ? variant.headline.slice(0, 32) : `Variant ${variant.id.slice(-4)}`}</span>
                        {variant.qualityScore && (
                          <span className="ml-1.5 font-mono text-[11px] text-[var(--accent-primary)]">
                            {variant.qualityScore.overall}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeVariant && (
                  <>
                    {activeVariant.headline && (
                      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                          Headline / Title
                        </span>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                          {activeVariant.headline}
                        </p>
                      </div>
                    )}

                    <Textarea
                      label={`${spec.label} Body Copy`}
                      rows={8}
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      hint={`${draftBody.length} / ${spec.maxChars} characters • CTA: ${activeVariant.callToAction}`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {activeVariant.hashtags.map((tag) => (
                          <Badge key={tag} variant="neutral">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ShieldCheck className="h-3.5 w-3.5" />}
                        onClick={() => void handleEvaluateCopy()}
                        loading={evaluating}
                      >
                        Run Quality & Anti-Hype Check
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Side-by-Side DiffViewer for Writing Revisions */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileDiff className="h-4 w-4 text-[var(--accent-primary)]" />
                    <CardTitle>Revision Diff & Humanisation Review</CardTitle>
                  </div>
                  {latestRevision && (
                    <Badge variant={latestRevision.hookImproved ? 'success' : 'neutral'}>
                      {latestRevision.hookImproved ? 'Hook Improved' : 'Hook Unchanged'}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Compares original draft against revised copy, highlighting phrase changes, humanisation edits, and fact-check status.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {latestRevision ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                      <span>
                        Revision #{latestRevision.revisionNumber} —{' '}
                        <span className="text-[var(--text-secondary)]">
                          {latestRevision.revisionReason}
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusPill status={latestRevision.factCheckStatus} />
                        <span className="font-mono text-[11px]">
                          Score: {latestRevision.qualityScoreBefore} →{' '}
                          <strong className="text-[var(--status-success)]">
                            {latestRevision.qualityScoreAfter}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <DiffViewer
                      original={latestRevision.originalCopy}
                      revised={latestRevision.currentCopy}
                      originalLabel="Original Draft"
                      revisedLabel={`Revised (Rev #${latestRevision.revisionNumber})`}
                      defaultMode="split"
                    />

                    {latestRevision.changedPhrases.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          Changed Phrases
                        </h4>
                        <div className="space-y-1.5">
                          {latestRevision.changedPhrases.map((cp, i) => (
                            <div
                              key={i}
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="line-through text-[var(--status-danger)]">
                                  {cp.before}
                                </span>
                                <span className="text-[var(--text-muted)]">→</span>
                                <span className="font-medium text-[var(--status-success)]">
                                  {cp.after}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                Reason: {cp.reason}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {latestRevision.humanisationChanges.length > 0 && (
                      <div className="space-y-1.5">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          Humanisation Changes
                        </h4>
                        <ul className="list-disc pl-4 text-xs text-[var(--text-secondary)] space-y-0.5">
                          {latestRevision.humanisationChanges.map((change, i) => (
                            <li key={i}>{change}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No prior revision history recorded for this variant yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: 9-Axis Evaluation & Multilingual Adaptation */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>9-Axis Writing Quality Evaluation</CardTitle>
                  <ProvenanceBadge provenance="estimated" />
                </div>
                <CardDescription>
                  Automated heuristic evaluation across naturalness, accuracy, and promotional restraint.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5">
                  {axes.map((axis) => (
                    <div key={axis.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">
                          {axis.label}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                          {axis.score}/100
                        </span>
                      </div>
                      <ScoreMeter score={axis.score} />
                      <p className="text-[11px] text-[var(--text-muted)]">{axis.note}</p>
                    </div>
                  ))}
                </div>

                {evalResult && (
                  <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    {evalResult.antiHypeFlags.length > 0 ? (
                      <div className="rounded-md border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/10 p-2.5 text-xs text-[var(--status-warning)] space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Anti-Hype Flags
                        </div>
                        {evalResult.antiHypeFlags.map((flag, i) => (
                          <p key={i} className="text-[11px]">
                            • {flag}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 rounded-md border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 p-2.5 text-xs text-[var(--status-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>No hype or unverified superlatives detected.</span>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Multilingual Adaptation & Translation Review */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Languages className="h-4 w-4 text-[var(--accent-primary)]" />
                  <CardTitle>Multilingual Adaptation & Translation</CardTitle>
                </div>
                <CardDescription>
                  Adapt copy into target developer locales while preserving technical identifiers and avoiding literal translations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select
                  label="Target Language"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  options={TARGET_LANGUAGES}
                />

                <Toggle
                  checked={preserveTechTerms}
                  onChange={setPreserveTechTerms}
                  label="Preserve technical terms & identifiers"
                  description="Keeps API names, CLI flags, benchmarks, and architecture nouns untranslated."
                />

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  icon={<Globe className="h-3.5 w-3.5" />}
                  onClick={() => void handleTranslate()}
                  loading={translating}
                  disabled={!activeVariant}
                >
                  Adapt to {targetLanguage}
                </Button>

                {translatedVariant && (
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="info">Adapted ({targetLanguage})</Badge>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {translatedVariant.characterCount} chars
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs text-[var(--text-primary)] font-sans leading-relaxed">
                      {translatedVariant.bodyCopy}
                    </pre>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
