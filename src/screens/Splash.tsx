import { useEffect, useRef, useState } from 'react'
import Wordmark from '../components/Wordmark'

const SEEN_KEY = 'disc.splashSeen'

function hasSeenSplash() {
  try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}

/*
  Splash: the name is there from the first frame with his eyes shut.
  A beat later they snap open and look at you. Then the name travels up to
  where it sits on the welcome screen, where he starts looking around.
  Returning visits get a short version.
*/
export default function Splash({ onDone, toWelcome }: { onDone: () => void; toWelcome: () => boolean }) {
  const [short] = useState(hasSeenSplash)
  const [shut, setShut] = useState(true)
  const [leaving, setLeaving] = useState<'' | 'travel' | 'fade'>('')
  const mark = useRef<HTMLDivElement>(null)
  const landing = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* private mode: play full every time */ }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const open = reduce ? 0 : short ? 180 : 520
    const total = reduce ? 700 : short ? 620 : 1250
    let done = 0
    const eyes = window.setTimeout(() => setShut(false), open)
    const leave = window.setTimeout(() => {
      const from = mark.current, to = landing.current
      const travel = !reduce && toWelcome() && !!from && !!to
      if (travel) {
        // Move and shrink the name onto the spot the welcome screen draws it
        const dx = (to.offsetLeft + to.offsetWidth / 2) - (from.offsetLeft + from.offsetWidth / 2)
        const dy = (to.offsetTop + to.offsetHeight / 2) - (from.offsetTop + from.offsetHeight / 2)
        from.style.transform = `translate(${dx}px, ${dy}px) scale(${to.offsetWidth / from.offsetWidth})`
      }
      setLeaving(travel ? 'travel' : 'fade')
      done = window.setTimeout(onDone, travel ? 520 : 280)
    }, total)
    return () => { clearTimeout(eyes); clearTimeout(leave); clearTimeout(done) }
  }, [short, onDone, toWelcome])

  return (
    <div className={`splash${leaving ? ` is-leaving is-${leaving}` : ''}`}>
      <div className="splash__landing" ref={landing} />
      <div className="splash__mark" ref={mark}><Wordmark shut={shut} idle={false} /></div>
    </div>
  )
}
