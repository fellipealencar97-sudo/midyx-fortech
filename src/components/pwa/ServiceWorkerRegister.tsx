'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return

    void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Falha ao registrar o service worker:', error)
    })
  }, [])

  return null
}
