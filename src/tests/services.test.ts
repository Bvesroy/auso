import { beforeEach, describe, expect, it } from 'vitest';
import { createMockServices } from '@/services';
import type { MetricProvenance } from '@/types/domain';
import type { ServiceResponse } from '@/types/services';

const VALID_PROVENANCE: MetricProvenance[] = [
  'live',
  'demo',
  'estimated',
  'unavailable',
];

function assertValidServiceResponse<T>(res: ServiceResponse<T>) {
  expect(res.simulated).toBe(true);
  expect(typeof res.timestamp).toBe('string');
  expect(Number.isNaN(Date.parse(res.timestamp))).toBe(false);
  expect(res.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  expect(VALID_PROVENANCE).toContain(res.provenance);
}

function ensureMockLocalStorage() {
  if (
    typeof window !== 'undefined' &&
    window.localStorage &&
    typeof window.localStorage.clear === 'function'
  ) {
    window.localStorage.clear();
    return;
  }
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe('createMockServices()', () => {
  beforeEach(() => {
    ensureMockLocalStorage();
  });

  it('exposes all 19 services and returns simulated ServiceResponse envelopes with ISO timestamps and provenance', async () => {
    const services = createMockServices();

    const serviceKeys = Object.keys(services);
    expect(serviceKeys).toHaveLength(19);
    expect(serviceKeys.sort()).toEqual(
      [
        'agents',
        'analytics',
        'attribution',
        'brand',
        'campaigns',
        'community',
        'content',
        'creative',
        'experiments',
        'github',
        'integrations',
        'learning',
        'notifications',
        'publishing',
        'repositories',
        'settings',
        'stitch',
        'workflows',
        'writing',
      ].sort(),
    );

    const responses: ServiceResponse<unknown>[] = await Promise.all([
      services.github.getConnectionStatus(),
      services.repositories.list(),
      services.campaigns.list(),
      services.content.listIdeas(),
      services.creative.listBatches(),
      services.stitch.getAdapterStatus(),
      services.writing.listVariants(),
      services.brand.getMasterIdentity(),
      services.community.listDiscussions(),
      services.publishing.listScheduledPosts(),
      services.analytics.getOverviewMetrics(),
      services.attribution.getAttributionSummary(),
      services.experiments.list(),
      services.agents.listAgents(),
      services.workflows.listExecutions(),
      services.integrations.listIntegrations(),
      services.learning.listRecords(),
      services.notifications.list(),
      services.settings.getSettings(),
    ]);

    expect(responses).toHaveLength(19);
    for (const response of responses) {
      assertValidServiceResponse(response);
    }
  });

  it('supports creating a campaign via campaigns.create()', async () => {
    const services = createMockServices();
    const before = await services.campaigns.list();
    const initialCount = before.data.length;

    const created = await services.campaigns.create({
      repositoryId: 'repo-auso-core',
      name: 'Autonomous Q1 Benchmark Launch',
      objective: 'Share reproducible benchmarks for phase 1 orchestration.',
      category: 'feature_launch',
      origin: 'evergreen',
      targetPlatforms: ['x', 'linkedin'],
      approvalPolicy: 'autonomous',
      startDate: '2026-12-31T00:00:00.000Z',
      budgetedPostCount: 5,
    });

    assertValidServiceResponse(created);
    expect(created.error).toBeUndefined();
    expect(created.data.id).toBeTruthy();
    expect(created.data.name).toBe('Autonomous Q1 Benchmark Launch');
    expect(created.data.approvalPolicy).toBe('autonomous');

    const after = await services.campaigns.list();
    expect(after.data.length).toBe(initialCount + 1);
    expect(after.data.some((c) => c.id === created.data.id)).toBe(true);
  });

  it('supports updating a project profile via repositories.updateProfile()', async () => {
    const services = createMockServices();
    const updated = await services.repositories.updateProfile('repo-auso-core', {
      description: 'Deterministic multi-agent social growth for OSS maintainers',
    });

    assertValidServiceResponse(updated);
    expect(updated.error).toBeUndefined();
    expect(updated.data.description).toBe(
      'Deterministic multi-agent social growth for OSS maintainers',
    );

    const fetched = await services.repositories.getProfile('repo-auso-core');
    assertValidServiceResponse(fetched);
    expect(fetched.data?.description).toBe(
      'Deterministic multi-agent social growth for OSS maintainers',
    );
  });

  it('supports scheduling a post and retrying a failed post via publishing.schedulePost() and publishing.retryFailedPost()', async () => {
    const services = createMockServices();

    const scheduled = await services.publishing.schedulePost({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      contentItemId: 'ci-auso-1',
      variantId: 'var-auso-1-x',
      accountId: 'acc-x',
      platform: 'x',
      scheduledFor: '2027-01-05T15:00:00.000Z',
      timezone: 'UTC',
      approvalRequired: false,
    });

    assertValidServiceResponse(scheduled);
    expect(scheduled.error).toBeUndefined();
    expect(scheduled.data.status).toBe('scheduled');
    expect(scheduled.data.approvalRequired).toBe(false);

    const retried = await services.publishing.retryFailedPost('sp-5');
    assertValidServiceResponse(retried);
    expect(retried.error).toBeUndefined();
    expect(retried.data.id).toBe('sp-5');
    expect(retried.data.status).toBe('scheduled');
    expect(retried.data.retryCount).toBe(3);
    expect(retried.data.lastError).toBeNull();
  });

  it('supports creating an experiment via experiments.create()', async () => {
    const services = createMockServices();
    const before = await services.experiments.list();

    const created = await services.experiments.create({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: 'Code Snippet vs Architecture Diagram',
      hypothesis: 'Annotated terminal output drives higher GitHub click-through.',
      variableTested: 'visual_style',
      primaryMetric: 'ctr',
      arms: [
        { label: 'Control (Text)', description: 'Plain text thread' },
        { label: 'Variant (Diagram)', description: 'Terminal SVG card' },
      ],
    });

    assertValidServiceResponse(created);
    expect(created.error).toBeUndefined();
    expect(created.data.arms).toHaveLength(2);
    expect(created.data.status).toBe('running');

    const after = await services.experiments.list();
    expect(after.data.length).toBe(before.data.length + 1);
  });

  it('supports updating system settings via settings.updateSettings()', async () => {
    const services = createMockServices();
    const res = await services.settings.updateSettings({
      workspaceName: 'AUSO Test Lab',
      minQualityScoreThreshold: 85,
    });

    assertValidServiceResponse(res);
    expect(res.data.workspaceName).toBe('AUSO Test Lab');
    expect(res.data.minQualityScoreThreshold).toBe(85);
    expect(res.data.defaultApprovalPolicy).toBe('autonomous');

    const fetched = await services.settings.getSettings();
    expect(fetched.data.workspaceName).toBe('AUSO Test Lab');
    expect(fetched.data.minQualityScoreThreshold).toBe(85);
  });

  it('reports simulated/mock_adapter mode on stitch.getAdapterStatus() rather than a live MCP connection', async () => {
    const services = createMockServices();
    const status = await services.stitch.getAdapterStatus();

    assertValidServiceResponse(status);
    expect(status.simulated).toBe(true);
    expect(status.provenance).toBe('demo');
    expect(status.data.mode).toBe('mock_adapter');
    expect(status.data.mode).not.toBe('live_mcp');
  });

  it('never writes secrets or credentials to localStorage from settings or integrations', async () => {
    const services = createMockServices();
    const integrationsRes = await services.integrations.listIntegrations();
    const targetIntegration = integrationsRes.data[0];
    expect(targetIntegration).toBeDefined();

    const secretToken = 'test-placeholder-token-000';
    const secretApiKey = 'test-placeholder-key-000';
    const secretPassword = 'test-placeholder-password-000';

    const configured = await services.integrations.configureIntegration({
      integrationId: targetIntegration.id,
      endpointUrl: 'https://api.example.invalid/mock',
      configSummary: {
        token: secretToken,
        apiKey: secretApiKey,
        password: secretPassword,
        region: 'us-east-1',
      },
      isSimulated: true,
    });

    assertValidServiceResponse(configured);
    expect(configured.data.configSummary.token).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.apiKey).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.password).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.region).toBe('us-east-1');

    await services.settings.updateSettings({
      workspaceName: 'AUSO Safe Storage Check',
      demoModeEnabled: true,
    });

    const dumpedStorage = Array.from({ length: window.localStorage.length }, (_, idx) => {
      const key = window.localStorage.key(idx);
      return key ? `${key}=${window.localStorage.getItem(key) ?? ''}` : '';
    }).join('\n');

    expect(dumpedStorage).not.toContain(secretToken);
    expect(dumpedStorage).not.toContain(secretApiKey);
    expect(dumpedStorage).not.toContain(secretPassword);
  });
});

