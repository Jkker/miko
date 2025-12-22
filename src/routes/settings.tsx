import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { AISettings } from '#/components/AISettings'
import { type ProviderConfig, type ProviderType, CORS_PROXIES } from '#/lib/providers/types'
import { useProviderStore } from '#/lib/providers/store'
import {
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Server,
  Globe,
  Cloud,
  Zap,
  Link2,
  BarChart3,
  Check,
  GripVertical,
  Settings,
  Eye,
  EyeOff,
} from 'lucide-react'
import { cn } from '#/lib/utils'
import { toast } from 'sonner'

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
})

const PROVIDER_ICONS: Record<ProviderType, React.ReactNode> = {
  cloudflare: <Cloud className="size-4" />,
  patchright: <Server className="size-4" />,
  browserless: <Globe className="size-4" />,
  firecrawl: <Zap className="size-4" />,
  'cors-proxy': <Link2 className="size-4" />,
  direct: <Globe className="size-4" />,
  'yt-dlp': <Server className="size-4" />,
}

const PROVIDER_LABELS: Record<ProviderType, string> = {
  cloudflare: 'Cloudflare Browser',
  patchright: 'Patchright Server',
  browserless: 'Browserless.io',
  firecrawl: 'Firecrawl',
  'cors-proxy': 'CORS Proxy',
  direct: 'Direct Fetch',
  'yt-dlp': 'yt-dlp Server',
}

function SettingsPage() {
  const { providers, addProvider, removeProvider, toggleProvider, resetStats, updateProvider } =
    useProviderStore()
  const [showAddForm, setShowAddForm] = useState(false)
  const [newProvider, setNewProvider] = useState<{
    type: ProviderType
    name: string
    endpoint: string
    apiKey: string
  }>({
    type: 'patchright',
    name: '',
    endpoint: '',
    apiKey: '',
  })

  const handleAddProvider = () => {
    if (!newProvider.name.trim()) {
      toast.error('Please enter a provider name')
      return
    }

    // Validate endpoint for remote providers (yt-dlp endpoint is optional - it's for external fallback)
    if (['patchright', 'browserless', 'firecrawl'].includes(newProvider.type)) {
      if (!newProvider.endpoint.trim()) {
        toast.error('Please enter an endpoint URL')
        return
      }
    }

    // Validate API key for services that require it
    if (['browserless', 'firecrawl'].includes(newProvider.type)) {
      if (!newProvider.apiKey.trim()) {
        toast.error('Please enter an API key')
        return
      }
    }

    addProvider({
      name: newProvider.name,
      type: newProvider.type,
      enabled: true,
      endpoint: newProvider.endpoint || undefined,
      apiKey: newProvider.apiKey || undefined,
      priority: providers.length + 1,
    })

    setNewProvider({ type: 'patchright', name: '', endpoint: '', apiKey: '' })
    setShowAddForm(false)
    toast.success('Provider added')
  }

  const handleAddCorsProxy = (proxy: (typeof CORS_PROXIES)[number]) => {
    addProvider({
      name: `CORS: ${proxy.name}`,
      type: 'cors-proxy',
      enabled: true,
      endpoint: proxy.url,
      priority: providers.length + 1,
    })
    toast.success(`Added ${proxy.name} CORS proxy`)
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="max-w-4xl mx-auto flex items-center gap-4 p-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <h1 className="text-xl font-bold">Settings</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-6">
        {/* AI Summarization Settings */}
        <AISettings />

        {/* Info Card */}
        <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
          <h2 className="font-semibold mb-2 flex items-center gap-2">
            <Settings className="size-4" />
            How Providers Work
          </h2>
          <p className="text-sm text-muted-foreground">
            When fetching content, miko races all enabled providers concurrently. The first
            successful response wins. This ensures the fastest possible fetch while providing
            fallbacks for blocked or rate-limited providers.
          </p>
        </div>

        {/* Provider List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Configured Providers</h2>
            <Button onClick={() => setShowAddForm(true)} size="sm">
              <Plus className="size-4 mr-1" />
              Add Provider
            </Button>
          </div>

          <div className="space-y-3">
            {providers.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                onToggle={() => toggleProvider(provider.id)}
                onRemove={() => {
                  removeProvider(provider.id)
                  toast.success('Provider removed')
                }}
                onResetStats={() => {
                  resetStats(provider.id)
                  toast.success('Stats reset')
                }}
                onUpdate={(updates) => updateProvider(provider.id, updates)}
              />
            ))}
          </div>
        </div>

        {/* Add Provider Form */}
        {showAddForm && (
          <div className="p-4 border rounded-lg bg-card space-y-4">
            <h3 className="font-semibold">Add New Provider</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Provider Type</label>
                <select
                  value={newProvider.type}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                    const v = e.target.value
                    if (
                      v === 'patchright' ||
                      v === 'browserless' ||
                      v === 'firecrawl' ||
                      v === 'cors-proxy' ||
                      v === 'yt-dlp' ||
                      v === 'direct'
                    ) {
                      setNewProvider((p) => ({ ...p, type: v as ProviderType }))
                    }
                  }}
                  className="w-full p-2 border rounded bg-background"
                >
                  <option value="patchright">Patchright Server</option>
                  <option value="browserless">Browserless.io</option>
                  <option value="firecrawl">Firecrawl</option>
                  <option value="cors-proxy">CORS Proxy</option>
                  <option value="yt-dlp">yt-dlp Server</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <Input
                  placeholder="My Patchright Server"
                  value={newProvider.name}
                  onChange={(e) => setNewProvider((p) => ({ ...p, name: e.target.value }))}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium">
                  Endpoint URL
                  {newProvider.type === 'yt-dlp' ? ' (Optional - for external fallback)' : ''}
                </label>
                <Input
                  placeholder={
                    newProvider.type === 'patchright'
                      ? 'http://localhost:3001'
                      : newProvider.type === 'browserless'
                        ? 'https://chrome.browserless.io'
                        : newProvider.type === 'firecrawl'
                          ? 'https://api.firecrawl.dev'
                          : newProvider.type === 'yt-dlp'
                            ? 'Optional: http://localhost:3002 (uses built-in extractor by default)'
                            : 'https://corsproxy.io/?url='
                  }
                  value={newProvider.endpoint}
                  onChange={(e) => setNewProvider((p) => ({ ...p, endpoint: e.target.value }))}
                />
              </div>

              {['browserless', 'firecrawl'].includes(newProvider.type) && (
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-medium">API Key</label>
                  <Input
                    type="password"
                    placeholder="Your API key"
                    value={newProvider.apiKey}
                    onChange={(e) => setNewProvider((p) => ({ ...p, apiKey: e.target.value }))}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddProvider}>Add Provider</Button>
            </div>
          </div>
        )}

        {/* Quick Add CORS Proxies */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Quick Add CORS Proxies</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {CORS_PROXIES.map((proxy) => {
              const isAdded = providers.some((p) => p.endpoint === proxy.url)
              return (
                <Button
                  key={proxy.name}
                  variant="outline"
                  size="sm"
                  disabled={isAdded}
                  onClick={() => handleAddCorsProxy(proxy)}
                  className="justify-start"
                >
                  <Link2 className="size-4 mr-2" />
                  {proxy.name}
                  {isAdded && <Check className="size-3 ml-auto text-green-500" />}
                </Button>
              )
            })}
          </div>
        </div>

        {/* Self-Hosting Info */}
        <div className="p-4 border rounded-lg space-y-3">
          <h2 className="font-semibold flex items-center gap-2">
            <Server className="size-4" />
            Self-Hosted Patchright Server
          </h2>
          <p className="text-sm text-muted-foreground">
            For full control over web scraping without rate limits, you can run your own Patchright
            server:
          </p>
          <pre className="p-3 bg-muted rounded text-sm font-mono overflow-x-auto">
            {`cd packages/server\ndocker compose up -d`}
          </pre>
          <p className="text-xs text-muted-foreground">
            Then add it as a provider with endpoint: <code>http://your-server:3001</code>
          </p>
        </div>
      </main>
    </div>
  )
}

