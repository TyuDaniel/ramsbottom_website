import Garland from './Garland.jsx'
import Snowfall from './Snowfall.jsx'

// Everything December adds to the page, bundled as one lazy chunk.
export default function FestiveLayer() {
  return (
    <>
      <Garland />
      <Snowfall />
    </>
  )
}
