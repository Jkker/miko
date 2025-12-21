import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useServersStore } from '#/lib/servers'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { toast } from 'sonner'
import { ArrowLeft, Plus, Trash2, Check, X, Server, RefreshCw } from 'lucide-react'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
})

function SettingsPage() {
  const { servers, addServer, removeServer, updateServer, activeServerId, setActiveServer } =
    useServersStore()
  const [newServerName, setNewServerName] = useState('')
  const [newServerUrl, setNewServerUrl] = useState('')
  const [testingServer, setTestingServer] = useState<string | null>(null)
  const [serverStatuses, setServerStatuses] = useState<Record<string, 'ok' | 'error' | 'unknown'>>(
    {},
  )

  const handleAddServer = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newServerName.trim() || !newServerUrl.trim()) {
      toast.error('Please enter both name and URL')
      return
    }

    try {
      new URL(newServerUrl)
    } catch {
      toast.error('Invalid URL format')
      return
    }

    addServer({
      name: newServerName.trim(),
      url: newServerUrl.trim().replace(/\/$/, ''),
      enabled: true,
      priority: servers.length + 1,
    })

    setNewServerName('')
    setNewServerUrl('')
    toast.success('Server added')
  }

  const handleTestServer = async (serverId: string, serverUrl: string) => {
    setTestingServer(serverId)
    try {
      const response = await fetch(`${serverUrl}/health`, {
        signal: AbortSignal.timeout(10000),
      })

      if (response.ok) {
        setServerStatuses((prev) => ({ ...prev, [serverId]: 'ok' }))
        toast.success('Server is healthy')
      } else {
        setServerStatuses((prev) => ({ ...prev, [serverId]: 'error' }))
        toast.error(`Server returned ${response.status}`)
      }
    } catch {
      setServerStatuses((prev) => ({ ...prev, [serverId]: 'error' }))
      toast.error('Could not connect to server')
    } finally {
      setTestingServer(null)
    }
  }

  const handleRemoveServer = (id: string) => {
    if (servers.length <= 1) {
      toast.error('Cannot remove the last server')
      return
    }
    removeServer(id)
    toast.success('Server removed')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <h1 className="text-xl font-bold text-foreground">Server Settings</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-6">
        {/* Add Server Form */}
        <div className="bg-card border rounded-lg p-4 space-y-4">
          <h2 className="font-semibold text-foreground">Add Server</h2>
          <form onSubmit={handleAddServer} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Server name"
                value={newServerName}
                onChange={(e) => setNewServerName(e.target.value)}
              />
              <Input
                placeholder="http://localhost:3001"
                value={newServerUrl}
                onChange={(e) => setNewServerUrl(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm">
              <Plus className="size-4 mr-1" />
              Add Server
            </Button>
          </form>
        </div>

        {/* Server List */}
        <div className="bg-card border rounded-lg divide-y">
          <div className="p-4">
            <h2 className="font-semibold text-foreground">Configured Servers</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Servers are tried concurrently. The first successful response wins.
            </p>
          </div>

          {servers.map((server) => (
            <div
              key={server.id}
              className={cn(
                'p-4 flex items-center gap-3',
                activeServerId === server.id && 'bg-primary/5',
              )}
            >
              <div className="flex-shrink-0">
                <Server
                  className={cn(
                    'size-5',
                    server.enabled ? 'text-primary' : 'text-muted-foreground',
                  )}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground truncate">{server.name}</span>
                  {activeServerId === server.id && (
                    <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                      Active
                    </span>
                  )}
                  {serverStatuses[server.id] === 'ok' && (
                    <Check className="size-4 text-green-500" />
                  )}
                  {serverStatuses[server.id] === 'error' && <X className="size-4 text-red-500" />}
                </div>
                <p className="text-sm text-muted-foreground truncate">{server.url}</p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleTestServer(server.id, server.url)}
                  disabled={testingServer === server.id}
                >
                  <RefreshCw
                    className={cn('size-4', testingServer === server.id && 'animate-spin')}
                  />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => updateServer(server.id, { enabled: !server.enabled })}
                >
                  {server.enabled ? (
                    <Check className="size-4 text-green-500" />
                  ) : (
                    <X className="size-4 text-muted-foreground" />
                  )}
                </Button>

                {!server.id.startsWith('local') && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveServer(server.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}

                {activeServerId !== server.id && (
                  <Button variant="outline" size="sm" onClick={() => setActiveServer(server.id)}>
                    Set Active
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Info */}
        <div className="bg-muted/50 border rounded-lg p-4 text-sm text-muted-foreground space-y-2">
          <p>
            <strong>How it works:</strong> When fetching content, miko tries all enabled servers
            concurrently and uses the first successful response.
          </p>
          <p>
            <strong>Self-hosting:</strong> Run your own server with{' '}
            <code className="bg-muted px-1 rounded">docker compose up</code> from the server
            package.
          </p>
        </div>
      </main>
    </div>
  )
}
