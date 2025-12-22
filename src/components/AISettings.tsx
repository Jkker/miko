import { useState, useEffect } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { useAIStore, type AIProviderType } from '#/lib/ai/index'
import { Sparkles, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'

const getDefaultModel = (type: string) => {
  switch (type) {
    case 'openai':
      return 'gpt-4o-mini'
    case 'anthropic':
      return 'claude-3-5-haiku-20241022'
    default:
      return ''
  }
}

export function AISettings() {
  const { provider, setProvider, isChromeSummarizerAvailable } = useAIStore()
  const [showApiKey, setShowApiKey] = useState(false)
  const [formData, setFormData] = useState({
    type: provider.type,
    apiKey: provider.apiKey || '',
    model: provider.model || '',
    baseURL: provider.baseURL || '',
  })
  const [chromeSummarizerAvailable, setChromeSummarizerAvailable] = useState(false)

  useEffect(() => {
    void isChromeSummarizerAvailable().then(setChromeSummarizerAvailable)
  }, [isChromeSummarizerAvailable])

  const handleSave = () => {
    // Validate based on provider type
    if (formData.type === 'openai' || formData.type === 'anthropic') {
      if (!formData.apiKey.trim()) {
        toast.error('API key is required for this provider')
        return
      }
    }

    setProvider({
      type: formData.type,
      apiKey: formData.apiKey || undefined,
      model: formData.model || undefined,
      baseURL: formData.baseURL || undefined,
    })
    toast.success('AI settings saved')
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5" />
        <h2 className="text-lg font-semibold">AI Summarization</h2>
      </div>

      <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Configure AI provider for automatic content summarization. Summaries help you quickly
          understand saved content at a glance.
        </p>
      </div>

      <div className="space-y-4 p-4 border rounded-lg bg-card">
        <div className="space-y-2">
          <label className="text-sm font-medium">Provider</label>
          <select
            value={formData.type}
            onChange={(e) => {
              const newType = e.target.value as AIProviderType
              setFormData({
                ...formData,
                type: newType,
                model: getDefaultModel(newType),
              })
            }}
            className="w-full p-2 border rounded bg-background"
          >
            <option value="disabled">Disabled</option>
            <option value="chrome-summarizer">
              Chrome Summarizer API {chromeSummarizerAvailable ? '✓' : '(Not Available)'}
            </option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
          </select>
        </div>

        {(formData.type === 'openai' || formData.type === 'anthropic') && (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">API Key</label>
              <div className="flex gap-2">
                <Input
                  type={showApiKey ? 'text' : 'password'}
                  placeholder={`Your ${formData.type === 'openai' ? 'OpenAI' : 'Anthropic'} API key`}
                  value={formData.apiKey}
                  onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                  className="flex-1"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowApiKey(!showApiKey)}
                  type="button"
                >
                  {showApiKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Model (Optional)</label>
              <Input
                placeholder={getDefaultModel(formData.type)}
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to use default: {getDefaultModel(formData.type)}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Base URL (Optional)</label>
              <Input
                placeholder={
                  formData.type === 'openai'
                    ? 'https://api.openai.com/v1'
                    : 'https://api.anthropic.com'
                }
                value={formData.baseURL}
                onChange={(e) => setFormData({ ...formData, baseURL: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to use default endpoint. Use for custom endpoints or proxies.
              </p>
            </div>
          </>
        )}

        {formData.type === 'chrome-summarizer' && !chromeSummarizerAvailable && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded text-sm">
            <p className="text-amber-800">
              Chrome Summarizer API is not available in your browser. This feature requires Chrome
              Canary with the Summarization API enabled.
            </p>
            <a
              href="https://developer.chrome.com/docs/ai/summarizer-api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-600 underline hover:text-amber-700 mt-1 inline-block"
            >
              Learn how to enable it →
            </a>
          </div>
        )}

        <Button onClick={handleSave} className="w-full">
          Save AI Settings
        </Button>
      </div>
    </div>
  )
}
