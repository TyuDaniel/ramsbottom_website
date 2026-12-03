import { useEffect, useRef, useState } from 'react'
import './Snowfall.css'

/* ============================================
   SNOWFALL
   One fixed <canvas> behind the navbar, drawn with pre-rendered sprites.
   - Three depths of flake: tiny and distant, mid, and soft near flakes
   - A few flakes catch the light and glint brass-gold, like the bar fixtures
   - Scrolling pushes the flakes with parallax, so the layer feels deep
   - Flake count scales with screen size; pauses with the tab
   - Off by default for prefers-reduced-motion; a toggle lets anyone switch
   ============================================ */

const STORAGE_KEY = `ramsbottom-snow-${new Date().getFullYear()}`
const FADE_MS = 700

const SNOW_RGB = '255, 248, 236'   // warm white, sits with the cream text
const GLINT_RGB = '243, 200, 106'  // brass, a touch lighter than --gold

function readPreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'on') return true
    if (saved === 'off') return false
  } catch {
    /* storage blocked — fall back to the motion preference */
  }
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function savePreference(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    /* fine — the choice just won't be remembered */
  }
}

/* ── Sprites (drawn once, stamped many times) ── */

function makeFlakeSprite() {
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  grad.addColorStop(0, `rgba(${SNOW_RGB}, 1)`)
  grad.addColorStop(0.35, `rgba(${SNOW_RGB}, 0.85)`)
  grad.addColorStop(1, `rgba(${SNOW_RGB}, 0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

function makeGlintSprite() {
  const size = 96
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const r = size / 2

  // soft halo
  const halo = g.createRadialGradient(r, r, 0, r, r, r * 0.5)
  halo.addColorStop(0, `rgba(${GLINT_RGB}, 0.9)`)
  halo.addColorStop(1, `rgba(${GLINT_RGB}, 0)`)
  g.fillStyle = halo
  g.fillRect(0, 0, size, size)

  // four-point star: two tapered rays
  g.globalCompositeOperation = 'lighter'
  const ray = (horizontal) => {
    const lin = horizontal
      ? g.createLinearGradient(0, r, size, r)
      : g.createLinearGradient(r, 0, r, size)
    lin.addColorStop(0, `rgba(${GLINT_RGB}, 0)`)
    lin.addColorStop(0.5, `rgba(255, 244, 214, 1)`)
    lin.addColorStop(1, `rgba(${GLINT_RGB}, 0)`)
    g.fillStyle = lin
    g.beginPath()
    if (horizontal) {
      g.moveTo(0, r); g.lineTo(r, r - 1.6); g.lineTo(size, r); g.lineTo(r, r + 1.6)
    } else {
      g.moveTo(r, 0); g.lineTo(r + 1.6, r); g.lineTo(r, size); g.lineTo(r - 1.6, r)
    }
    g.closePath()
    g.fill()
  }
  ray(true)
  ray(false)
  return c
}

function makeCrystalSprite() {
  // A six-armed snow crystal with little side branches.
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const r = size / 2
  const arm = r * 0.82

  const glow = g.createRadialGradient(r, r, 0, r, r, r)
  glow.addColorStop(0, `rgba(${SNOW_RGB}, 0.35)`)
  glow.addColorStop(1, `rgba(${SNOW_RGB}, 0)`)
  g.fillStyle = glow
  g.fillRect(0, 0, size, size)

  g.translate(r, r)
  g.strokeStyle = `rgba(${SNOW_RGB}, 1)`
  g.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    g.lineWidth = 3.2
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, -arm)
    g.stroke()
    g.lineWidth = 2.4
    for (const [at, len] of [[0.42, 0.3], [0.68, 0.22]]) {
      g.beginPath()
      g.moveTo(-arm * len, -arm * (at + len * 0.8))
      g.lineTo(0, -arm * at)
      g.lineTo(arm * len, -arm * (at + len * 0.8))
      g.stroke()
    }
    g.rotate(Math.PI / 3)
  }
  return c
}

/* ── Flakes ── */

function makeFlake(w, h, spawnAbove) {
  // Bias towards distant flakes: most of the field is fine snow,
  // a handful of large soft ones sell the depth.
  const z = Math.pow(Math.random(), 1.3)
  // Some of the nearer flakes are proper crystals, slowly turning.
  const crystal = z > 0.5 && Math.random() < 0.45
  return {
    x: Math.random() * w,
    y: spawnAbove ? -10 - Math.random() * 40 : Math.random() * h,
    z,
    r: 0.9 + z * 3.4,
    vy: 14 + z * 46 + Math.random() * 8,
    alpha: 0.35 + z * 0.55,
    swayAmp: 6 + z * 18,
    swayFreq: 0.3 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
    crystal,
    size: 7 + z * 11,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.9,
    glints: Math.random() < 0.22,
    glintSpeed: 0.5 + Math.random() * 0.9,
    glintPhase: Math.random() * Math.PI * 2,
  }
}

function flakeCountFor(w, h) {
  return Math.round(Math.min(170, Math.max(46, (w * h) / 10500)))
}

/* ── Component ── */

export default function Snowfall() {
  const [enabled, setEnabled] = useState(readPreference)
  const [mounted, setMounted] = useState(enabled) // canvas outlives `enabled` for the fade-out
  const canvasRef = useRef(null)

  // After switching off, let the fade finish before tearing the canvas down.
  useEffect(() => {
    if (enabled || !mounted) return
    const t = setTimeout(() => setMounted(false), FADE_MS)
    return () => clearTimeout(t)
  }, [enabled, mounted])

  // The render loop.
  useEffect(() => {
    if (!mounted) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return

    const flakeSprite = makeFlakeSprite()
    const glintSprite = makeGlintSprite()
    const crystalSprite = makeCrystalSprite()

    let w = 0, h = 0, dpr = 1
    let flakes = []
    let raf = 0
    let last = performance.now()
    let time = 0
    let lastScrollY = window.scrollY
    let scrollKick = 0

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const target = flakeCountFor(w, h)
      if (flakes.length < target) {
        while (flakes.length < target) flakes.push(makeFlake(w, h, false))
      } else {
        flakes.length = target
      }
    }

    let resizeTimer = 0
    const onResize = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(resize, 120)
    }

    const onScroll = () => {
      const y = window.scrollY
      scrollKick += y - lastScrollY
      lastScrollY = y
    }

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05) // clamp after tab switches
      last = now
      time += dt

      // A slow breeze that wanders left and right.
      const wind = Math.sin(time * 0.13) * 9 + Math.sin(time * 0.041 + 1.3) * 14

      // Scroll parallax, eased out so a flick feels like a gust.
      const kick = scrollKick
      scrollKick = 0

      ctx.clearRect(0, 0, w, h)

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.y += f.vy * dt - kick * (0.12 + f.z * 0.5)
        f.x += wind * (0.4 + f.z) * dt

        const sway = Math.sin(time * f.swayFreq + f.phase) * f.swayAmp
        const px = f.x + sway

        // Wrap around the edges.
        if (f.y > h + 12) Object.assign(f, makeFlake(w, h, true))
        else if (f.y < -60) { f.y += h + 70; f.x = Math.random() * w } // scrolled up past the top: re-enter from below
        if (px < -20) f.x += w + 40
        else if (px > w + 20) f.x -= w + 40

        ctx.globalAlpha = f.alpha
        if (f.crystal) {
          f.angle += f.spin * dt
          const cos = Math.cos(f.angle) * dpr
          const sin = Math.sin(f.angle) * dpr
          ctx.setTransform(cos, sin, -sin, cos, px * dpr, f.y * dpr)
          ctx.drawImage(crystalSprite, -f.size / 2, -f.size / 2, f.size, f.size)
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        } else {
          const d = f.r * 2
          ctx.drawImage(flakeSprite, px - f.r, f.y - f.r, d, d)
        }

        if (f.glints) {
          // Long rest, brief flash — light catching a flake as it turns.
          const s = Math.sin(time * f.glintSpeed + f.glintPhase)
          const flash = s > 0 ? Math.pow(s, 14) : 0
          if (flash > 0.02) {
            const gs = (10 + f.z * 18) * (0.55 + flash * 0.45)
            ctx.globalAlpha = flash * 0.95
            ctx.drawImage(glintSprite, px - gs / 2, f.y - gs / 2, gs, gs)
          }
        }
      }

      ctx.globalAlpha = 1
      raf = requestAnimationFrame(frame)
    }

    // Stop drawing entirely while the tab is hidden.
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf)
      } else {
        last = performance.now()
        lastScrollY = window.scrollY
        raf = requestAnimationFrame(frame)
      }
    }

    resize()
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [mounted])

  const toggle = () => {
    const next = !enabled
    savePreference(next)
    if (next) setMounted(true)
    setEnabled(next)
  }

  return (
    <>
      {mounted && (
        <canvas
          ref={canvasRef}
          className={`snowfall${enabled ? '' : ' is-leaving'}`}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        className={`snow-toggle${enabled ? ' is-on' : ''}`}
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={enabled ? 'Turn the snow off' : 'Let it snow'}
        title={enabled ? 'Turn the snow off' : 'Let it snow'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <g className="snow-toggle-flake">
            <path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10" />
            <path d="M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" />
            <path d="M3.6 10.2 6.8 9.3l-.9-3.4M20.4 13.8l-3.2.9.9 3.4" />
            <path d="M5.9 18.1l.9-3.4-3.2-.9M18.1 5.9l-.9 3.4 3.2.9" />
          </g>
          <path className="snow-toggle-slash" d="M4 4l16 16" />
        </svg>
      </button>
    </>
  )
}
