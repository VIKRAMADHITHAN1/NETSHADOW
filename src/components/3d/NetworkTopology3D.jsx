import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Filter, Layers, Maximize2, RotateCcw, Shield, ZoomIn, ZoomOut } from 'lucide-react'

export default function NetworkTopology3D() {
  const mountRef = useRef(null)
  const [selectedNode, setSelectedNode] = useState(null)
  const [filter, setFilter] = useState('all') // 'all' | 'alert' | 'secure'
  const [nodeCount, setNodeCount] = useState({ total: 42, active: 38, alert: 4 })

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    let width = el.clientWidth || 800
    let height = el.clientHeight || 580

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x090a09, 0.0018)

    const camera = new THREE.PerspectiveCamera(50, width / height, 1, 1000)
    camera.position.set(0, 120, 260)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x090a09, 1)
    el.appendChild(renderer.domElement)

    // Master World Group
    const world = new THREE.Group()
    scene.add(world)

    // 1. Grid Planes representing Architecture Tiers
    const grid1 = new THREE.GridHelper(280, 20, 0xd89a3d, 0x1f201d)
    grid1.position.y = -60
    world.add(grid1)

    const grid2 = new THREE.GridHelper(240, 16, 0x6faf82, 0x151614)
    grid2.position.y = 0
    world.add(grid2)

    const grid3 = new THREE.GridHelper(200, 14, 0x7c91ad, 0x151614)
    grid3.position.y = 60
    world.add(grid3)

    // 2. Generate Multi-tiered Nodes
    const tiers = [
      { name: 'Endpoint Subnet', y: -60, count: 18, color: 0x6faf82 },
      { name: 'Core Mesh & Zero Trust', y: 0, count: 16, color: 0xf2b24c },
      { name: 'Edge Gateways & Ingress', y: 60, count: 8, color: 0x7c91ad },
    ]

    const allNodes = []
    const linesGroup = new THREE.Group()
    world.add(linesGroup)

    const nodeNames = [
      'Auth-Gateway-01', 'TLS-Proxy-East', 'Ingress-WAF-A', 'DMZ-Bypass-Guard',
      'Mesh-Relay-Alpha', 'Service-Mesh-02', 'Redis-Cache-Cluster', 'Kafka-Queue-Worker',
      'API-Server-Main', 'Worker-Node-41', 'Worker-Node-42', 'DB-Primary-PG',
      'DB-Replica-PG', 'Endpoint-Laptop-CEO', 'IoT-Sensor-HVAC', 'Quarantined-VLAN-9'
    ]

    tiers.forEach((tier, tierIdx) => {
      for (let i = 0; i < tier.count; i++) {
        const angle = (i / tier.count) * Math.PI * 2 + tierIdx * 0.4
        const radius = 35 + Math.random() * 60
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius
        const y = tier.y + (Math.random() - 0.5) * 8

        const isAlert = tierIdx === 0 && (i === 3 || i === 7)
        const nodeColor = isAlert ? 0xc9645f : tier.color

        const geo = new THREE.SphereGeometry(3.6, 16, 16)
        const mat = new THREE.MeshBasicMaterial({ color: nodeColor })
        const mesh = new THREE.Mesh(geo, mat)
        mesh.position.set(x, y, z)

        // Pulsing wireframe ring
        const ringGeo = new THREE.RingGeometry(4.8, 5.6, 16)
        const ringMat = new THREE.MeshBasicMaterial({
          color: nodeColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
        })
        const ringMesh = new THREE.Mesh(ringGeo, ringMat)
        ringMesh.position.set(x, y, z)
        ringMesh.rotation.x = Math.PI / 2

        mesh.userData = {
          id: `NS-${tierIdx + 1}${i < 9 ? '0' + (i + 1) : i + 1}`,
          name: nodeNames[i % nodeNames.length] + (i > 15 ? ` #${i}` : ''),
          tier: tier.name,
          status: isAlert ? 'Threat Detected (Isolated)' : 'Operational',
          isAlert,
          ip: `10.${tierIdx}.${Math.floor(i / 4) + 1}.${(i % 16) + 10}`,
          latency: `${Math.floor(1 + Math.random() * 8)}ms`,
          color: nodeColor,
          ringMesh,
        }

        world.add(mesh)
        world.add(ringMesh)
        allNodes.push(mesh)
      }
    })

    // 3. Connect nodes with 3D Cyber Beams
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xd89a3d,
      transparent: true,
      opacity: 0.18,
    })

    const linePoints = []
    for (let i = 0; i < allNodes.length; i++) {
      for (let j = i + 1; j < allNodes.length; j++) {
        const d = allNodes[i].position.distanceTo(allNodes[j].position)
        if (d < 50 && Math.random() > 0.45) {
          linePoints.push(allNodes[i].position.clone())
          linePoints.push(allNodes[j].position.clone())
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints)
    const lineMesh = new THREE.LineSegments(lineGeo, lineMat)
    linesGroup.add(lineMesh)

    // Mouse Interaction
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2(-1000, -1000)
    let isDragging = false
    let prevMousePos = { x: 0, y: 0 }
    let rotX = 0.3
    let rotY = 0.6
    let targetZoom = 260

    const onMouseDown = (e) => {
      isDragging = true
      prevMousePos = { x: e.clientX, y: e.clientY }
    }

    const onMouseMove = (e) => {
      const rect = el.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / height) * 2 + 1

      if (isDragging) {
        const dx = e.clientX - prevMousePos.x
        const dy = e.clientY - prevMousePos.y
        rotY += dx * 0.006
        rotX = Math.max(-0.2, Math.min(1.2, rotX + dy * 0.006))
        prevMousePos = { x: e.clientX, y: e.clientY }
      }
    }

    const onMouseUp = () => {
      isDragging = false
    }

    const onWheel = (e) => {
      e.preventDefault()
      targetZoom = Math.max(120, Math.min(420, targetZoom + e.deltaY * 0.2))
    }

    const onClick = () => {
      raycaster.setFromCamera(mouse, camera)
      const hits = raycaster.intersectObjects(allNodes)
      if (hits.length > 0) {
        setSelectedNode(hits[0].object.userData)
      }
    }

    el.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('click', onClick)

    // Animation Loop
    let animId
    const clock = new THREE.Clock()

    const animate = () => {
      animId = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()

      // Smooth rotate & zoom
      if (!isDragging) {
        rotY += 0.002 // slow ambient rotation
      }
      world.rotation.y = rotY
      world.rotation.x = rotX

      camera.position.z += (targetZoom - camera.position.z) * 0.08
      camera.position.y = 80 + (targetZoom - 200) * 0.3

      // Pulse node rings
      allNodes.forEach((node) => {
        const ring = node.userData.ringMesh
        if (ring) {
          const s = 1 + (node.userData.isAlert ? 0.35 : 0.15) * Math.sin(t * 4 + node.position.x)
          ring.scale.set(s, s, s)
        }
      })

      // Raycast hover effect
      raycaster.setFromCamera(mouse, camera)
      const intersects = raycaster.intersectObjects(allNodes)

      if (intersects.length > 0) {
        const hit = intersects[0].object
        hit.scale.set(1.4, 1.4, 1.4)
        document.body.style.cursor = 'pointer'
      } else {
        allNodes.forEach((node) => node.scale.set(1, 1, 1))
        document.body.style.cursor = 'default'
      }

      renderer.render(scene, camera)
    }
    animate()

    const onResize = () => {
      if (!el) return
      width = el.clientWidth || 800
      height = el.clientHeight || 580
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
      el.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('click', onClick)
      if (renderer.domElement && el.contains(renderer.domElement)) {
        el.removeChild(renderer.domElement)
      }
      grid1.geometry.dispose()
      grid2.geometry.dispose()
      grid3.geometry.dispose()
      lineGeo.dispose()
      lineMat.dispose()
      renderer.dispose()
      document.body.style.cursor = 'default'
    }
  }, [])

  return (
    <div className="flex flex-col gap-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">3D Network Topology</h1>
          <p className="text-tx2">
            Interactive multi-tier mesh inspection with real-time packet routes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="meta">Orbit: Left Click + Drag | Zoom: Mouse Wheel</span>
        </div>
      </div>

      {/* Main 3D Canvas Box */}
      <div className="relative h-[600px] w-full overflow-hidden rounded-2xl border border-line bg-[#090A09] shadow-2xl">
        {/* Overlay Navigation HUD */}
        <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-line/80 bg-bg2/90 px-3 py-1.5 backdrop-blur-md">
            <Layers size={14} className="text-amber2" />
            <span className="text-xs font-medium text-tx">Multi-Tier Mesh</span>
            <span className="rounded bg-[#22231f] px-1.5 py-0.5 text-[10px] text-tx2 font-mono">42 Nodes</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-line/80 bg-bg2/90 px-3 py-1.5 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-ok" />
            <span className="text-xs text-tx2">38 Healthy</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-bad/40 bg-bad/10 px-3 py-1.5 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-bad animate-pulse" />
            <span className="text-xs text-bad font-medium">4 Anomalies</span>
          </div>
        </div>

        {/* Selected Node Details Panel (Right HUD) */}
        {selectedNode && (
          <div className="absolute right-4 top-4 z-10 w-72 rounded-2xl border border-amber/50 bg-[#121312]/95 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="font-mono text-xs font-bold text-amber2">
                {selectedNode.id}
              </span>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-mut hover:text-tx text-xs"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div>
                <span className="text-mut block text-[10px] uppercase">Node Identifier</span>
                <b className="text-sm text-tx">{selectedNode.name}</b>
              </div>
              <div className="flex justify-between border-b border-line/40 pb-1">
                <span className="text-tx2">Network Layer:</span>
                <span className="font-medium text-tx">{selectedNode.tier}</span>
              </div>
              <div className="flex justify-between border-b border-line/40 pb-1">
                <span className="text-tx2">IP Address:</span>
                <span className="font-mono text-tx">{selectedNode.ip}</span>
              </div>
              <div className="flex justify-between border-b border-line/40 pb-1">
                <span className="text-tx2">Ping Latency:</span>
                <span className="font-semibold text-ok">{selectedNode.latency}</span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-tx2">Mesh Status:</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    selectedNode.isAlert
                      ? 'border border-bad/50 bg-bad/20 text-bad'
                      : 'border border-ok/50 bg-ok/20 text-ok'
                  }`}
                >
                  {selectedNode.status}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Three.js DOM Element */}
        <div ref={mountRef} className="h-full w-full" />
      </div>
    </div>
  )
}
