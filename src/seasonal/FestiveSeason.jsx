import { lazy, Suspense } from 'react'

/* ============================================
   FESTIVE SEASON GATE
   Snow and fairy lights show themselves in December and remove
   themselves on 1 January (see useFestiveSeason). The code is
   lazy-loaded, so the other eleven months it is never downloaded.
   ============================================ */

const FestiveLayer = lazy(() => import('./FestiveLayer.jsx'))

export default function FestiveSeason({ active }) {
  if (!active) return null

  return (
    <Suspense fallback={null}>
      <FestiveLayer />
    </Suspense>
  )
}
