'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Clock, LogOut, ShieldAlert } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const STORAGE_KEY = 'midyx-last-activity'
const INACTIVITY_LIMIT_MS = 60 * 60 * 1000
const WARNING_THRESHOLD_MS = 2 * 60 * 1000
const ACTIVITY_THROTTLE_MS = 5 * 1000

export function InactivityGuard() {
  const [showWarning, setShowWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil(WARNING_THRESHOLD_MS / 1000)
  )
  const [signingOut, setSigningOut] = useState(false)

  const lastRecordedRef = useRef<number>(0)
  const signingOutRef = useRef<boolean>(false)
  const showWarningRef = useRef<boolean>(false)

  const writeLastActivity = useCallback((timestamp: number) => {
    lastRecordedRef.current = timestamp
    try {
      window.localStorage.setItem(STORAGE_KEY, String(timestamp))
    } catch {
      // Ignora indisponibilidade de localStorage
    }
  }, [])

  const readLastActivity = useCallback((): number => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      const parsed = raw ? Number(raw) : 0
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed
      }
    } catch {
      // Ignora indisponibilidade de localStorage
    }
    return lastRecordedRef.current
  }, [])

  const performAutoLogout = useCallback(
    async (withInactivityReason: boolean) => {
      if (signingOutRef.current) return
      signingOutRef.current = true
      setSigningOut(true)

      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {
        // Ignora indisponibilidade de localStorage
      }

      try {
        const supabase = createClient()
        await supabase.auth.signOut()
      } catch {
        // Prossegue com redirecionamento mesmo se houver falha de rede
      }

      const target = withInactivityReason
        ? '/login?reason=inactivity'
        : '/login'
      window.location.replace(target)
    },
    []
  )

  const handleContinueConnected = useCallback(() => {
    const now = Date.now()
    writeLastActivity(now)
    showWarningRef.current = false
    setShowWarning(false)
    setSecondsLeft(Math.ceil(WARNING_THRESHOLD_MS / 1000))
  }, [writeLastActivity])

  useEffect(() => {
    const now = Date.now()
    const existing = readLastActivity()

    if (existing > 0 && now - existing >= INACTIVITY_LIMIT_MS) {
      void performAutoLogout(true)
      return
    }

    if (existing <= 0) {
      writeLastActivity(now)
    } else {
      lastRecordedRef.current = existing
    }

    const registerActivity = () => {
      if (signingOutRef.current || showWarningRef.current) return
      const current = Date.now()
      if (current - readLastActivity() >= ACTIVITY_THROTTLE_MS) {
        writeLastActivity(current)
      }
    }

    const evaluateInactivity = () => {
      if (signingOutRef.current) return
      const current = Date.now()
      const last = readLastActivity()
      if (last <= 0) {
        writeLastActivity(current)
        return
      }

      const elapsed = current - last
      if (elapsed >= INACTIVITY_LIMIT_MS) {
        void performAutoLogout(true)
        return
      }

      const remainingMs = INACTIVITY_LIMIT_MS - elapsed
      if (remainingMs <= WARNING_THRESHOLD_MS) {
        showWarningRef.current = true
        setShowWarning(true)
        setSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)))
      } else if (showWarningRef.current) {
        showWarningRef.current = false
        setShowWarning(false)
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return
      const synced = Number(event.newValue)
      if (Number.isFinite(synced) && synced > 0) {
        lastRecordedRef.current = synced
        if (Date.now() - synced < INACTIVITY_LIMIT_MS - WARNING_THRESHOLD_MS) {
          showWarningRef.current = false
          setShowWarning(false)
        }
      }
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        evaluateInactivity()
      }
    }

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
      'mousemove',
    ]

    for (const eventName of activityEvents) {
      window.addEventListener(eventName, registerActivity, { passive: true })
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    const intervalId = window.setInterval(evaluateInactivity, 1000)

    return () => {
      for (const eventName of activityEvents) {
        window.removeEventListener(eventName, registerActivity)
      }
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.clearInterval(intervalId)
    }
  }, [performAutoLogout, readLastActivity, writeLastActivity])

  if (!showWarning) return null

  const minutes = Math.floor(secondsLeft / 60)
  const seconds = secondsLeft % 60
  const formattedCountdown = `${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')}`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inactivity-modal-title"
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#1E1C2E] dark:bg-[#13121D]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="inactivity-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Sessão prestes a expirar
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
              Por segurança, você será desconectado automaticamente por
              inatividade em:
            </p>
          </div>
        </div>

        <div className="my-5 flex items-center justify-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-3.5 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
          <Clock className="h-5 w-5" />
          <span>{formattedCountdown}</span>
        </div>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void performAutoLogout(false)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200 disabled:opacity-60 cursor-pointer dark:border-[#1E1C2E] dark:bg-[#0B0A10] dark:text-[#94A3B8] dark:hover:bg-[#1A1829] dark:hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? 'Saindo...' : 'Sair agora'}</span>
          </button>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleContinueConnected}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 transition hover:from-[#5558E6] hover:to-[#6D28D9] disabled:opacity-60 cursor-pointer"
          >
            Continuar conectado
          </button>
        </div>
      </div>
    </div>
  )
}
