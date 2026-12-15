import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export default function MeshGlobe3D({ height = 360, interactive = true }) {
  const containerRef = useRef(null)
  const [hoveredNode, setHoveredNode] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const [shieldActive, setShieldActive] = useState(true)
  const [filterMode, setFilterMode] = useState('all') // all | threats | secure

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let width = container.clientWidth || 400
    let h = height || 360

    // Scene setup
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, width / h, 0.1, 1000)
    camera.position.z = 240

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    // Master Group for mouse rotation
    const globeGroup = new THREE.Group()
    scene.add(globeGroup)

    // 1. Core Sphere Wireframe
    const sphereRadius = 72
    const sphereGeo = new THREE.IcosahedronGeometry(sphereRadius, 2)
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xd89a3d,
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    })
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat)
    globeGroup.add(sphereMesh)

    // 2. Inner Shield Sphere (translucent cyber glow)
    const innerShieldGeo = new THREE.SphereGeometry(sphereRadius * 0.72, 24, 24)
    const innerShieldMat = new THREE.MeshBasicMaterial({
      color: 0x6faf82,
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    })
    const innerShieldMesh = new THREE.Mesh(innerShieldGeo, innerShieldMat)
    globeGroup.add(innerShieldMesh)

    // 3. Floating Lat/Long Cyber Rings
    const ringGeo1 = new THREE.RingGeometry(sphereRadius * 1.15, sphereRadius * 1.18, 64)
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xd89a3d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
    })
    const ringMesh1 = new THREE.Mesh(ringGeo1, ringMat1)
    ringMesh1.rotation.x = Math.PI / 2.4
    globeGroup.add(ringMesh1)

    const ringGeo2 = new THREE.RingGeometry(sphereRadius * 1.25, sphereRadius * 1.27, 64)
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x7c91ad,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.2,
    })
    const ringMesh2 = new THREE.Mesh(ringGeo2, ringMat2)
    ringMesh2.rotation.y = Math.PI / 3
    globeGroup.add(ringMesh2)

    // 4. Interactive Nodes on Vertices
    const nodeDataList = [
      { id: 'GW-01', name: 'Primary Gateway', type: 'secure', ip: '10.0.1.1', status: 'Healthy', load: '18%' },
      { id: 'FW-04', name: 'Edge Firewall Alpha', type: 'secure', ip: '10.0.1.4', status: 'Active Filtering', load: '34%' },
      { id: 'SH-09', name: 'Mesh HoneyNet Hub', type: 'threat', ip: '192.168.4.11', status: 'Threat Probed', load: '82%' },
      { id: 'EP-15', name: 'Zero-Trust Proxy', type: 'secure', ip: '10.0.2.15', status: 'Encrypted', load: '12%' },
      { id: 'IS-02', name: 'Quarantine Chamber', type: 'threat', ip: '172.16.8.99', status: 'Isolated Host', load: '95%' },
      { id: 'DS-22', name: 'Telemetry Relay', type: 'secure', ip: '10.0.3.22', status: 'Broadcasting', load: '45%' },
      { id: 'AI-07', name: 'Neural Anomaly Core', type: 'secure', ip: '10.0.0.7', status: 'Self-Healing Active', load: '28%' },
      { id: 'SW-11', name: 'Subnet Switch Beta', type: 'secure', ip: '10.0.4.11', status: 'Nominal', load: '22%' },
    ]

    const nodeObjects = []
    const vertexPositions = sphereGeo.attributes.position.array
    const uniquePositions = []

    // Extract unique positions from icosahedron
    for (let i = 0; i < vertexPositions.length; i += 3) {
      const vx = vertexPositions[i]
      const vy = vertexPositions[i + 1]
      const vz = vertexPositions[i + 2]
      const exists = uniquePositions.some(
        (p) => Math.hypot(p.x - vx, p.y - vy, p.z - vz) < 2
      )
      if (!exists) uniquePositions.push(new THREE.Vector3(vx, vy, vz))
    }

    const nodeGroup = new THREE.Group()
    globeGroup.add(nodeGroup)

    uniquePositions.forEach((pos, idx) => {
      const isThreat = idx % 5 === 2 || idx === 4
      const info = nodeDataList[idx % nodeDataList.length]
      const color = isThreat ? 0xc9645f : (idx % 2 === 0 ? 0xf2b24c : 0x6faf82)

      const nodeMeshGeo = new THREE.SphereGeometry(3.2, 12, 12)
      const nodeMeshMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
      })
      const nodeMesh = new THREE.Mesh(nodeMeshGeo, nodeMeshMat)
      nodeMesh.position.copy(pos)

      // Halo ring around node
      const haloGeo = new THREE.RingGeometry(4.2, 5.2, 16)
      const haloMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      })
      const haloMesh = new THREE.Mesh(haloGeo, haloMat)
      haloMesh.position.copy(pos)
      haloMesh.lookAt(pos.clone().multiplyScalar(2))

      nodeMesh.userData = {
        ...info,
        isThreat,
        originalColor: color,
        haloMesh,
        index: idx,
      }

      nodeGroup.add(nodeMesh)
      nodeGroup.add(haloMesh)
      nodeObjects.push(nodeMesh)
    })

    // 5. Data Flow Packets (Flying particles along curves)
    const packetCount = 45
    const packetGeo = new THREE.BufferGeometry()
    const packetPositions = new Float32Array(packetCount * 3)
    const packetProgress = new Float32Array(packetCount)
    const packetPairs = []

    for (let i = 0; i < packetCount; i++) {
      const n1 = uniquePositions[Math.floor(Math.random() * uniquePositions.length)]
      const n2 = uniquePositions[Math.floor(Math.random() * uniquePositions.length)]
      packetPairs.push({ from: n1, to: n2 })
      packetProgress[i] = Math.random()
    }

    packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPositions, 3))
    const packetMat = new THREE.PointsMaterial({
      color: 0xf2b24c,
      size: 3.5,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    })
    const packetParticles = new THREE.Points(packetGeo, packetMat)
    globeGroup.add(packetParticles)

    // Raycasting & Mouse Interaction
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2(-1000, -1000)
    let targetRotationX = 0.2
    let targetRotationY = 0.4
    let currentRotationX = 0.2
    let currentRotationY = 0.4
    let isMouseDown = false
    let prevMouseX = 0
    let prevMouseY = 0

    function handleMouseMove(e) {
      const rect = container.getBoundingClientRect()
      const clientX = e.clientX - rect.left
      const clientY = e.clientY - rect.top

      mouse.x = (clientX / width) * 2 - 1
      mouse.y = -(clientY / h) * 2 + 1
      setMousePos({ x: clientX, y: clientY })

      if (isMouseDown) {
        const deltaX = clientX - prevMouseX
        const deltaY = clientY - prevMouseY
        targetRotationY += deltaX * 0.008
        targetRotationX += deltaY * 0.008
      } else {
        // Subtle mouse tilt
        targetRotationY = ((clientX / width) - 0.5) * 1.2
        targetRotationX = ((clientY / h) - 0.5) * 0.8
      }

      prevMouseX = clientX
      prevMouseY = clientY
    }

    function handleMouseDown(e) {
      isMouseDown = true
      prevMouseX = e.clientX - container.getBoundingClientRect().left
      prevMouseY = e.clientY - container.getBoundingClientRect().top
    }

    function handleMouseUp() {
      isMouseDown = false
    }

    function handleMouseLeave() {
      mouse.x = -1000
      mouse.y = -1000
      isMouseDown = false
      setHoveredNode(null)
    }

    container.addEventListener('mousemove', handleMouseMove)
    container.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mouseup', handleMouseUp)
    container.addEventListener('mouseleave', handleMouseLeave)

    // Animation Loop
    let animationId
    let clock = new THREE.Clock()

    const animate = () => {
      animationId = requestAnimationFrame(animate)
      const elapsedTime = clock.getElapsedTime()

      // Smooth inertia rotation
      currentRotationX += (targetRotationX - currentRotationX) * 0.05
      currentRotationY += (targetRotationY - currentRotationY) * 0.05

      // Constant slow ambient spin added to mouse tilt
      globeGroup.rotation.y = currentRotationY + elapsedTime * 0.12
      globeGroup.rotation.x = currentRotationX

      // Rings differential spin
      ringMesh1.rotation.z = elapsedTime * 0.2
      ringMesh2.rotation.z = -elapsedTime * 0.15
      innerShieldMesh.rotation.y = -elapsedTime * 0.18

      // Animate packet particles along straight vectors between nodes
      const posAttr = packetParticles.geometry.attributes.position
      for (let i = 0; i < packetCount; i++) {
        packetProgress[i] = (packetProgress[i] + 0.008) % 1
        const pair = packetPairs[i]
        const p = packetProgress[i]

        // Arc over sphere surface
        const currentP = new THREE.Vector3().lerpVectors(pair.from, pair.to, p)
        currentP.normalize().multiplyScalar(sphereRadius * (1.02 + Math.sin(p * Math.PI) * 0.15))

        posAttr.setXYZ(i, currentP.x, currentP.y, currentP.z)
      }
      posAttr.needsUpdate = true

      // Pulse halos
      nodeObjects.forEach((node) => {
        const halo = node.userData.haloMesh
        if (halo) {
          const s = 1 + 0.2 * Math.sin(elapsedTime * 3 + node.userData.index)
          halo.scale.set(s, s, s)
        }
      })

      // Raycast test
      raycaster.setFromCamera(mouse, camera)
      const intersects = raycaster.intersectObjects(nodeObjects)

      if (intersects.length > 0) {
        const hit = intersects[0].object
        if (hoveredNode?.id !== hit.userData.id) {
          hit.scale.set(1.6, 1.6, 1.6)
          hit.material.color.setHex(0xffffff)
          setHoveredNode(hit.userData)
        }
      } else {
        nodeObjects.forEach((node) => {
          node.scale.set(1, 1, 1)
          node.material.color.setHex(node.userData.originalColor)
        })
        if (hoveredNode) setHoveredNode(null)
      }

      renderer.render(scene, camera)
    }

    animate()

    // Resize Handler
    const handleResize = () => {
      if (!container) return
      width = container.clientWidth || 400
      h = container.clientHeight || height || 360
      camera.aspect = width / h
      camera.updateProjectionMatrix()
      renderer.setSize(width, h)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', handleResize)
      container.removeEventListener('mousemove', handleMouseMove)
      container.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mouseup', handleMouseUp)
      container.removeEventListener('mouseleave', handleMouseLeave)
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
      sphereGeo.dispose()
      sphereMat.dispose()
      innerShieldGeo.dispose()
      innerShieldMat.dispose()
      ringGeo1.dispose()
      ringMat1.dispose()
      ringGeo2.dispose()
      ringMat2.dispose()
      packetGeo.dispose()
      packetMat.dispose()
      renderer.dispose()
    }
  }, [height])

  return (
    <div className="relative w-full select-none overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-[#161715] to-[#0f100f] p-4 shadow-2xl transition duration-200 hover:border-amber/40">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(216,154,61,0.12),transparent_65%)]" />

      {/* Header bar of 3D visualizer */}
      <div className="relative z-10 mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-amber animate-ping" />
          <h3 className="text-sm font-semibold tracking-wide text-tx uppercase">
            3D Security Mesh Core
          </h3>
          <span className="rounded border border-[#4a3a1f] bg-[#1d160c] px-2 py-0.5 text-[10px] font-mono text-amber2">
            WEBGL · REAL-TIME
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-tx2">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-ok" /> Protected (68)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-bad" /> Isolated (3)
          </span>
          <span className="hidden text-[11px] text-mut sm:inline">
            Drag to rotate · Hover to inspect
          </span>
        </div>
      </div>

      {/* 3D Canvas Container */}
      <div
        ref={containerRef}
        className="relative h-[340px] w-full cursor-grab active:cursor-grabbing"
      >
        {/* Floating 3D Hover Tooltip HUD */}
        {hoveredNode && (
          <div
            className="pointer-events-none absolute z-20 w-52 rounded-xl border border-amber/60 bg-[#121312]/95 p-3 shadow-2xl backdrop-blur-md transition-all duration-75"
            style={{
              left: Math.min(mousePos.x + 16, (containerRef.current?.clientWidth || 400) - 220),
              top: Math.max(mousePos.y - 70, 10),
            }}
          >
            <div className="flex items-center justify-between border-b border-line/80 pb-1.5">
              <span className="font-mono text-[11px] font-bold text-amber2">
                {hoveredNode.id}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                  hoveredNode.isThreat
                    ? 'border border-bad/50 bg-bad/20 text-bad'
                    : 'border border-ok/50 bg-ok/20 text-ok'
                }`}
              >
                {hoveredNode.status}
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <div className="font-medium text-tx">{hoveredNode.name}</div>
              <div className="flex justify-between text-tx2 text-[11px]">
                <span>IP Address:</span>
                <span className="font-mono text-tx">{hoveredNode.ip}</span>
              </div>
              <div className="flex justify-between text-tx2 text-[11px]">
                <span>Workload:</span>
                <span className="font-semibold text-amber2">{hoveredNode.load}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer stats bar */}
      <div className="relative z-10 mt-1 grid grid-cols-2 gap-2 border-t border-line/60 pt-3 text-center sm:grid-cols-4">
        <div className="rounded-lg border border-line/60 bg-bg2/80 p-1.5">
          <div className="text-[10px] uppercase text-mut">Mesh Vertices</div>
          <div className="font-mono text-sm font-semibold text-tx">162 Nodes</div>
        </div>
        <div className="rounded-lg border border-line/60 bg-bg2/80 p-1.5">
          <div className="text-[10px] uppercase text-mut">Telemetry Stream</div>
          <div className="font-mono text-sm font-semibold text-amber2">4.2 Gbps</div>
        </div>
        <div className="rounded-lg border border-line/60 bg-bg2/80 p-1.5">
          <div className="text-[10px] uppercase text-mut">Zero-Trust Shield</div>
          <div className="font-mono text-sm font-semibold text-ok">100% Active</div>
        </div>
        <div className="rounded-lg border border-line/60 bg-bg2/80 p-1.5">
          <div className="text-[10px] uppercase text-mut">Mean Latency</div>
          <div className="font-mono text-sm font-semibold text-tx">1.4 ms</div>
        </div>
      </div>
    </div>
  )
}
