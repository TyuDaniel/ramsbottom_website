import { useEffect, useState } from 'react'
import './Garland.css'

/* ============================================
   GARLAND
   A string of fairy lights hung along the bottom edge of the navbar.
   Pure SVG + CSS: the bulbs twinkle with staggered opacity animations,
   so there's no per-frame JavaScript at all.
   ============================================ */

const SPAN = 170          // target distance between hooks (px)
const SAG = 17            // how far the wire droops between hooks
const BULBS_PER_SPAN = 3
const HEIGHT = 42

// Warm white, brass, berry red — cycles along the string.
const COLOURS = ['warm', 'brass', 'berry', 'brass', 'warm', 'berry']

function pointOnSpan(x0, x1, t) {
  // Quadratic curve from (x0,2) to (x1,2) with control point pulled down
  // so the midpoint sits SAG px lower.
  const cx = (x0 + x1) / 2
  const cy = 2 + SAG * 2
  const mt = 1 - t
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * 2 + 2 * mt * t * cy + t * t * 2,
  }
}

function useViewportWidth() {
  const [width, setWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    let t = 0
    const onResize = () => {
      clearTimeout(t)
      t = setTimeout(() => setWidth(window.innerWidth), 120)
    }
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', onResize)
    }
  }, [])
  return width
}

export default function Garland() {
  const width = useViewportWidth()
  const spans = Math.max(2, Math.round(width / SPAN))
  const step = width / spans

  let wire = 'M0 2'
  const bulbs = []
  for (let s = 0; s < spans; s++) {
    const x0 = s * step
    const x1 = x0 + step
    wire += ` Q${(x0 + x1) / 2} ${2 + SAG * 2} ${x1} 2`
    for (let b = 1; b <= BULBS_PER_SPAN; b++) {
      const t = b / (BULBS_PER_SPAN + 1)
      const p = pointOnSpan(x0, x1, t)
      const i = bulbs.length
      bulbs.push({
        ...p,
        colour: COLOURS[i % COLOURS.length],
        // Deterministic but uneven rhythm so neighbours never pulse together.
        delay: ((i * 7) % 11) * -0.37,
        duration: 2.2 + ((i * 5) % 7) * 0.35,
      })
    }
  }

  return (
    <svg
      className="garland"
      width={width}
      height={HEIGHT}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {['warm', 'brass', 'berry'].map((c) => (
          <radialGradient key={c} id={`garland-glow-${c}`}>
            <stop offset="0" className={`garland-stop-${c}`} stopOpacity="0.85" />
            <stop offset="1" className={`garland-stop-${c}`} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>

      <path className="garland-wire" d={wire} />

      {bulbs.map((b, i) => (
        <g
          key={i}
          className={`garland-bulb garland-bulb--${b.colour}`}
          transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}
          style={{ '--delay': `${b.delay.toFixed(2)}s`, '--dur': `${b.duration.toFixed(2)}s` }}
        >
          <circle className="garland-glow" cx="0" cy="9" r="13" fill={`url(#garland-glow-${b.colour})`} />
          <rect className="garland-cap" x="-1.9" y="0" width="3.8" height="3.4" rx="0.7" />
          <ellipse className="garland-body" cx="0" cy="8.6" rx="3.1" ry="5.3" />
          <ellipse className="garland-shine" cx="-1" cy="7" rx="0.8" ry="1.7" />
        </g>
      ))}
    </svg>
  )
}
