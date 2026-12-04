/*
  The Dig In name: square letters drawn by hand (no font), leaning forward.
  The two dots of the i's are his eyes, so they are separate shapes that can blink.
  Sized by the width of whatever holds it.
  look: where his eyes point. shut: eyes closed to thin lines. idle: blinks now and then.
*/
export type Look = 'ahead' | 'down' | 'left' | 'right' | 'up'
const VIEW = '-46 44.00 398.00 210.00'
const LETTERS = 'M0.00,100.00 L45.00,100.00 L45.00,50.00 L68.00,50.00 L68.00,200.00 L0.00,200.00 ZM23.00,123.00 L45.00,123.00 L45.00,177.00 L23.00,177.00 Z M82.00,100.00 L105.00,100.00 L105.00,200.00 L82.00,200.00 Z M119.00,100.00 L187.00,100.00 L187.00,248.00 L119.00,248.00 L119.00,225.00 L164.00,225.00 L164.00,200.00 L119.00,200.00 ZM142.00,123.00 L164.00,123.00 L164.00,177.00 L142.00,177.00 Z M201.00,100.00 L224.00,100.00 L224.00,200.00 L201.00,200.00 Z M238.00,200.00 L238.00,100.00 L306.00,100.00 L306.00,200.00 L283.00,200.00 L283.00,123.00 L261.00,123.00 L261.00,200.00 Z'
const EYES = ['M77.00,50.00 L118.80,62.60 L118.80,80.00 L77.00,80.00 Z', 'M187.20,62.60 L229.00,50.00 L229.00,80.00 L187.20,80.00 Z']
const LEAN = 'translate(0 200) skewX(-12) translate(0 -200)'

export default function Wordmark({ className, look = 'ahead', shut = false, idle = true }:
  { className?: string; look?: Look; shut?: boolean; idle?: boolean }) {
  return (
    <svg
      className={`wordmark${className ? ` ${className}` : ''}`}
      viewBox={VIEW}
      role="img"
      aria-label="Dig In"
      data-look={look}
      data-shut={shut || undefined}
      data-idle={idle || undefined}
    >
      <g transform={LEAN}>
        <path className="wordmark__letters" d={LETTERS} fillRule="evenodd" />
        {EYES.map((d, i) => <path key={i} className="wordmark__eye" d={d} />)}
      </g>
    </svg>
  )
}
