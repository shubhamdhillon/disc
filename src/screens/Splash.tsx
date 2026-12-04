import { useEffect, useRef, useState } from 'react'
import Wordmark from '../components/Wordmark'

const SEEN_KEY = 'disc.splashSeen'

function hasSeenSplash() {
  try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}

/*
  Splash: the name alone, like the first screen of any app with a mascot.
  The letters come in, his eyes open, he blinks. Then the name itself travels
  up to where it sits on the welcome screen, so the two screens feel like one move.
  Returning visits get a short version.
*/
export default function Splash({ onDone, toWelcome }: { onDone: () => void; toWelcome: () => boolean }) {
  const [short] = useState(hasSeenSplash)
  const [leaving, setLeaving] = useState<'' | 'travel' | 'fade'>('')
  const mark = useRef<HTMLDivElement>(null)
  const landing = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* private mode: play full every time */ }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const total = reduce ? 800 : short ? 700 : 1650
    let done = 0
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
      done = window.setTimeout(onDone, travel ? 540 : 280)
    }, total)
    return () => { clearTimeout(leave); clearTimeout(done) }
  }, [short, onDone, toWelcome])

  return (
    <div className={`splash${short ? ' splash--short' : ''}${leaving ? ` is-leaving is-${leaving}` : ''}`}>
      <div className="splash__landing" ref={landing} />
      <div className="splash__mark" ref={mark}><Wordmark /></div>
    </div>
  )
}
