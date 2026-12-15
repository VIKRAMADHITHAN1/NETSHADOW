import React from 'react'

export default function Button({ variant = '', className = '', children, ...p }) {
  const variantClass =
    variant === 'primary'
      ? 'btn-pri shadow-[0_0_12px_rgba(216,154,61,0.25)] hover:shadow-[0_0_18px_rgba(242,178,76,0.4)]'
      : variant === 'danger'
      ? 'btn-bad shadow-[0_0_12px_rgba(201,100,95,0.25)] hover:shadow-[0_0_18px_rgba(201,100,95,0.4)]'
      : 'hover:border-amber/50 hover:bg-[#1c1d1a]'

  return (
    <button
      className={`btn group relative overflow-hidden transition-all duration-150 active:scale-[0.97] active:translate-y-0.5 ${variantClass} ${className}`}
      {...p}
    >
      {/* Subtle hover shine sheen reflection */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-full top-0 block -translate-x-full transform bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
      />
      <span className="relative z-10 flex items-center gap-1.5">{children}</span>
    </button>
  )
}
