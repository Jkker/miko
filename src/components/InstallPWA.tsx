import { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Download, Info } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone, setIsStandalone] = useState(false)
  const [showDebug] = useState(import.meta.env.DEV)

  useEffect(() => {
    console.log('[InstallPWA] Component mounted, listening for beforeinstallprompt event')

    // Check if already installed
    const standalone = window.matchMedia('(display-mode: standalone)').matches
    setIsStandalone(standalone)

    if (standalone) {
      console.log('[InstallPWA] App is already installed (standalone mode)')
      return
    }

    function isBeforeInstallPromptEvent(ev: Event): ev is BeforeInstallPromptEvent {
      return 'prompt' in ev
    }

    const handler = (e: Event) => {
      console.log('[InstallPWA] beforeinstallprompt event fired!', e)
      e.preventDefault()
      if (isBeforeInstallPromptEvent(e)) {
        setDeferredPrompt(e)
      }
    }

    window.addEventListener('beforeinstallprompt', handler)

    return () => {
      console.log('[InstallPWA] Component unmounting, removing listener')
      window.removeEventListener('beforeinstallprompt', handler)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    console.log('[InstallPWA] User choice:', outcome)
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }

  // Show debug info in dev mode
  if (showDebug && !deferredPrompt && !isStandalone) {
    return (
      <Button variant="ghost" size="sm" disabled title="PWA install not available yet">
        <Info className="size-4" />
        <span className="ml-1 hidden sm:inline">Install</span>
      </Button>
    )
  }

  // Don't show if already installed
  if (isStandalone) return null

  // Don't show if prompt not available
  if (!deferredPrompt) return null

  return (
    <Button variant="ghost" size="sm" onClick={handleInstall} title="Install app">
      <Download className="size-4" />
      <span className="ml-1 hidden sm:inline">Install</span>
    </Button>
  )
}
