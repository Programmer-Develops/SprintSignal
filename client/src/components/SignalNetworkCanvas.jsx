import { useEffect, useRef } from 'react'

/**
 * Interactive Signal Network Canvas
 *
 * Renders a restrained, connected node-and-edge visualization representing
 * sprint task dependencies and risk signals. Reacts smoothly to cursor proximity,
 * pulses select risk nodes in Signal Red (#E53935), adapts density on mobile,
 * and respects prefers-reduced-motion.
 */
export default function SignalNetworkCanvas({ theme = 'light' }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let animId = null
    let width = 0
    let height = 0
    let dpr = 1
    let nodes = []

    const pointer = {
      x: -9999,
      y: -9999,
      smoothX: -9999,
      smoothY: -9999,
      active: false,
    }

    function initNodes(w, h) {
      const isMobile = w < 768
      const cols = isMobile ? 4 : 8
      const rows = isMobile ? 3 : 4
      const created = []

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cellW = w / cols
          const cellH = h / rows
          // Deterministic seeded offsets so layout looks intentional rather than chaotic
          const seed = (r * cols + c + 1) * 1.6180339
          const jitterX = (Math.sin(seed * 4.3) * 0.32) * cellW
          const jitterY = (Math.cos(seed * 3.1) * 0.3) * cellH
          const baseX = cellW * (c + 0.5) + jitterX
          const baseY = cellH * (r + 0.5) + jitterY

          // ~18% of nodes are signal-red risk nodes, placed away from dead center headline
          const idx = r * cols + c
          const isSignal = idx % 6 === 2 || idx % 11 === 4

          created.push({
            baseX,
            baseY,
            x: baseX,
            y: baseY,
            vx: 0,
            vy: 0,
            phase: seed * 2.1,
            speed: 0.22 + (idx % 5) * 0.05,
            radius: isSignal ? 3.2 : 2.1,
            isSignal,
            pulseOffset: (idx * 1.37) % 5,
          })
        }
      }
      return created
    }

    function resize() {
      const rect = canvas.parentElement?.getBoundingClientRect()
      width = Math.max(320, Math.floor(rect?.width || window.innerWidth))
      height = Math.max(400, Math.floor(rect?.height || 620))
      dpr = Math.min(window.devicePixelRatio || 1, 2)

      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      nodes = initNodes(width, height)
      if (reducedMotion) {
        drawFrame(0)
      }
    }

    function onMouseMove(e) {
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
        pointer.x = x
        pointer.y = y
        pointer.active = true
      } else {
        pointer.active = false
      }
    }

    function onMouseLeave() {
      pointer.active = false
    }

    function drawFrame(timeMs) {
      const t = timeMs * 0.001
      ctx.clearRect(0, 0, width, height)

      const isDark = theme === 'dark'
      const baseLineRgb = isDark ? '245, 245, 245' : '23, 23, 23'
      const nodeRgb = isDark ? '212, 212, 216' : '64, 64, 64'
      const signalRgb = '229, 57, 53'

      // Smooth cursor interpolation
      if (pointer.active) {
        if (pointer.smoothX < -500) {
          pointer.smoothX = pointer.x
          pointer.smoothY = pointer.y
        } else {
          pointer.smoothX += (pointer.x - pointer.smoothX) * 0.09
          pointer.smoothY += (pointer.y - pointer.smoothY) * 0.09
        }
      } else {
        pointer.smoothX += (-9999 - pointer.smoothX) * 0.02
      }

      const maxEdgeDist = width < 768 ? 145 : 195
      const cursorRadius = 175

      // Update node positions with restrained drift + subtle cursor interaction
      for (const node of nodes) {
        const driftX = reducedMotion ? 0 : Math.sin(t * node.speed + node.phase) * 7
        const driftY = reducedMotion ? 0 : Math.cos(t * node.speed * 0.85 + node.phase) * 5.5

        let targetX = node.baseX + driftX
        let targetY = node.baseY + driftY

        if (pointer.active && !reducedMotion) {
          const dx = targetX - pointer.smoothX
          const dy = targetY - pointer.smoothY
          const dist = Math.hypot(dx, dy)
          if (dist < cursorRadius && dist > 1) {
            const influence = (1 - dist / cursorRadius) * 14
            targetX += (dx / dist) * influence
            targetY += (dy / dist) * influence
          }
        }

        node.x += (targetX - node.x) * (reducedMotion ? 1 : 0.08)
        node.y += (targetY - node.y) * (reducedMotion ? 1 : 0.08)
      }

      // Draw connecting dependency edges
      ctx.lineWidth = 1
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j]
          const dist = Math.hypot(a.x - b.x, a.y - b.y)
          if (dist > maxEdgeDist) continue

          const proximityAlpha = (1 - dist / maxEdgeDist) * 0.1
          let boost = 0
          if (pointer.active) {
            const midX = (a.x + b.x) * 0.5
            const midY = (a.y + b.y) * 0.5
            const cDist = Math.hypot(midX - pointer.smoothX, midY - pointer.smoothY)
            if (cDist < cursorRadius) {
              boost = (1 - cDist / cursorRadius) * 0.14
            }
          }

          const isSignalEdge = a.isSignal || b.isSignal
          if (isSignalEdge && boost > 0.03) {
            ctx.strokeStyle = `rgba(${signalRgb}, ${Math.min(0.32, proximityAlpha + boost * 1.15)})`
          } else {
            ctx.strokeStyle = `rgba(${baseLineRgb}, ${Math.min(0.24, proximityAlpha + boost)})`
          }

          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      // Draw nodes and restrained Signal Red risk pulses
      for (const node of nodes) {
        let nearCursor = 0
        if (pointer.active) {
          const cDist = Math.hypot(node.x - pointer.smoothX, node.y - pointer.smoothY)
          if (cDist < cursorRadius) {
            nearCursor = 1 - cDist / cursorRadius
          }
        }

        if (node.isSignal) {
          if (!reducedMotion) {
            const cycle = (t * 0.55 + node.pulseOffset) % 3.2
            if (cycle < 1.6) {
              const progress = cycle / 1.6
              const ringRadius = node.radius + progress * 18
              const ringAlpha = (1 - progress) * (0.28 + nearCursor * 0.18)
              ctx.beginPath()
              ctx.arc(node.x, node.y, ringRadius, 0, Math.PI * 2)
              ctx.strokeStyle = `rgba(${signalRgb}, ${ringAlpha})`
              ctx.lineWidth = 1
              ctx.stroke()
            }
          }

          ctx.beginPath()
          ctx.arc(node.x, node.y, node.radius + nearCursor * 1.4, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${signalRgb}, ${0.72 + nearCursor * 0.28})`
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.arc(node.x, node.y, node.radius + nearCursor * 1.2, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${nodeRgb}, ${0.22 + nearCursor * 0.42})`
          ctx.fill()
        }
      }

      if (!reducedMotion) {
        animId = window.requestAnimationFrame(drawFrame)
      }
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('mouseleave', onMouseLeave)

    if (!reducedMotion) {
      animId = window.requestAnimationFrame(drawFrame)
    }

    return () => {
      if (animId) window.cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [theme])

  return <canvas ref={canvasRef} className="signal-canvas" aria-hidden="true" />
}