interface ProviderCardProps {
  provider: ProviderConfig
  onToggle: () => void
  onRemove: () => void
  onResetStats: () => void
  onUpdate: (updates: Partial<ProviderConfig>) => void
}

function ProviderCard({
  provider,
  onToggle,
  onRemove,
  onResetStats,
  onUpdate: _onUpdate,
}: ProviderCardProps) {
  const [showStats, setShowStats] = useState(false)
  const { stats } = provider
  const successRate =
    stats.totalRequests > 0
      ? Math.round((stats.successfulRequests / stats.totalRequests) * 100)
      : null

  const isRateLimited = stats.rateLimitedUntil && stats.rateLimitedUntil > Date.now()
  const isBuiltIn = provider.type === 'cloudflare' || provider.type === 'direct'

  return (
    <div
      className={cn(
        'p-4 border rounded-lg transition-colors',
        provider.enabled ? 'bg-card' : 'bg-muted/50 opacity-60',
        isRateLimited && 'border-amber-500/50',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-1 text-muted-foreground">
          <GripVertical className="size-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {PROVIDER_ICONS[provider.type]}
            <span className="font-medium">{provider.name}</span>
            <span className="text-xs text-muted-foreground">
              ({PROVIDER_LABELS[provider.type]})
            </span>
            {isRateLimited && (
              <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                Rate Limited
              </span>
            )}
          </div>

          {provider.endpoint && (
            <p className="text-xs text-muted-foreground mt-1 truncate">{provider.endpoint}</p>
          )}

          {showStats && (
            <div className="mt-3 p-3 bg-muted/50 rounded grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <StatItem label="Requests" value={stats.totalRequests.toString()} />
              <StatItem
                label="Success Rate"
                value={successRate !== null ? `${successRate}%` : '-'}
                className={
                  successRate !== null
                    ? successRate >= 80
                      ? 'text-green-600'
                      : successRate >= 50
                        ? 'text-amber-600'
                        : 'text-red-600'
                    : ''
                }
              />
              <StatItem
                label="Avg Response"
                value={stats.avgResponseTime ? `${Math.round(stats.avgResponseTime)}ms` : '-'}
              />
              <StatItem
                label="Last Used"
                value={stats.lastUsed ? new Date(stats.lastUsed).toLocaleString() : 'Never'}
              />
              {stats.lastError && (
                <div className="col-span-2 sm:col-span-4 text-xs text-red-600">
                  Last error: {stats.lastError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowStats(!showStats)}
            title="Toggle stats"
          >
            <BarChart3 className="size-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onToggle}
            title={provider.enabled ? 'Disable' : 'Enable'}
          >
            {provider.enabled ? (
              <Eye className="size-4 text-green-600" />
            ) : (
              <EyeOff className="size-4" />
            )}
          </Button>

          {!isBuiltIn && (
            <Button variant="ghost" size="icon" onClick={onRemove} title="Remove">
              <Trash2 className="size-4 text-destructive" />
            </Button>
          )}

          {stats.totalRequests > 0 && (
            <Button variant="ghost" size="icon" onClick={onResetStats} title="Reset stats">
              <RefreshCw className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function StatItem({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('font-medium', className)}>{value}</div>
    </div>
  )
}
