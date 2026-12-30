import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Archive,
  BarChart3,
  Bot,
  BrainCircuit,
  CalendarDays,
  Compass,
  Cpu,
  FileBarChart2,
  FlaskConical,
  FolderGit2,
  GitCompareArrows,
  Images,
  Layers,
  LayoutDashboard,
  Megaphone,
  MessageSquareCode,
  Palette,
  PenTool,
  Plug,
  Radio,
  ScrollText,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Wand2,
  Workflow,
  Wrench,
} from 'lucide-react';

export type NavGroupId =
  | 'command-centre'
  | 'project-intelligence'
  | 'strategy-research'
  | 'creative-production'
  | 'publishing'
  | 'intelligence-performance'
  | 'automation'
  | 'system';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  aliases?: string[];
  description: string;
  iconName: string;
  icon: LucideIcon;
  groupId: NavGroupId;
  keywords?: string[];
  badgeKey?: string;
}

export interface NavGroup {
  id: NavGroupId;
  label: string;
  shortLabel: string;
  description: string;
  iconName: string;
  icon: LucideIcon;
  defaultExpanded: boolean;
  order: number;
  items: NavItem[];
}

export const NAVIGATION_GROUPS: NavGroup[] = [
  {
    id: 'command-centre',
    label: 'COMMAND CENTRE',
    shortLabel: 'Command',
    description: 'Executive overview, system pulse, and live operational activity.',
    iconName: 'Terminal',
    icon: Terminal,
    defaultExpanded: true,
    order: 1,
    items: [
      {
        id: 'overview',
        label: 'Overview',
        path: '/overview',
        aliases: ['/'],
        description:
          'Unified command view of autonomous growth, active campaigns, and pending approvals.',
        iconName: 'LayoutDashboard',
        icon: LayoutDashboard,
        groupId: 'command-centre',
        keywords: ['home', 'dashboard', 'summary', 'kpi', 'command'],
      },
      {
        id: 'activity',
        label: 'Activity Centre',
        path: '/activity',
        description:
          'Real-time stream of agent actions, approval requests, and system notifications.',
        iconName: 'Activity',
        icon: Activity,
        groupId: 'command-centre',
        keywords: ['feed', 'notifications', 'events', 'approvals', 'pulse'],
        badgeKey: 'unreadNotifications',
      },
    ],
  },
  {
    id: 'project-intelligence',
    label: 'PROJECT INTELLIGENCE',
    shortLabel: 'Projects',
    description: 'Connected GitHub repositories, discovery scans, and project knowledge.',
    iconName: 'FolderGit2',
    icon: FolderGit2,
    defaultExpanded: true,
    order: 2,
    items: [
      {
        id: 'projects',
        label: 'GitHub Projects',
        path: '/projects',
        description:
          'Managed GitHub repositories with promotion toggles, profiles, and event timelines.',
        iconName: 'FolderGit2',
        icon: FolderGit2,
        groupId: 'project-intelligence',
        keywords: ['repos', 'github', 'repositories', 'profiles'],
      },
      {
        id: 'discovery',
        label: 'Repository Discovery',
        path: '/discovery',
        description:
          'Scan connected GitHub accounts to onboard, classify, or exclude repositories.',
        iconName: 'Compass',
        icon: Compass,
        groupId: 'project-intelligence',
        keywords: ['scan', 'onboard', 'import', 'github'],
      },
      {
        id: 'intelligence',
        label: 'Project Intelligence',
        path: '/intelligence',
        description:
          'Deep technical dossier, extracted features, milestones, and shared project memory.',
        iconName: 'BrainCircuit',
        icon: BrainCircuit,
        groupId: 'project-intelligence',
        keywords: ['memory', 'readme', 'releases', 'commits', 'dossier'],
      },
    ],
  },
  {
    id: 'strategy-research',
    label: 'STRATEGY AND RESEARCH',
    shortLabel: 'Strategy',
    description: 'Campaign planning, target audiences, developer communities, and backlog.',
    iconName: 'Compass',
    icon: Compass,
    defaultExpanded: false,
    order: 3,
    items: [
      {
        id: 'campaigns',
        label: 'Campaigns',
        path: '/campaigns',
        description:
          'Multi-platform growth campaigns across launches, tutorials, milestones, and evergreen.',
        iconName: 'Megaphone',
        icon: Megaphone,
        groupId: 'strategy-research',
        keywords: ['launches', 'strategy', 'templates', 'initiatives'],
      },
      {
        id: 'audiences',
        label: 'Audience Intelligence',
        path: '/audiences',
        description:
          'Developer personas, pain points, channel preferences, and resonance insights.',
        iconName: 'Users',
        icon: Users,
        groupId: 'strategy-research',
        keywords: ['personas', 'developers', 'segments', 'icp'],
      },
      {
        id: 'community',
        label: 'Community Intelligence',
        path: '/community',
        description:
          'Tracked Hacker News, Reddit, and X threads with researched, value-first replies.',
        iconName: 'MessageSquareCode',
        icon: MessageSquareCode,
        groupId: 'strategy-research',
        keywords: ['discussions', 'hackernews', 'reddit', 'outreach', 'threads'],
      },
      {
        id: 'inventory',
        label: 'Content Inventory',
        path: '/inventory',
        description:
          'Central backlog of content ideas, deduplication checks, and pipeline stage status.',
        iconName: 'Archive',
        icon: Archive,
        groupId: 'strategy-research',
        keywords: ['ideas', 'backlog', 'pipeline', 'dedupe'],
      },
    ],
  },
  {
    id: 'creative-production',
    label: 'CREATIVE PRODUCTION',
    shortLabel: 'Creative',
    description: 'Copywriting, visual design, Google Stitch concepts, and brand governance.',
    iconName: 'Layers',
    icon: Layers,
    defaultExpanded: false,
    order: 4,
    items: [
      {
        id: 'content-studio',
        label: 'Content Studio',
        path: '/content-studio',
        description:
          'Platform-native copywriting, hook refinement, humanisation, and fact-check revisions.',
        iconName: 'PenTool',
        icon: PenTool,
        groupId: 'creative-production',
        keywords: ['writing', 'copy', 'variants', 'revisions', 'fact-check'],
      },
      {
        id: 'creative-studio',
        label: 'Creative Studio',
        path: '/creative-studio',
        description:
          'Visual asset batches, quality evaluation scores, and immutable creative revision diffs.',
        iconName: 'Palette',
        icon: Palette,
        groupId: 'creative-production',
        keywords: ['design', 'visuals', 'batches', 'critic', 'revisions'],
      },
      {
        id: 'stitch',
        label: 'Google Stitch',
        path: '/stitch',
        description:
          'AI design briefs, concept generation, asset imports, and iterative Stitch instructions.',
        iconName: 'Wand2',
        icon: Wand2,
        groupId: 'creative-production',
        keywords: ['stitch', 'concepts', 'briefs', 'generation'],
      },
      {
        id: 'brand',
        label: 'Brand Identity',
        path: '/brand',
        description:
          'Master and per-project brand voice, visual tokens, guardrails, and style rules.',
        iconName: 'ShieldCheck',
        icon: ShieldCheck,
        groupId: 'creative-production',
        keywords: ['brand', 'guidelines', 'voice', 'tokens', 'identity'],
      },
      {
        id: 'assets',
        label: 'Asset Library',
        path: '/assets',
        description:
          'Approved graphics, SVG diagrams, screenshots, and reusable campaign media.',
        iconName: 'Images',
        icon: Images,
        groupId: 'creative-production',
        keywords: ['media', 'images', 'svg', 'library', 'files'],
      },
    ],
  },
  {
    id: 'publishing',
    label: 'PUBLISHING',
    shortLabel: 'Publishing',
    description: 'Scheduling calendar, published archive, and connected social accounts.',
    iconName: 'Radio',
    icon: Radio,
    defaultExpanded: false,
    order: 5,
    items: [
      {
        id: 'calendar',
        label: 'Publishing Calendar',
        path: '/calendar',
        description:
          'Scheduled queue, approval policy gates, and cross-platform cadence timeline.',
        iconName: 'CalendarDays',
        icon: CalendarDays,
        groupId: 'publishing',
        keywords: ['schedule', 'queue', 'timeline', 'cadence'],
      },
      {
        id: 'published',
        label: 'Published Posts',
        path: '/published',
        description:
          'Archive of live posts, permalink status, retry controls, and engagement snapshots.',
        iconName: 'Send',
        icon: Send,
        groupId: 'publishing',
        keywords: ['posts', 'live', 'history', 'archive'],
      },
      {
        id: 'accounts',
        label: 'Platform Accounts',
        path: '/accounts',
        description:
          'Connected Instagram, X, Reddit, LinkedIn, Threads, and Hacker News accounts.',
        iconName: 'Share2',
        icon: Share2,
        groupId: 'publishing',
        keywords: ['channels', 'social', 'oauth', 'connections'],
      },
    ],
  },
  {
    id: 'intelligence-performance',
    label: 'INTELLIGENCE AND PERFORMANCE',
    shortLabel: 'Performance',
    description: 'Cross-channel analytics, UTM attribution, experiments, and learning.',
    iconName: 'TrendingUp',
    icon: TrendingUp,
    defaultExpanded: false,
    order: 6,
    items: [
      {
        id: 'analytics',
        label: 'Analytics',
        path: '/analytics',
        description:
          'Social reach and GitHub star/traffic performance with explicit metric provenance.',
        iconName: 'BarChart3',
        icon: BarChart3,
        groupId: 'intelligence-performance',
        keywords: ['metrics', 'stars', 'reach', 'engagement', 'provenance'],
      },
      {
        id: 'attribution',
        label: 'Conversion Attribution',
        path: '/attribution',
        description:
          'UTM link builder and direct vs. inferred conversion tracking back to repositories.',
        iconName: 'GitCompareArrows',
        icon: GitCompareArrows,
        groupId: 'intelligence-performance',
        keywords: ['utm', 'conversions', 'funnel', 'tracking'],
      },
      {
        id: 'experiments',
        label: 'Experiments',
        path: '/experiments',
        description:
          'Controlled A/B tests across hooks, visuals, posting times, and platform formats.',
        iconName: 'FlaskConical',
        icon: FlaskConical,
        groupId: 'intelligence-performance',
        keywords: ['ab-test', 'hypothesis', 'variants', 'trials'],
      },
      {
        id: 'learning',
        label: 'Learning Engine',
        path: '/learning',
        description:
          'Extracted growth patterns, confidence scores, and autonomous strategy updates.',
        iconName: 'Sparkles',
        icon: Sparkles,
        groupId: 'intelligence-performance',
        keywords: ['patterns', 'insights', 'memory', 'optimization'],
      },
      {
        id: 'reports',
        label: 'Reports',
        path: '/reports',
        description:
          'Executive growth summaries, campaign retrospectives, and exportable performance briefs.',
        iconName: 'FileBarChart2',
        icon: FileBarChart2,
        groupId: 'intelligence-performance',
        keywords: ['exports', 'summaries', 'briefs', 'retrospective'],
      },
    ],
  },
  {
    id: 'automation',
    label: 'AUTOMATION',
    shortLabel: 'Automation',
    description: 'Autonomous agent roster, workflow pipelines, and execution audit logs.',
    iconName: 'Cpu',
    icon: Cpu,
    defaultExpanded: false,
    order: 7,
    items: [
      {
        id: 'agents',
        label: 'Agent Centre',
        path: '/agents',
        description:
          'All 15 specialized autonomous agents, active tasks, permissions, and orchestration.',
        iconName: 'Bot',
        icon: Bot,
        groupId: 'automation',
        keywords: ['orchestrator', 'agents', 'tasks', 'permissions'],
        badgeKey: 'activeAgents',
      },
      {
        id: 'workflows',
        label: 'Workflow Monitor',
        path: '/workflows',
        description:
          'End-to-end execution pipelines from GitHub event detection to social publication.',
        iconName: 'Workflow',
        icon: Workflow,
        groupId: 'automation',
        keywords: ['pipelines', 'runs', 'steps', 'dag'],
      },
      {
        id: 'logs',
        label: 'Automation Logs',
        path: '/logs',
        description:
          'Immutable audit trail of agent decisions, policy checks, and external API calls.',
        iconName: 'ScrollText',
        icon: ScrollText,
        groupId: 'automation',
        keywords: ['audit', 'trail', 'history', 'debug'],
      },
    ],
  },
  {
    id: 'system',
    label: 'SYSTEM',
    shortLabel: 'System',
    description: 'External provider integrations, autonomy policies, and workspace settings.',
    iconName: 'Wrench',
    icon: Wrench,
    defaultExpanded: false,
    order: 8,
    items: [
      {
        id: 'integrations',
        label: 'Integrations',
        path: '/integrations',
        description:
          'GitHub, Google Stitch, LLM providers, and social API connectors with health checks.',
        iconName: 'Plug',
        icon: Plug,
        groupId: 'system',
        keywords: ['connectors', 'api', 'providers', 'webhooks'],
      },
      {
        id: 'settings',
        label: 'Settings',
        path: '/settings',
        description:
          'Global approval policies, rate limits, notification preferences, and workspace config.',
        iconName: 'Settings',
        icon: Settings,
        groupId: 'system',
        keywords: ['preferences', 'policy', 'config', 'security'],
      },
    ],
  },
];

