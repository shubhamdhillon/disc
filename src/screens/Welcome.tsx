import type { CSSProperties } from 'react'
import Wordmark from '../components/Wordmark'
import bowl from '../assets/welcome/bowl.webp'
import bottle from '../assets/welcome/bottle.webp'
import dumbbell from '../assets/welcome/dumbbell.webp'
import flag from '../assets/welcome/flag.webp'

const delay = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)

/* The picture: what the app looks after, gathered in one group.
   Each thing is placed by its centre, as a share of the picture's box (390 x 320),
   back to front, and arrives in its own way. */
const THINGS = [
  { name: 'flag', src: flag, x: 237.7, y: 77.6, w: 101.2, turn: 4, at: 900 },
  { name: 'bottle', src: bottle, x: 310.3, y: 156.8, w: 92.4, turn: 6, at: 430 },
  { name: 'bowl', src: bowl, x: 215.7, y: 203, w: 184.8, turn: 0, at: 150 },
  { name: 'dumbbell', src: dumbbell, x: 105.7, y: 222.8, w: 165, turn: 6, at: 600 },
]

export default function Welcome({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  return (
    <main className="welcome">
      <div className="welcome__mark"><Wordmark /></div>
      <div className="welcome__art" aria-hidden="true">
        {THINGS.map(t => (
          <div
            key={t.name}
            className={`welcome__thing welcome__thing--${t.name}`}
            style={{ left: `${t.x / 3.9}%`, top: `${t.y / 3.2}%`, width: `${t.w / 3.9}%`, '--turn': `${t.turn}deg`, '--d': `${t.at}ms` } as CSSProperties}
          >
            <div className="welcome__float"><img src={t.src} alt="" draggable={false} /></div>
          </div>
        ))}
      </div>
      <h1 className="welcome__title welcome__in" style={delay(1150)}>Welcome to Dig in</h1>
      <p className="welcome__line welcome__in" style={delay(1250)}>Stay on your plan, one day at a time</p>
      <div className="welcome__footer welcome__in" style={delay(1350)}>
        <button className="button" onClick={onStart}>Start my journey</button>
        <button className="button button--quiet welcome__second" onClick={onSignIn}>I already have an account</button>
        <p className="welcome__build">Test build {__BUILD__}</p>
      </div>
    </main>
  )
}
