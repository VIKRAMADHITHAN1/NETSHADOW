import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'

export default function MiniCyberCore({ size = 36, color = 0xd89a3d }) {
  const mountRef = useRef(null)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
    camera.position.z = 24

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(size, size)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    el.appendChild(renderer.domElement)

    // Inner core octahedron
    const geo = new THREE.OctahedronGeometry(6.5, 0)
    const mat = new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    })
    const mesh = new THREE.Mesh(geo, mat)
    scene.add(mesh)

    // Outer orbiting ring
    const ringGeo = new THREE.RingGeometry(8.5, 9.2, 24)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf2b24c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = Math.PI / 3
    scene.add(ring)

    let reqId
    let speed = 0.02
    let mouseOver = false

    const onEnter = () => {
      mouseOver = true
      mat.opacity = 1.0
      mat.color.setHex(0xffffff)
    }

    const onLeave = () => {
      mouseOver = false
      mat.opacity = 0.85
      mat.color.setHex(color)
    }

    el.addEventListener('mouseenter', onEnter)
    el.addEventListener('mouseleave', onLeave)

    const animate = () => {
      reqId = requestAnimationFrame(animate)
      const targetSpeed = mouseOver ? 0.08 : 0.02
      speed += (targetSpeed - speed) * 0.1

      mesh.rotation.x += speed * 1.2
      mesh.rotation.y += speed * 1.5
      ring.rotation.z -= speed * 1.8

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(reqId)
      el.removeEventListener('mouseenter', onEnter)
      el.removeEventListener('mouseleave', onLeave)
      if (renderer.domElement && el.contains(renderer.domElement)) {
        el.removeChild(renderer.domElement)
      }
      geo.dispose()
      mat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      renderer.dispose()
    }
  }, [size, color])

  return (
    <div
      ref={mountRef}
      className="inline-flex cursor-pointer items-center justify-center transition-transform hover:scale-110"
      style={{ width: size, height: size }}
      title="3D Security Core - Hover to inspect"
    />
  )
}
