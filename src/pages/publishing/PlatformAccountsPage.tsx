import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Link2,
  Plug,
  Plus,
  RefreshCw,
  ShieldAlert,
  Unplug,
  X as XIcon,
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
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type { Platform, PublishingAccount } from '@/types/domain';

interface PlatformCapabilitySpec {
  platform: Platform;
  label: string;
  adapterType: 'core' | 'extensible';
  maxChars: number;
  carousel: boolean;
  threads: boolean;
  markdown: boolean;
  mediaLimit: string;
  authMode: string;
  rateLimitMax: number;
  rateLimitUsed: number;
  resetWindow: string;
}

const PLATFORM_ADAPTERS: PlatformCapabilitySpec[] = [
  {
    platform: 'x',
    label: 'X (Twitter)',
    adapterType: 'core',
    maxChars: 280,
    carousel: false,
    threads: true,
    markdown: false,
    mediaLimit: '4 images or 1 video (512 MB)',
    authMode: 'OAuth 2.0 PKCE (Simulated)',
    rateLimitMax: 50,
    rateLimitUsed: 14,
    resetWindow: '15m rolling window',
  },
  {
    platform: 'instagram',
    label: 'Instagram',
    adapterType: 'core',
    maxChars: 2200,
    carousel: true,
    threads: false,
    markdown: false,
    mediaLimit: '10 carousel slides (1:1 / 4:5)',
    authMode: 'Meta Graph API (Simulated)',
    rateLimitMax: 25,
    rateLimitUsed: 4,
    resetWindow: '24h publishing quota',
  },
  {
    platform: 'reddit',
    label: 'Reddit',
    adapterType: 'core',
    maxChars: 40000,
    carousel: true,
    threads: false,
    markdown: true,
    mediaLimit: '20 gallery images / 1 video',
    authMode: 'OAuth 2.0 Script/Web (Simulated)',
    rateLimitMax: 30,
    rateLimitUsed: 7,
    resetWindow: '10m subreddit cooldown',
  },
  {
    platform: 'linkedin',
    label: 'LinkedIn',
    adapterType: 'core',
    maxChars: 3000,
    carousel: true,
    threads: false,
    markdown: false,
    mediaLimit: '9 images or 1 PDF carousel',
    authMode: 'OAuth 2.0 Organization (Simulated)',
    rateLimitMax: 20,
    rateLimitUsed: 3,
    resetWindow: '24h member/org quota',
  },
  {
    platform: 'threads',
    label: 'Threads',
    adapterType: 'extensible',
    maxChars: 500,
    carousel: true,
    threads: true,
    markdown: false,
    mediaLimit: '10 carousel items',
    authMode: 'Threads Graph Adapter (Simulated / Extensible)',
    rateLimitMax: 25,
    rateLimitUsed: 2,
    resetWindow: '24h quota',
  },
  {
    platform: 'hackernews',
    label: 'Hacker News',
    adapterType: 'extensible',
    maxChars: 80,
    carousel: false,
    threads: false,
    markdown: false,
    mediaLimit: 'URL / Show HN text only',
    authMode: 'Manual / Read-Assist Adapter (Simulated)',
    rateLimitMax: 10,
    rateLimitUsed: 1,
    resetWindow: 'Strict anti-spam window',
  },
];

