import { lazy, Suspense, useEffect, useState } from 'react'

/* ============================================
   FESTIVE SEASON GATE
   Snow shows itself from 1 to 31 December (visitor's local time) and
   removes itself on 1 January. Nothing needs switching on or off by hand.

   The snow code is lazy-loaded, so the other eleven months it is
   never downloaded at all.

   Preview any time of year:  ?snow=on   (or ?snow=off to force it away)
   ============================================ */

const FestiveLayer = lazy(() => import('./FestiveLayer.jsx'))

const DECEMBER = 11 // JS months are 0-based

function isFestiveSeason(date = new Date()) {
  try {
    const override = new URLSearchParams(window.location.search).get('snow')
    if (override === 'on') return true
    if (override === 'off') return false
  } catch {
    /* ignore — fall through to the calendar */
  }
  return date.getMonth() === DECEMBER
}

export default function FestiveSeason() {
  const [inSeason, setInSeason] = useState(isFestiveSeason)

  // Re-check hourly so a tab left open over New Year tidies itself away
  // (and one left open on 30 November starts snowing on the 1st).
  useEffect(() => {
    const id = setInterval(() => setInSeason(isFestiveSeason()), 60 * 60 * 1000)
    return () => clearInterval(id)
  }, [])

  if (!inSeason) return null

  return (
    <Suspense fallback={null}>
      <FestiveLayer />
    </Suspense>
  )
}
