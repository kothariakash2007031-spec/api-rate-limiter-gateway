import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Layers,
  KeyRound,
  Terminal,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Gauge,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/ThemeContext'
import { Button } from '@/components/ui/button'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/plans', label: 'Subscription Plans', icon: Layers },
  { to: '/api-keys', label: 'API Keys', icon: KeyRound },
  { to: '/playground', label: 'API Playground', icon: Terminal },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Overview',
    subtitle: 'Gateway health, registered resources, and usage overview',
  },
  '/clients': {
    title: 'Clients',
    subtitle: 'Manage registered API consumers and plan assignments',
  },
  '/plans': {
    title: 'Subscription Plans',
    subtitle: 'Configure requests-per-minute limits and daily quotas',
  },
  '/api-keys': {
    title: 'API Keys',
    subtitle: 'Generate, rotate, and revoke SHA-256 hashed client keys',
  },
  '/playground': {
    title: 'API Playground',
    subtitle: 'Send live requests through the Spring Cloud Gateway (:9090)',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'Service endpoints, proxy configuration, and appearance',
  },
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const currentMeta = PAGE_TITLES[location.pathname] ?? {
    title: 'THROTTLEX',
    subtitle: 'API Gateway & Usage Management Platform',
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/15 border border-accent/40 text-accent">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-wider leading-none text-foreground">
                THROTTLEX
              </span>
              <span className="text-[10px] font-mono text-muted-foreground mt-0.5 leading-none">
                GATEWAY v1.0
              </span>
            </div>
          </NavLink>
          <Button
            variant="ghost"
            size="iconSm"
            className="lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Platform
          </p>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-accent/12 text-foreground border border-accent/30'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-accent"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-accent' : 'text-muted-foreground'
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                  {to === '/playground' && (
                    <span className="ml-auto rounded bg-accent/15 px-1.5 py-0.5 text-[9px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      LIVE
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer info */}
        <div className="border-t border-sidebar-border p-3 space-y-2">
          <div className="rounded-md border border-border/80 bg-muted/40 px-2.5 py-2 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-muted-foreground">Backend</span>
              <span className="text-foreground">:8080</span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-muted-foreground">Gateway</span>
              <span className="text-accent">:9090</span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-muted-foreground">Limiter</span>
              <span className="text-foreground">Redis</span>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground px-1">
            API Gateway &amp; Usage Management Platform
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/95 backdrop-blur px-4 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="iconSm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-foreground truncate leading-tight">
                {currentMeta.title}
              </h1>
              <p className="text-[11px] text-muted-foreground truncate leading-tight hidden sm:block">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-mono text-muted-foreground">
              Local Demo Mode
            </span>
            <Button
              variant="outline"
              size="iconSm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
