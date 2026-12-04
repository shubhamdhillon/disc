import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import Wordmark, { type Look } from '../components/Wordmark'
import bowl from '../assets/welcome/bowl.webp'
import bottle from '../assets/welcome/bottle.webp'
import dumbbell from '../assets/welcome/dumbbell.webp'
import flag from '../assets/welcome/flag.webp'

/* The picture: what the app looks after, gathered in one group.
   Each thing is placed by its centre in a 390 x 320 box, back to front. */
const THINGS = [
  { name: 'flag', src: flag, x: 237.7, y: 77.6, w: 101.2, turn: 4 },
  { name: 'bottle', src: bottle, x: 310.3, y: 156.8, w: 92.4, turn: 6 },
  { name: 'bowl', src: bowl, x: 215.7, y: 203, w: 184.8, turn: 0 },
  { name: 'dumbbell', src: dumbbell, x: 105.7, y: 222.8, w: 165, turn: 6 },
] as const
type Thing = typeof THINGS[number]['name']

/* He looks somewhere, and a moment later that thing appears there.
   Times are ms after the screen opens. */
const SCRIPT: { at: number; look?: Look; show?: Thing | 'words' }[] = [
  { at: 120, look: 'down' }, { at: 300, show: 'bowl' },
  { at: 720, look: 'left' }, { at: 880, show: 'dumbbell' },
  { at: 1260, look: 'right' }, { at: 1420, show: 'bottle' },
  { at: 1820, look: 'up' }, { at: 1980, show: 'flag' },
  { at: 2520, look: 'ahead' }, { at: 2600, show: 'words' },
]
const ALL = new Set<Thing | 'words'>(['bowl', 'dumbbell', 'bottle', 'flag', 'words'])

export default function Welcome({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [look, setLook] = useState<Look>('ahead')
  const [shown, setShown] = useState<Set<Thing | 'words'>>(() => (reduce ? ALL : new Set()))
  const [done, setDone] = useState(reduce)
  const timers = useRef<number[]>([])

  useEffect(() => {
    if (reduce) return
    timers.current = SCRIPT.map(step => window.setTimeout(() => {
      if (step.look) setLook(step.look)
      if (step.show) setShown(prev => new Set(prev).add(step.show!))
      if (step.show === 'words') setDone(true)
    }, step.at))
    return () => timers.current.forEach(clearTimeout)
  }, [reduce])

  // A tap before it has finished skips to the end
  const skip = useCallback(() => {
    if (done) return
    timers.current.forEach(clearTimeout)
    setShown(ALL); setLook('ahead'); setDone(true)
  }, [done])

  // Once everything is out, his eyes follow your finger
  useEffect(() => {
    if (!done || reduce) return
    let back = 0
    const follow = (e: PointerEvent) => {
      const dx = e.clientX - window.innerWidth / 2, dy = e.clientY - 110
      setLook(Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down')
      clearTimeout(back)
      back = window.setTimeout(() => setLook('ahead'), 900)
    }
    window.addEventListener('pointerdown', follow)
    window.addEventListener('pointermove', follow)
    return () => { window.removeEventListener('pointerdown', follow); window.removeEventListener('pointermove', follow); clearTimeout(back) }
  }, [done, reduce])

  return (
    <main className="welcome" onPointerDown={skip}>
      <div className="welcome__mark"><Wordmark look={look} idle={done} /></div>
      <div className="welcome__art" aria-hidden="true">
        {THINGS.map(t => (
          <div
            key={t.name}
            className={`welcome__thing welcome__thing--${t.name}${shown.has(t.name) ? ' is-in' : ''}`}
            style={{ left: `${t.x / 3.9}%`, top: `${t.y / 3.2}%`, width: `${t.w / 3.9}%`, '--turn': `${t.turn}deg` } as CSSProperties}
          >
            <div className="welcome__float"><img src={t.src} alt="" draggable={false} /></div>
          </div>
        ))}
      </div>
      <div className={`welcome__words${shown.has('words') ? ' is-in' : ''}`}>
        <h1 className="welcome__title">Welcome to Dig in</h1>
        <p className="welcome__line">Stay on your plan, one day at a time</p>
      </div>
      <div className={`welcome__footer${shown.has('words') ? ' is-in' : ''}`}>
        <button className="button" onClick={onStart}>Start my journey</button>
        <button className="button button--quiet welcome__second" onClick={onSignIn}>I already have an account</button>
        <p className="welcome__build">Test build {__BUILD__}</p>
      </div>
    </main>
  )
}
