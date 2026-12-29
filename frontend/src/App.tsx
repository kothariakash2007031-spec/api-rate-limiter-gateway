import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/context/ThemeContext'
import { DemoStateProvider } from '@/context/DemoStateContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { OverviewPage } from '@/pages/OverviewPage'
import { ClientsPage } from '@/pages/ClientsPage'
import { PlansPage } from '@/pages/PlansPage'
import { ApiKeysPage } from '@/pages/ApiKeysPage'
import { PlaygroundPage } from '@/pages/PlaygroundPage'
import { SettingsPage } from '@/pages/SettingsPage'

export function App() {
  return (
    <ThemeProvider>
      <DemoStateProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/api-keys" element={<ApiKeysPage />} />
              <Route path="/playground" element={<PlaygroundPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DemoStateProvider>
    </ThemeProvider>
  )
}

export default App
