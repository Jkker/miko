import { Moon, Sun } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useTheme } from './theme-provider'
import { cn } from '#/lib/utils'

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className={cn('size-9 rounded-full', className)}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      <Sun className={cn('size-4 transition-transform', isDark && '-rotate-90 scale-0')} />
      <Moon
        className={cn(
          'absolute size-4 transition-transform',
          isDark ? 'rotate-0 scale-100' : 'rotate-90 scale-0',
        )}
      />
    </Button>
  )
}
