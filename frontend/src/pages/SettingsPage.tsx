import { useState } from 'react'
import { Server, Shield, Sun, Moon, RefreshCw } from 'lucide-react'
import {
  BACKEND_BASE_URL,
  GATEWAY_BASE_URL,
  checkBackendHealth,
  checkGatewayHealth,
} from '@/services/api'
import { useTheme } from '@/context/ThemeContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusDot } from '@/components/shared/StatusDot'

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [testing, setTesting] = useState(false)
  const [backendUp, setBackendUp] = useState<boolean | null>(null)
  const [gatewayUp, setGatewayUp] = useState<boolean | null>(null)

  const runCheck = async () => {
    setTesting(true)
    const [b, g] = await Promise.all([checkBackendHealth(), checkGatewayHealth()])
    setBackendUp(b.online)
    setGatewayUp(g.online)
    setTesting(false)
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Service Connections</CardTitle>
            <CardDescription className="mt-1">
              Configured Axios base URLs (proxied via Vite dev server to avoid CORS errors)
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={runCheck} disabled={testing}>
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Test Connections
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-border bg-muted/30 p-3.5">
            <div className="flex items-start gap-3">
              <Server className="h-4 w-4 text-muted-foreground mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-foreground">Management Backend</p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Axios baseURL: <span className="text-foreground">{BACKEND_BASE_URL}</span> → http://localhost:8080
                </p>
              </div>
            </div>
            {backendUp !== null && (
              <Badge variant={backendUp ? 'success' : 'destructive'}>
                <StatusDot status={backendUp ? 'online' : 'offline'} />
                {backendUp ? 'Reachable' : 'Offline'}
              </Badge>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-border bg-muted/30 p-3.5">
            <div className="flex items-start gap-3">
              <Shield className="h-4 w-4 text-muted-foreground mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-foreground">API Gateway</p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Axios baseURL: <span className="text-foreground">{GATEWAY_BASE_URL}</span> → http://localhost:9090
                </p>
              </div>
            </div>
            {gatewayUp !== null && (
              <Badge variant={gatewayUp ? 'success' : 'destructive'}>
                <StatusDot status={gatewayUp ? 'online' : 'offline'} />
                {gatewayUp ? 'Reachable' : 'Offline'}
              </Badge>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground pt-1">
            Override endpoints at build time with <code className="font-mono">VITE_BACKEND_URL</code> and{' '}
            <code className="font-mono">VITE_GATEWAY_URL</code> environment variables.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Choose your preferred dashboard color mode.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Button
            variant={theme === 'dark' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            Dark Mode
          </Button>
          <Button
            variant={theme === 'light' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            Light Mode
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
