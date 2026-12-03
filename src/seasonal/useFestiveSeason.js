import { useEffect, useState } from 'react'

/* ============================================
   FESTIVE SEASON
   True from 1 to 31 December (visitor's local time), false otherwise.
   Re-checks hourly so a tab left open over New Year tidies itself away.

   Preview any time of year:  ?snow=on   (or ?snow=off to force it away)
   ============================================ */

const DECEMBER = 11 // JS months are 0-based

export function isFestiveSeason(date = new Date()) {
  try {
    const override = new URLSearchParams(window.location.search).get('snow')
    if (override === 'on') return true
    if (override === 'off') return false
  } catch {
    /* ignore — fall through to the calendar */
  }
  return date.getMonth() === DECEMBER
}

export function useFestiveSeason() {
  const [inSeason, setInSeason] = useState(isFestiveSeason)

  useEffect(() => {
    const id = setInterval(() => setInSeason(isFestiveSeason()), 60 * 60 * 1000)
    return () => clearInterval(id)
  }, [])

  return inSeason
}
