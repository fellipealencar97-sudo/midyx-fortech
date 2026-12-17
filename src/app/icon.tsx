import { ImageResponse } from 'next/og'

export function generateImageMetadata() {
  return [
    { id: '192', size: { width: 192, height: 192 }, contentType: 'image/png' },
    { id: '512', size: { width: 512, height: 512 }, contentType: 'image/png' },
  ]
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const iconId = await id
  const dimension = Number(iconId)
  const symbolSize = Math.round(dimension * 0.68)

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle at 50% 48%, #252044 0%, #11101B 48%, #0B0A10 78%)' }}>
        <svg width={symbolSize} height={symbolSize} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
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
    ),
    { width: dimension, height: dimension },
  )
}
