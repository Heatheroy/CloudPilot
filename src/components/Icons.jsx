import React from 'react'
import * as Lucide from 'lucide-react'

export function Icon({ name, size = 18, strokeWidth = 1.8, ...props }) {
  const C = Lucide[name] || Lucide.Circle
  return <C size={size} strokeWidth={strokeWidth} {...props} />
}

export const BrandMark = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="brandGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#6D8BFF" />
        <stop offset="0.5" stopColor="#5B5BF6" />
        <stop offset="1" stopColor="#9B5CF0" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#brandGrad)" />
    <path d="M11 26.5 17.5 14l5 9.5L29 13" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="29" cy="13" r="2.4" fill="white" />
  </svg>
)
