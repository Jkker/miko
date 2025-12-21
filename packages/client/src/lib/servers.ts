import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ServerConfig {
  id: string
  name: string
  url: string
  enabled: boolean
  priority: number
}

interface ServersState {
  servers: ServerConfig[]
  activeServerId: string | null
  addServer: (server: Omit<ServerConfig, 'id'>) => void
  removeServer: (id: string) => void
  updateServer: (id: string, updates: Partial<ServerConfig>) => void
  setActiveServer: (id: string | null) => void
  getActiveServer: () => ServerConfig | null
  getEnabledServers: () => ServerConfig[]
}

const DEFAULT_SERVERS: ServerConfig[] = [
  {
    id: 'local',
    name: 'Local Server',
    url: 'http://localhost:3001',
    enabled: true,
    priority: 1,
  },
]

export const useServersStore = create<ServersState>()(
  persist(
    (set, get) => ({
      servers: DEFAULT_SERVERS,
      activeServerId: 'local',

      addServer: (server) => {
        const id = crypto.randomUUID()
        set((state) => ({
          servers: [...state.servers, { ...server, id }],
        }))
      },

      removeServer: (id) => {
        set((state) => ({
          servers: state.servers.filter((s) => s.id !== id),
          activeServerId: state.activeServerId === id ? null : state.activeServerId,
        }))
      },

      updateServer: (id, updates) => {
        set((state) => ({
          servers: state.servers.map((s) => (s.id === id ? { ...s, ...updates } : s)),
        }))
      },

      setActiveServer: (id) => {
        set({ activeServerId: id })
      },

      getActiveServer: () => {
        const state = get()
        return state.servers.find((s) => s.id === state.activeServerId) || null
      },

      getEnabledServers: () => {
        return get()
          .servers.filter((s) => s.enabled)
          .sort((a, b) => a.priority - b.priority)
      },
    }),
    {
      name: 'miko-servers',
    },
  ),
)
