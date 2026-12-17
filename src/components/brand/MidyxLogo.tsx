interface MidyxLogoProps {
  showSubtitle?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function MidyxLogo({ showSubtitle = false, size = 'md' }: MidyxLogoProps) {
  const iconDimensions = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9'
  const textClass =
    size === 'sm' ? 'text-lg tracking-[0.2em]' : size === 'lg' ? 'text-3xl tracking-[0.25em]' : 'text-xl tracking-[0.22em]'

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Ícone M estilizado em gradiente Índigo/Violeta */}
      <div className={`relative flex items-center justify-center shrink-0 ${iconDimensions}`}>
        <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <defs>
            <linearGradient id="midyxGradLeft" x1="0" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
            <linearGradient id="midyxGradRight" x1="20" y1="4" x2="48" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
          </defs>
          <path d="M6 38L16 10H24L14 38H6Z" fill="url(#midyxGradLeft)" />
          <path d="M16 10L24 27L34 10H42L32 38H24L27.5 28L21 17L16 10Z" fill="url(#midyxGradRight)" />
          <path d="M35 10H42L37 38H30L35 10Z" fill="#7C3AED" fillOpacity="0.85" />
        </svg>
      </div>

      <div className="flex flex-col">
        <span className={`font-semibold text-white leading-none ${textClass}`}>MIDYX</span>
        {showSubtitle && (
          <span className="text-[10px] tracking-[0.32em] text-[#94A3B8] uppercase mt-1.5 font-medium">
            Gestão Inteligente
          </span>
        )}
      </div>
    </div>
  )
}