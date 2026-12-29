import React, { createContext, useCallback, useContext, useState } from 'react'
import type { ActivityEntry } from '@/types/api'

interface DemoStateContextValue {
  activity: ActivityEntry[]
  addActivity: (entry: Omit<ActivityEntry, 'id'>) => void
  clearActivity: () => void
  lastGeneratedKey: { apiKey: string; keyPrefix: string; clientId: number } | null
  setLastGeneratedKey: (k: { apiKey: string; keyPrefix: string; clientId: number } | null) => void
  redisObservedActive: boolean
  markRedisObserved: () => void
}

const DemoStateContext = createContext<DemoStateContextValue | undefined>(undefined)

export function DemoStateProvider({ children }: { children: React.ReactNode }) {
  const [activity, setActivity] = useState<ActivityEntry[]>([])
  const [lastGeneratedKey, setLastGeneratedKey] = useState<{
    apiKey: string
    keyPrefix: string
    clientId: number
  } | null>(null)
  const [redisObservedActive, setRedisObservedActive] = useState(false)

  const addActivity = useCallback((entry: Omit<ActivityEntry, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setActivity((prev) => [{ ...entry, id }, ...prev].slice(0, 50))
  }, [])

  const clearActivity = useCallback(() => setActivity([]), [])
  const markRedisObserved = useCallback(() => setRedisObservedActive(true), [])

  return (
    <DemoStateContext.Provider
      value={{
        activity,
        addActivity,
        clearActivity,
        lastGeneratedKey,
        setLastGeneratedKey,
        redisObservedActive,
        markRedisObserved,
      }}
    >
      {children}
    </DemoStateContext.Provider>
  )
}

export function useDemoState() {
  const ctx = useContext(DemoStateContext)
  if (!ctx) throw new Error('useDemoState must be used within DemoStateProvider')
  return ctx
}
