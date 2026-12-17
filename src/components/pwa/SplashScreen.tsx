'use client'

import { useEffect, useState } from 'react'

export function SplashScreen() {
  const [visible, setVisible] = useState(false)
  const [fading, setFading] = useState(false)

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('midyx-splash-seen') === '1') {
        return
      }
      setVisible(true)
    } catch {
      setVisible(true)
    }
  }, [])

  useEffect(() => {
    if (!visible) return

    const fadeTimer = window.setTimeout(() => {
      setFading(true)
    }, 1150)

    const removeTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem('midyx-splash-seen', '1')
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }
      setVisible(false)
    }, 1500)

    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(removeTimer)
    }
  }, [visible])

  if (!visible) return null

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#F4F6FB] text-[#0F172A] transition-opacity duration-300 dark:bg-[#0B0A10] dark:text-white ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.12),transparent_48%),radial-gradient(ellipse_at_65%_35%,rgba(99,102,241,0.08),transparent_38%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.16),transparent_48%),radial-gradient(ellipse_at_65%_35%,rgba(99,102,241,0.1),transparent_38%)]" />

      <div className="relative flex flex-col items-center">
        <div
          style={{
            animation: 'midyxSplashLogo 700ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}
          className="h-20 w-20 motion-reduce:!animate-none"
        >
          <svg
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full"
          >
            <defs>
              <linearGradient
                id="midyxGradLeft"
                x1="0"
                y1="0"
                x2="24"
                y2="48"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#4F46E5" />
              </linearGradient>
              <linearGradient
                id="midyxGradRight"
                x1="20"
                y1="4"
                x2="48"
                y2="44"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#A855F7" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
            <path d="M6 38L16 10H24L14 38H6Z" fill="url(#midyxGradLeft)" />
            <path
              d="M16 10L24 27L34 10H42L32 38H24L27.5 28L21 17L16 10Z"
              fill="url(#midyxGradRight)"
            />
            <path
              d="M35 10H42L37 38H30L35 10Z"
              fill="#7C3AED"
              fillOpacity="0.85"
            />
          </svg>
        </div>

        <div
          style={{
            animation: 'midyxSplashText 500ms ease-out 180ms both',
          }}
          className="mt-5 flex flex-col items-center motion-reduce:!animate-none"
        >
          <h1 className="text-3xl font-semibold tracking-[0.24em]">MIDYX</h1>
          <p className="mt-2 text-xs font-medium tracking-[0.16em] text-slate-500 dark:text-[#94A3B8]">
            Gestão Inteligente • FILTRAMAX
          </p>
        </div>

        <div className="mt-9 h-1 w-36 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            style={{
              animation:
                'midyxSplashBar 1.1s cubic-bezier(0.65, 0, 0.35, 1) both',
            }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#6366F1] to-[#7C3AED] motion-reduce:!animate-none"
          />
        </div>
      </div>
    </div>
  )
}
