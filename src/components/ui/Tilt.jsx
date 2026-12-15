import React, { useState } from 'react'
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion'

export default function Tilt({
  children,
  className = '',
  max = 7,
  glare = true,
  depth = 16,
  ...p
}) {
  const [isHovered, setIsHovered] = useState(false)
  const x = useMotionValue(0.5)
  const y = useMotionValue(0.5)

  // Spring physics for buttery-smooth 3D rotation
  const rX = useSpring(useMotionValue(0), { stiffness: 280, damping: 25 })
  const rY = useSpring(useMotionValue(0), { stiffness: 280, damping: 25 })

  // Transform coordinates into percentages for dynamic gradient tracking
  const xPct = useTransform(x, (v) => `${(v * 100).toFixed(1)}%`)
  const yPct = useTransform(y, (v) => `${(v * 100).toFixed(1)}%`)

  const glareBg = useMotionTemplate`radial-gradient(350px circle at ${xPct} ${yPct}, rgba(242,178,76,0.14), transparent 65%)`
  const borderBg = useMotionTemplate`radial-gradient(220px circle at ${xPct} ${yPct}, rgba(242,178,76,0.4), transparent 60%)`

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    x.set(px)
    y.set(py)
    rY.set((px - 0.5) * max * 2)
    rX.set((0.5 - py) * max * 2)
  }

  function onEnter() {
    setIsHovered(true)
  }

  function onLeave() {
    setIsHovered(false)
    rX.set(0)
    rY.set(0)
    x.set(0.5)
    y.set(0.5)
  }

  return (
    <motion.section
      className={`card relative transition-shadow duration-300 ${
        isHovered ? 'shadow-[0_12px_32px_rgba(0,0,0,0.5),0_0_20px_rgba(216,154,61,0.1)]' : ''
      } ${className}`}
      style={{
        rotateX: rX,
        rotateY: rY,
        transformPerspective: 1000,
        transformStyle: 'preserve-3d',
      }}
      onMouseEnter={onEnter}
      onMouseMove={(e) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        onMove(e)
      }}
      onMouseLeave={onLeave}
      {...p}
    >
      {/* 3D Border Light Tracking */}
      {isHovered && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-2xl opacity-60 transition-opacity duration-300"
          style={{
            background: borderBg,
            mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            maskComposite: 'exclude',
            WebkitMaskComposite: 'xor',
            padding: '1px',
          }}
        />
      )}

      {/* Dynamic Mouse Glare */}
      {glare && isHovered && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl"
          style={{ background: glareBg }}
        />
      )}

      {/* 3D Elevated Content Layer */}
      <div
        className="relative z-10 transition-transform duration-200"
        style={{ transform: isHovered ? `translateZ(${depth}px)` : 'translateZ(0px)' }}
      >
        {children}
      </div>
    </motion.section>
  )
}
