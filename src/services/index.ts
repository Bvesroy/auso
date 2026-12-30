/**
 * AUSO — Service Container Entrypoint
 *
 * Exports createMockServices(): AusoServices initialized from src/data/mockData.ts.
 */

import {
  mockAgents,
  mockAgentTasks,
  mockAnalyticsSnapshots,
  mockAttributionRecords,
  mockAudienceProfiles,
  mockAuditLogs,
  mockBrandIdentities,
  mockCampaigns,
  mockCampaignTemplates,
  mockCommunityDiscussions,
  mockContentIdeas,
  mockContentItems,
  mockContentVariants,
  mockCreativeAssets,
  mockCreativeBatches,
  mockCreativeRevisions,
  mockExperimentResults,
  mockExperiments,
  mockGitHubConnectionStatus,
  mockIntegrations,
  mockLearningRecords,
  mockNotifications,
  mockProjectEvents,
  mockProjectProfiles,
  mockPublishedPosts,
  mockPublishingAccounts,
  mockPublishingPolicy,
  mockRepositories,
  mockScheduledPosts,
  mockStitchAdapterStatus,
  mockStitchBriefs,
  mockStitchLogs,
  mockSystemSettings,
  mockWorkflowExecutions,
  mockWritingRevisions,
} from '../data/mockData';
import type { AusoServices } from '../types/services';
import { createMockServicesFromState } from './mockServices';
import type { MockStoreState } from './mockStore';

export function createInitialMockState(): MockStoreState {
  return {
    githubConnection: mockGitHubConnectionStatus,
    repositories: mockRepositories,
    projectProfiles: mockProjectProfiles,
    projectEvents: mockProjectEvents,
    brandIdentities: mockBrandIdentities,
    audienceProfiles: mockAudienceProfiles,
    communityDiscussions: mockCommunityDiscussions,
    campaigns: mockCampaigns,
    campaignTemplates: mockCampaignTemplates,
    contentIdeas: mockContentIdeas,
    contentItems: mockContentItems,
    contentVariants: mockContentVariants,
    writingRevisions: mockWritingRevisions,
    creativeBatches: mockCreativeBatches,
    creativeAssets: mockCreativeAssets,
    creativeRevisions: mockCreativeRevisions,
    stitchAdapterStatus: mockStitchAdapterStatus,
    stitchBriefs: mockStitchBriefs,
    integrationLogs: mockStitchLogs,
    publishingAccounts: mockPublishingAccounts,
    scheduledPosts: mockScheduledPosts,
    publishedPosts: mockPublishedPosts,
    publishingPolicy: mockPublishingPolicy,
    analyticsSnapshots: mockAnalyticsSnapshots,
    attributionRecords: mockAttributionRecords,
    utmLinks: [],
    experiments: mockExperiments,
    experimentResults: mockExperimentResults,
    agents: mockAgents,
    agentTasks: mockAgentTasks,
    workflowExecutions: mockWorkflowExecutions,
    integrations: mockIntegrations,
    learningRecords: mockLearningRecords,
    notifications: mockNotifications,
    auditLogs: mockAuditLogs,
    systemSettings: mockSystemSettings,
  };
}

export function createMockServices(): AusoServices {
  return createMockServicesFromState(createInitialMockState());
}

export { createMockServicesFromState } from './mockServices';
export type { MockStoreState } from './mockStore';