export function PlatformAccountsPage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [serviceSimulated, setServiceSimulated] = useState(true);
  const [accounts, setAccounts] = useState<PublishingAccount[]>([]);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Connect Account Modal
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectPlatform, setConnectPlatform] = useState<Platform>('threads');
  const [connectHandle, setConnectHandle] = useState('@ausolabs');
  const [connectDisplayName, setConnectDisplayName] = useState('AUSO Labs');
  const [submittingConnect, setSubmittingConnect] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await services.publishing.listAccounts();
      if (res.error) {
        setError(res.error);
      } else {
        setAccounts(res.data);
        setServiceSimulated(res.simulated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform accounts');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const accountsByPlatform = useMemo(() => {
    const map = new Map<Platform, PublishingAccount>();
    for (const acct of accounts) {
      map.set(acct.platform, acct);
    }
    return map;
  }, [accounts]);

  const handleDisconnect = async (account: PublishingAccount) => {
    setBusyAccountId(account.id);
    setBanner(null);
    setError(null);
    try {
      const res = await services.publishing.disconnectAccount(account.id);
      if (res.error) {
        setError(res.error);
        return;
      }
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? res.data : a)),
      );
      setBanner(
        `Disconnected ${account.handle} (${account.platform}) in simulated workspace state.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect account');
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleQuickReconnect = async (account: PublishingAccount) => {
    setBusyAccountId(account.id);
    setBanner(null);
    setError(null);
    try {
      const res = await services.publishing.connectAccount({
        platform: account.platform,
        handle: account.handle,
        displayName: account.displayName,
        authMode: 'demo',
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? res.data : a)),
      );
      setBanner(
        `Connected ${res.data.handle} (${res.data.platform}) in safe simulated demo_mode.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reconnect account');
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectHandle.trim()) return;
    setSubmittingConnect(true);
    setBanner(null);
    setError(null);
    try {
      const res = await services.publishing.connectAccount({
        platform: connectPlatform,
        handle: connectHandle.trim(),
        displayName: connectDisplayName.trim() || connectHandle.trim(),
        authMode: 'demo',
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setAccounts((prev) => {
        const exists = prev.some((a) => a.id === res.data.id);
        return exists
          ? prev.map((a) => (a.id === res.data.id ? res.data : a))
          : [...prev, res.data];
      });
      setConnectOpen(false);
      setBanner(
        `Adapter connected for ${res.data.platform} (${res.data.handle}) in simulated demo_mode.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect account');
    } finally {
      setSubmittingConnect(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform Accounts & Adapters"
        description="Manage connected social publishing accounts, inspect platform capabilities, monitor rate-limit budgets, and test extensible adapters safely."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadAccounts()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync Status</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setConnectOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Connect Account (Simulated)</span>
            </Button>
          </>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40">
          <CardContent className="flex items-center justify-between gap-3 py-3 text-xs text-[var(--status-danger)]">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void loadAccounts()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-info)]/30 bg-[var(--status-info)]/10 px-4 py-2.5 text-xs text-[var(--text-primary)]"
        >
          <span>{banner}</span>
          <Button variant="ghost" size="sm" onClick={() => setBanner(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Safe Simulation Notice */}
      <Card>
        <CardContent className="flex items-start gap-2.5 py-3">
          <ShieldAlert className="mt-0.5 h-4 w-4 text-[var(--status-warning)] shrink-0" />
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">
              Safe Simulated OAuth &amp; Adapter Controls:
            </strong>{' '}
            Connect and Disconnect actions update local workspace state in{' '}
            <code className="font-mono text-[11px]">demo_mode</code> without storing
            external OAuth credentials or posting to live social APIs.
          </p>
        </CardContent>
      </Card>

      {/* Account Cards Grid */}
      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-[var(--text-muted)]">
            Loading platform accounts...
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {PLATFORM_ADAPTERS.map((spec) => {
            const account = accountsByPlatform.get(spec.platform);
            const isConnected =
              account &&
              (account.status === 'connected' || account.status === 'demo_mode');
            const pct = Math.round(
              (spec.rateLimitUsed / spec.rateLimitMax) * 100,
            );

            return (
              <Card key={spec.platform} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CardTitle>{spec.label}</CardTitle>
                        <Badge
                          variant={
                            spec.adapterType === 'core' ? 'default' : 'neutral'
                          }
                        >
                          {spec.adapterType === 'core'
                            ? 'Core Adapter'
                            : 'Extensible Adapter'}
                        </Badge>
                      </div>
                      <CardDescription>{spec.authMode}</CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {account ? (
                        <StatusPill status={account.status} />
                      ) : (
                        <StatusPill status="disconnected" />
                      )}
                      <Badge
                        variant={
                          !serviceSimulated && account?.provenance === 'live'
                            ? 'success'
                            : 'info'
                        }
                      >
                        {!serviceSimulated && account?.provenance === 'live'
                          ? 'Live Server Connection'
                          : 'Simulated / Demo Adapter'}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {account ? (
                    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {account.displayName}
                        </span>
                        <ProvenanceBadge provenance={account.provenance} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                        <span className="font-mono">{account.handle}</span>
                        <span>
                          {account.followerCount.toLocaleString()} followers (demo)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {account.scopes.map((scope) => (
                          <Badge key={scope} variant="neutral">
                            {scope}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-dashed border-[var(--border-subtle)] p-3 text-center text-[11px] text-[var(--text-muted)]">
                      No account connected for {spec.label}. Connect in simulated mode
                      to enable adapter routing.
                    </div>
                  )}

                  {/* Rate-limit usage */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">
                        Rate Limit Usage ({spec.resetWindow})
                      </span>
                      <span className="font-mono text-[var(--text-primary)]">
                        {spec.rateLimitUsed}/{spec.rateLimitMax} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)]"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Safe Connect / Disconnect controls */}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {account ? (
                      isConnected ? (
                        <Button
                          variant="danger"
                          size="sm"
                          loading={busyAccountId === account.id}
                          onClick={() => handleDisconnect(account)}
                        >
                          <Unplug className="h-3.5 w-3.5" />
                          <span>Disconnect (Simulated)</span>
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          loading={busyAccountId === account.id}
                          onClick={() => handleQuickReconnect(account)}
                        >
                          <Plug className="h-3.5 w-3.5" />
                          <span>Reconnect (Simulated)</span>
                        </Button>
                      )
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setConnectPlatform(spec.platform);
                          setConnectHandle(`@auso_${spec.platform}`);
                          setConnectDisplayName(`AUSO ${spec.label}`);
                          setConnectOpen(true);
                        }}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>Connect Adapter</span>
                      </Button>
                    )}

                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      Max {spec.maxChars.toLocaleString()} chars
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Capabilities Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Capabilities Matrix</CardTitle>
          <CardDescription>
            Formatting, media, and structural constraints enforced by AUSO platform
            specialists and extensible adapters.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-secondary)]">
                <th className="px-4 py-2.5">Platform</th>
                <th className="px-4 py-2.5">Adapter</th>
                <th className="px-4 py-2.5">Max Characters</th>
                <th className="px-4 py-2.5">Carousel</th>
                <th className="px-4 py-2.5">Threads</th>
                <th className="px-4 py-2.5">Markdown</th>
                <th className="px-4 py-2.5">Media Limits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {PLATFORM_ADAPTERS.map((spec) => (
                <tr
                  key={spec.platform}
                  className="hover:bg-[var(--bg-elevated)]/60 transition-colors"
                >
                  <td className="px-4 py-2.5 font-medium text-[var(--text-primary)]">
                    {spec.label}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge
                      variant={
                        spec.adapterType === 'core' ? 'default' : 'neutral'
                      }
                    >
                      {spec.adapterType}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">
                    {spec.maxChars.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <CapabilityBool supported={spec.carousel} />
                  </td>
                  <td className="px-4 py-2.5">
                    <CapabilityBool supported={spec.threads} />
                  </td>
                  <td className="px-4 py-2.5">
                    <CapabilityBool supported={spec.markdown} />
                  </td>
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                    {spec.mediaLimit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Connect Simulated Account Modal */}
      <Modal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title="Connect Platform Account (Simulated)"
        description="Registers a simulated account adapter in demo_mode for testing scheduling and publishing flows."
      >
        <form onSubmit={handleConnectSubmit} className="space-y-4">
          <Select
            label="Platform / Adapter"
            value={connectPlatform}
            onChange={(e) => setConnectPlatform(e.target.value as Platform)}
            options={PLATFORM_ADAPTERS.map((p) => ({
              value: p.platform,
              label: `${p.label} (${p.adapterType})`,
            }))}
          />
          <Input
            label="Account Handle"
            required
            placeholder="@ausolabs"
            value={connectHandle}
            onChange={(e) => setConnectHandle(e.target.value)}
          />
          <Input
            label="Display Name"
            placeholder="AUSO Labs"
            value={connectDisplayName}
            onChange={(e) => setConnectDisplayName(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConnectOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submittingConnect}>
              Connect (Simulated)
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function CapabilityBool({ supported }: { supported: boolean }) {
  return supported ? (
    <span className="inline-flex items-center gap-1 text-[var(--status-success)]">
      <Check className="h-3.5 w-3.5" />
      <span>Yes</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
      <XIcon className="h-3.5 w-3.5" />
      <span>No</span>
    </span>
  );
}
