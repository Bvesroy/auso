import { createElement } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/App';
import { AppProvider } from '@/context/AppContext';
import { ServicesProvider } from '@/context/ServicesContext';
import { createMockServices } from '@/services';
import { PERSISTENCE_BOUNDARIES } from '@/services/mockStore';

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

describe('Phase 1 Security & Truthfulness Guardrails', () => {
  beforeEach(() => {
    ensureMockLocalStorage();
  });

  it('redacts sensitive keys and never persists secrets to localStorage', async () => {
    const services = createMockServices();
    const listRes = await services.integrations.listIntegrations();
    const target = listRes.data[0];
    expect(target).toBeDefined();

    const syntheticToken = 'test-placeholder-token-000';
    const syntheticApiKey = 'test-placeholder-key-000';
    const syntheticSecret = 'test-placeholder-secret-000';
    const syntheticPassword = 'test-placeholder-password-000';
    const syntheticCredential = 'test-placeholder-cred-000';

    const configured = await services.integrations.configureIntegration({
      integrationId: target.id,
      endpointUrl: 'https://api.example.invalid/mock',
      configSummary: {
        token: syntheticToken,
        apiKey: syntheticApiKey,
        clientSecret: syntheticSecret,
        password: syntheticPassword,
        credential: syntheticCredential,
        region: 'us-east-1',
      },
      isSimulated: false, // Attempt to force live mode must be ignored in Phase 1
    });

    expect(configured.error).toBeUndefined();
    expect(configured.data.configSummary.token).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.apiKey).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.clientSecret).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.password).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.credential).toBe('[REDACTED_IN_PHASE_1]');
    expect(configured.data.configSummary.region).toBe('us-east-1');

    // Also verify GitHub connect & settings update never leak secrets to localStorage
    await services.github.connect({
      accessToken: syntheticToken,
      username: 'test-maintainer',
      mode: 'pat',
    });
    await services.settings.updateSettings({
      workspaceName: 'AUSO Security Audit',
    });

    const dumpedStorage = Array.from({ length: window.localStorage.length }, (_, idx) => {
      const key = window.localStorage.key(idx);
      return key ? `${key}=${window.localStorage.getItem(key) ?? ''}` : '';
    }).join('\n');

    expect(dumpedStorage).not.toContain(syntheticToken);
    expect(dumpedStorage).not.toContain(syntheticApiKey);
    expect(dumpedStorage).not.toContain(syntheticSecret);
    expect(dumpedStorage).not.toContain(syntheticPassword);
    expect(dumpedStorage).not.toContain(syntheticCredential);

    expect(PERSISTENCE_BOUNDARIES.neverPersisted.length).toBeGreaterThan(0);
  });

  it('ensures all Phase 1 integrations are simulated and never falsely report live connection after submission', async () => {
    const services = createMockServices();
    const listRes = await services.integrations.listIntegrations();

    expect(listRes.simulated).toBe(true);
    expect(listRes.data.length).toBeGreaterThan(0);
    for (const integration of listRes.data) {
      expect(integration.isSimulated).toBe(true);
      expect(integration.status).not.toBe('connected');
    }

    // Even after configuring with isSimulated: false, status must remain 'simulated' and isSimulated: true
    const target = listRes.data[0];
    const configured = await services.integrations.configureIntegration({
      integrationId: target.id,
      configSummary: { workspace: 'demo' },
      isSimulated: false,
    });

    expect(configured.data.isSimulated).toBe(true);
    expect(configured.data.status).toBe('simulated');
    expect(configured.data.status).not.toBe('connected');

    const testRes = await services.integrations.testConnection(target.id);
    expect(testRes.simulated).toBe(true);
    expect(testRes.provenance).toBe('demo');
  });

  it('enforces agent permission boundaries in AgentCentrePage and blocks role escalation', async () => {
    const services = createMockServices();
    const agentsRes = await services.agents.listAgents();
    // Pick a non-publishing, non-creative-director agent (e.g. analytics or research)
    const nonPublisher = agentsRes.data.find(
      (a) =>
        a.role !== 'publishing' &&
        a.role !== 'creative_director' &&
        a.role !== 'central_orchestrator' &&
        !a.permissions.canPublishExternally,
    );
    expect(nonPublisher).toBeDefined();

    const appTree = createElement(
      AppProvider,
      null,
      createElement(
        MemoryRouter,
        { initialEntries: ['/agents'] },
        createElement(AppRoutes, null),
      ),
    );
    render(
      createElement(ServicesProvider, {
        services,
        children: appTree,
      }),
    );

    // Wait for AgentCentrePage to load and click the Inspect button for the non-publishing agent
    await screen.findByText(nonPublisher!.displayName);
    const nonPublisherIndex = agentsRes.data.findIndex((a) => a.id === nonPublisher!.id);
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect/i });
    fireEvent.click(inspectButtons[nonPublisherIndex]);

    // Attempt to escalate canPublishExternally
    const publishToggle = await screen.findByRole('switch', {
      name: /Can Publish Externally/i,
    });
    fireEvent.click(publishToggle);

    await waitFor(() => {
      expect(
        screen.getByText(/Permission boundary enforced/i),
      ).toBeInTheDocument();
    });

    // Attempt to escalate canModifyBrand
    const brandToggle = await screen.findByRole('switch', {
      name: /Can Modify Brand Identity/i,
    });
    fireEvent.click(brandToggle);

    await waitFor(() => {
      expect(
        screen.getByText(/cannot modify BrandMemory/i),
      ).toBeInTheDocument();
    });

    // Verify the permissions remained false in the service store
    const refetched = await services.agents.getAgent(nonPublisher!.id);
    expect(refetched.data?.permissions.canPublishExternally).toBe(false);
    expect(refetched.data?.permissions.canModifyBrand).toBe(false);
  });
});