export const NAVIGATION_ITEMS: NavItem[] = NAVIGATION_GROUPS.flatMap(
  (group) => group.items,
);

export const NAVIGATION_BY_ID: Record<string, NavItem> = Object.fromEntries(
  NAVIGATION_ITEMS.map((item) => [item.id, item]),
);

export const NAVIGATION_BY_PATH: Record<string, NavItem> = NAVIGATION_ITEMS.reduce<
  Record<string, NavItem>
>((acc, item) => {
  acc[item.path] = item;
  if (item.aliases) {
    for (const alias of item.aliases) {
      acc[alias] = item;
    }
  }
  return acc;
}, {});

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') {
    return '/';
  }
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function findNavItemByPath(pathname: string): NavItem | undefined {
  const normalized = normalizePathname(pathname);
  if (NAVIGATION_BY_PATH[normalized]) {
    return NAVIGATION_BY_PATH[normalized];
  }
  return NAVIGATION_ITEMS.find(
    (item) =>
      normalized.startsWith(`${item.path}/`) ||
      item.aliases?.some((alias) => alias !== '/' && normalized.startsWith(`${alias}/`)),
  );
}

export function findNavGroupByPath(pathname: string): NavGroup | undefined {
  const item = findNavItemByPath(pathname);
  if (!item) {
    return undefined;
  }
  return NAVIGATION_GROUPS.find((group) => group.id === item.groupId);
}