describe('All 19 services: valid/invalid inputs, error handling, and mutation consistency', () => {
  beforeEach(() => {
    ensureMockLocalStorage();
  });

  it('1. github service handles connect, scanRepositories, getRepoEvents, and disconnect', async () => {
    const services = createMockServices();
    const connected = await services.github.connect({ username: 'auso-tester', mode: 'demo' });
    assertValidServiceResponse(connected);
    expect(connected.data.connected).toBe(true);

    const repos = await services.github.scanRepositories();
    assertValidServiceResponse(repos);
    expect(repos.data.length).toBeGreaterThan(0);

    const events = await services.github.getRepoEvents({ limit: 5 });
    assertValidServiceResponse(events);
    expect(events.data.length).toBeLessThanOrEqual(5);

    const disconnected = await services.github.disconnect();
    assertValidServiceResponse(disconnected);
    expect(disconnected.data.connected).toBe(false);
  });

  it('2. repositories service validates IDs and persists togglePromotion and excludeRepository', async () => {
    const services = createMockServices();
    const list = await services.repositories.list();
    const repo = list.data[0];

    const missing = await services.repositories.getById('non-existent-repo');
    assertValidServiceResponse(missing);
    expect(missing.data).toBeNull();

    const badUpdate = await services.repositories.updateProfile('non-existent-repo', {
      description: 'nope',
    });
    assertValidServiceResponse(badUpdate);
    expect(badUpdate.error).toBeTruthy();

    const toggled = await services.repositories.togglePromotion(repo.id, !repo.promotionEnabled);
    assertValidServiceResponse(toggled);
    expect(toggled.data.promotionEnabled).toBe(!repo.promotionEnabled);

    const excluded = await services.repositories.excludeRepository(repo.id, true);
    assertValidServiceResponse(excluded);
    expect(excluded.data.excluded).toBe(true);

    const badToggle = await services.repositories.togglePromotion('non-existent-repo', true);
    expect(badToggle.error).toBeTruthy();
  });

  it('3. campaigns service validates create/update inputs and maintains consistency', async () => {
    const services = createMockServices();
    const badCreate = await services.campaigns.create({
      repositoryId: 'repo-auso-core',
      name: '   ',
      objective: 'Test',
      category: 'feature_launch',
      origin: 'evergreen',
      targetPlatforms: ['x'],
      approvalPolicy: 'autonomous',
      startDate: '2026-12-31T00:00:00.000Z',
      budgetedPostCount: 3,
    });
    assertValidServiceResponse(badCreate);
    expect(badCreate.error).toBeTruthy();

    const list = await services.campaigns.list();
    const target = list.data[0];
    const updated = await services.campaigns.update(target.id, { status: 'paused' });
    assertValidServiceResponse(updated);
    expect(updated.data.status).toBe('paused');

    const badUpdate = await services.campaigns.update('non-existent-camp', { status: 'active' });
    expect(badUpdate.error).toBeTruthy();

    const templates = await services.campaigns.getTemplates();
    assertValidServiceResponse(templates);
    expect(templates.data.length).toBeGreaterThan(0);
  });

  it('4. content service creates ideas, checks duplicates, and computes pipeline stats', async () => {
    const services = createMockServices();
    const badIdea = await services.content.createIdea({
      repositoryId: 'repo-auso-core',
      title: '',
      angle: 'Angle',
      hookHypothesis: 'Hook',
      category: 'feature_launch',
      origin: 'evergreen',
      targetPlatforms: ['x'],
    });
    assertValidServiceResponse(badIdea);
    expect(badIdea.error).toBeTruthy();

    const idea = await services.content.createIdea({
      repositoryId: 'repo-auso-core',
      title: 'Zero-Fluff Release Notes',
      angle: 'Diff-driven technical changelog',
      hookHypothesis: 'Engineers engage with concrete benchmarks',
      category: 'feature_launch',
      origin: 'event_driven',
      targetPlatforms: ['x', 'linkedin'],
    });
    assertValidServiceResponse(idea);
    expect(idea.error).toBeUndefined();

    const dup = await services.content.checkDuplicates({
      repositoryId: 'repo-auso-core',
      title: 'Zero-Fluff Release Notes',
      angle: 'Diff-driven technical changelog',
    });
    assertValidServiceResponse(dup);

    const stats = await services.content.getPipelineStats();
    assertValidServiceResponse(stats);
    expect(stats.data.totalIdeas).toBeGreaterThan(0);
  });

  it('5. creative service validates batch creation, asset evaluation, and revision comparison', async () => {
    const services = createMockServices();
    const badBatch = await services.creative.createBatch({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: '',
      briefSummary: 'Test',
      targetPlatforms: ['x'],
      requestedCount: 2,
    });
    assertValidServiceResponse(badBatch);
    expect(badBatch.error).toBeTruthy();

    const goodBatch = await services.creative.createBatch({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: 'Valid Architecture Batch',
      briefSummary: 'Test creative batch',
      targetPlatforms: ['x'],
      requestedCount: 2,
    });
    assertValidServiceResponse(goodBatch);
    expect(goodBatch.error).toBeUndefined();

    const assets = await services.creative.listAssets();
    const asset = assets.data[0];
    const evalRes = await services.creative.evaluateAsset({ assetId: asset.id });
    assertValidServiceResponse(evalRes);
    expect(evalRes.data.overall).toBeGreaterThanOrEqual(0);

    const badEval = await services.creative.evaluateAsset({ assetId: 'missing-asset' });
    expect(badEval.error).toBeTruthy();

    const revisions = await services.creative.getAssetRevisions(asset.id);
    assertValidServiceResponse(revisions);
    if (revisions.data.length >= 2) {
      const cmp = await services.creative.compareRevisions(
        asset.id,
        revisions.data[0].id,
        revisions.data[1].id,
      );
      assertValidServiceResponse(cmp);
      expect(cmp.error).toBeUndefined();
    }
  });

  it('6. stitch service creates briefs, generates concepts, imports assets, and handles errors', async () => {
    const services = createMockServices();
    const badBrief = await services.stitch.createBrief({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      title: '',
      creativeDirection: 'Clean',
      targetPlatforms: ['x'],
      assetTypes: ['social_card'],
    });
    assertValidServiceResponse(badBrief);
    expect(badBrief.error).toBeTruthy();

    const brief = await services.stitch.createBrief({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      title: 'Terminal Architecture Card',
      creativeDirection: 'Minimal dark surface with mono labels',
      targetPlatforms: ['x'],
      assetTypes: ['social_card'],
    });
    assertValidServiceResponse(brief);
    expect(brief.error).toBeUndefined();

    const concepts = await services.stitch.generateConcepts({ briefId: brief.data.id, variantCount: 2 });
    assertValidServiceResponse(concepts);
    expect(concepts.data.length).toBeGreaterThan(0);

    const badConcepts = await services.stitch.generateConcepts({ briefId: 'missing-brief' });
    expect(badConcepts.error).toBeTruthy();

    const badRev = await services.stitch.sendRevisionInstruction({
      assetId: 'missing-asset',
      instruction: 'Refine contrast',
      reasonForChange: 'Readability',
    });
    expect(badRev.error).toBeTruthy();
  });

  it('7. writing service generates variations, evaluates copy, and adapts variants', async () => {
    const services = createMockServices();
    const variants = await services.writing.listVariants();
    const variant = variants.data[0];

    const evalRes = await services.writing.evaluateCopy(variant.id);
    assertValidServiceResponse(evalRes);
    expect(evalRes.data.variantId).toBe(variant.id);

    const badEval = await services.writing.evaluateCopy('missing-variant');
    expect(badEval.error).toBeTruthy();

    const adapted = await services.writing.translateOrAdapt({
      variantId: variant.id,
      targetPlatform: 'linkedin',
    });
    assertValidServiceResponse(adapted);
    expect(adapted.data.platform).toBe('linkedin');

    const badGen = await services.writing.generateVariations({
      contentItemId: 'missing-item',
      platforms: ['x'],
    });
    expect(badGen.error).toBeTruthy();
  });

  it('8. brand service updates master and project identities and rejects missing IDs', async () => {
    const services = createMockServices();
    const master = await services.brand.updateMasterIdentity({ tagline: 'Ship with proof.' });
    assertValidServiceResponse(master);
    expect(master.data.tagline).toBe('Ship with proof.');

    const projectIdentities = await services.brand.listProjectIdentities();
    assertValidServiceResponse(projectIdentities);
    if (projectIdentities.data.length > 0) {
      const updated = await services.brand.updateProjectIdentity(projectIdentities.data[0].id, {
        tagline: 'Updated project tagline',
      });
      assertValidServiceResponse(updated);
      expect(updated.data.tagline).toBe('Updated project tagline');
    }

    const badUpdate = await services.brand.updateProjectIdentity('missing-brand', {
      tagline: 'Nope',
    });
    expect(badUpdate.error).toBeTruthy();
  });

  it('9. community service researches, prepares responses, and marks contributions published', async () => {
    const services = createMockServices();
    const discussions = await services.community.listDiscussions();
    const target = discussions.data[0];

    const researched = await services.community.researchDiscussion(target.id);
    assertValidServiceResponse(researched);

    const prepared = await services.community.prepareResponse({
      discussionId: target.id,
      includeRepositoryLink: true,
    });
    assertValidServiceResponse(prepared);

    const published = await services.community.markContributionPublished({
      discussionId: target.id,
      publishedUrl: 'https://example.invalid/thread/1',
    });
    assertValidServiceResponse(published);
    expect(published.data.status).toBe('published');

    const badResearch = await services.community.researchDiscussion('missing-disc');
    expect(badResearch.error).toBeTruthy();
  });

  it('10. publishing service validates account connections, policy updates, and error paths', async () => {
    const services = createMockServices();
    const badConnect = await services.publishing.connectAccount({
      platform: 'x',
      handle: '   ',
    });
    expect(badConnect.error).toBeTruthy();

    const connected = await services.publishing.connectAccount({
      platform: 'x',
      handle: '@auso_test',
      authMode: 'demo',
    });
    assertValidServiceResponse(connected);
    expect(connected.error).toBeUndefined();

    const disconnected = await services.publishing.disconnectAccount(connected.data.id);
    assertValidServiceResponse(disconnected);
    expect(disconnected.data.status).toBe('disconnected');

    const policy = await services.publishing.updatePolicy({ highRiskRequiresApproval: true });
    assertValidServiceResponse(policy);
    expect(policy.data.highRiskRequiresApproval).toBe(true);

    const badRetry = await services.publishing.retryFailedPost('missing-post');
    expect(badRetry.error).toBeTruthy();
  });

  it('11. analytics service returns overview, social, github, dimension comparison, and snapshots', async () => {
    const services = createMockServices();
    const [overview, social, github, byPlatform, snapshots] = await Promise.all([
      services.analytics.getOverviewMetrics(),
      services.analytics.getSocialAnalytics(),
      services.analytics.getGitHubAnalytics(),
      services.analytics.compareByDimension('platform'),
      services.analytics.listSnapshots?.() ?? Promise.resolve(null),
    ]);

    assertValidServiceResponse(overview);
    assertValidServiceResponse(social);
    assertValidServiceResponse(github);
    assertValidServiceResponse(byPlatform);
    if (snapshots) {
      assertValidServiceResponse(snapshots);
    }
  });

  it('12. attribution service creates UTM links and validates required fields', async () => {
    const services = createMockServices();
    const badUtm = await services.attribution.createUtmLink({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      platform: 'x',
      baseUrl: '',
      utmContent: 'card-1',
    });
    expect(badUtm.error).toBeTruthy();

    const utm = await services.attribution.createUtmLink({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      platform: 'x',
      baseUrl: 'https://github.com/Bvesroy/auso',
      utmContent: 'card-1',
    });
    assertValidServiceResponse(utm);
    expect(utm.data.fullUrl).toContain('utm_content=card-1');
  });

  it('13. experiments service rejects invalid inputs and nonexistent IDs', async () => {
    const services = createMockServices();
    const badCreate = await services.experiments.create({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: 'Single Arm',
      hypothesis: 'Invalid',
      variableTested: 'hook',
      primaryMetric: 'ctr',
      arms: [{ label: 'Only One', description: 'Invalid' }],
    });
    expect(badCreate.error).toBeTruthy();

    const badEval = await services.experiments.evaluate('missing-exp');
    expect(badEval.error).toBeTruthy();

    const badConclude = await services.experiments.concludeExperiment({
      experimentId: 'missing-exp',
    });
    expect(badConclude.error).toBeTruthy();
  });

  it('14. agents service assigns tasks, updates permissions, and rejects missing agents', async () => {
    const services = createMockServices();
    const agents = await services.agents.listAgents();
    const target = agents.data[0];

    const task = await services.agents.assignTask({
      agentId: target.id,
      title: 'Audit release notes',
      inputSummary: 'Check v1.8 changelog claims',
    });
    assertValidServiceResponse(task);
    expect(task.error).toBeUndefined();

    const badTask = await services.agents.assignTask({
      agentId: 'missing-agent',
      title: 'Fail',
      inputSummary: 'Fail',
    });
    expect(badTask.error).toBeTruthy();

    const badPerm = await services.agents.updatePermissions('missing-agent', {
      canTriggerCampaigns: true,
    });
    expect(badPerm.error).toBeTruthy();
  });

  it('15. workflows service lists executions and handles missing execution IDs', async () => {
    const services = createMockServices();
    const list = await services.workflows.listExecutions();
    assertValidServiceResponse(list);
    expect(list.data.length).toBeGreaterThan(0);

    const found = await services.workflows.getExecution(list.data[0].id);
    assertValidServiceResponse(found);
    expect(found.data?.id).toBe(list.data[0].id);

    const missing = await services.workflows.getExecution('missing-wf');
    assertValidServiceResponse(missing);
    expect(missing.data).toBeNull();
  });

  it('16. integrations service handles missing IDs on configure and testConnection', async () => {
    const services = createMockServices();
    const badConfig = await services.integrations.configureIntegration({
      integrationId: 'missing-int',
      configSummary: { region: 'us-east-1' },
    });
    expect(badConfig.error).toBeTruthy();

    const badTest = await services.integrations.testConnection('missing-int');
    expect(badTest.error).toBeTruthy();
    expect(badTest.data.success).toBe(false);
  });

  it('17. learning service lists records/patterns and applies updates consistently', async () => {
    const services = createMockServices();
    const records = await services.learning.listRecords();
    assertValidServiceResponse(records);
    const patterns = await services.learning.getPatterns();
    assertValidServiceResponse(patterns);

    if (records.data.length > 0) {
      const applied = await services.learning.applyLearningUpdate({
        recordId: records.data[0].id,
        status: 'applied',
      });
      assertValidServiceResponse(applied);
      expect(applied.data.status).toBe('applied');
    }

    const badApply = await services.learning.applyLearningUpdate({
      recordId: 'missing-learning-rec',
    });
    expect(badApply.error).toBeTruthy();
  });

  it('18. notifications service marks individual and all notifications read', async () => {
    const services = createMockServices();
    const list = await services.notifications.list();
    assertValidServiceResponse(list);

    if (list.data.length > 0) {
      const readOne = await services.notifications.markRead(list.data[0].id);
      assertValidServiceResponse(readOne);
      expect(readOne.data.status).toBe('read');
    }

    const badRead = await services.notifications.markRead('missing-notif');
    expect(badRead.error).toBeTruthy();

    const readAll = await services.notifications.markAllRead();
    assertValidServiceResponse(readAll);
    expect(typeof readAll.data.updatedCount).toBe('number');

    const unreadAfter = await services.notifications.list({ status: 'unread' });
    expect(unreadAfter.data).toHaveLength(0);
  });

  it('19. settings service validates and persists safe system settings', async () => {
    const services = createMockServices();
    const res = await services.settings.updateSettings({
      workspaceName: 'AUSO Verified Lab',
      factCheckRequiredBeforePublish: true,
    });
    assertValidServiceResponse(res);
    expect(res.data.workspaceName).toBe('AUSO Verified Lab');
    expect(res.data.factCheckRequiredBeforePublish).toBe(true);
  });
});
