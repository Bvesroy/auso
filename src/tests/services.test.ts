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

    const secretToken = 'ghp_super_secret_token_999';
    const secretApiKey = 'sk-live-secret-api-key-123';
    const secretPassword = 'ultra-secret-password';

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
