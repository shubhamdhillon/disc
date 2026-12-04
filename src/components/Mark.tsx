import { useEffect, useId, useMemo, useRef } from 'react'

/*
  The Dig In mark: a headband and a pair of eyes. The head is never drawn.
  Everything is sharp-cornered polygons, redrawn each frame:
  - the two tails behind the knot move like cloth (a wave runs root to tip,
    and each fold catches the light as it turns)
  - the eyes change shape with `mood` and blink now and then
  - play="tie" plays the entrance once: eyes shut, the band whips across,
    the tails snap out, the band pulls tight and the eyes open
*/

export type Mood = 'locked' | 'focus' | 'open' | 'happy' | 'heavy' | 'rest' | 'shut'

type Props = {
  mood?: Mood
  /** 'on' = already wearing it. 'tie' = play the entrance once, then carry on as 'on'. */
  play?: 'on' | 'tie'
  /** No movement at all (tiny sizes, icons). */
  still?: boolean
  /** 'logo' shows the whole mark. 'icon' crops in for a square tile; the tails run off the edge. */
  crop?: 'logo' | 'icon'
  className?: string
}

/** When each beat of the entrance lands, in ms from the start. Screens time their own parts to these. */
export const TIE = { band: 300, tails: 430, tight: 760, open: 800, done: 1050 } as const

type RGB = [number, number, number]
const LAV: RGB = [120, 94, 255]
const LAV_M: RGB = [90, 67, 221]
const LAV_D: RGB = [75, 53, 201]
const rgb = (c: RGB) => `rgb(${c[0]} ${c[1]} ${c[2]})`
const mix = (a: RGB, b: RGB, t: number): RGB =>
  [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]

/* Left eye, six points each so any mood can turn into any other:
   top-left, top-middle, top-right, bottom-right, bottom-middle, bottom-left.
   The right eye is the mirror image. */
const EYES: Record<Mood, number[]> = {
  locked: [64, 80, 75, 84.5, 86, 89, 86, 110, 75, 110, 64, 110],
  focus: [64, 90, 75, 92.7, 86, 95.4, 86, 103, 75, 103, 64, 103],
  open: [64, 74, 75, 74, 86, 74, 86, 110, 75, 110, 64, 110],
  heavy: [64, 96, 75, 96, 86, 96, 86, 110, 75, 110, 64, 110],
  happy: [61, 106, 75, 85, 89, 106, 82, 106, 75, 95, 68, 106],
  rest: [62, 97, 75, 97, 88, 97, 88, 102, 75, 102, 62, 102],
  shut: [63, 96, 75, 98, 87, 100, 87, 103.5, 75, 101.5, 63, 99.5],
}
/* One beat past "locked": the lids fly a little too far before they settle */
const OVER = [64, 74, 75, 79.5, 86, 85, 86, 111, 75, 111, 64, 111]

type TailDef = {
  x: number; y: number; angle: number; length: number
  w0: number; w1: number; notch: number
  amp: number; speed: number; waves: number; phase: number
  lo: RGB; hi: RGB
}
const FOLDS = 3
const TAIL_A: TailDef = { x: 161, y: 62, angle: -0.656, length: 45, w0: 10.5, w1: 12.5, notch: 5.5,
  amp: 3.4, speed: 5.4, waves: 4.2, phase: 0, lo: LAV_M, hi: [150, 130, 255] }
const TAIL_B: TailDef = { x: 161, y: 67.5, angle: -0.02, length: 38, w0: 8.5, w1: 11, notch: 6,
  amp: 2.9, speed: 4.3, waves: 3.6, phase: 1.9, lo: [56, 38, 164], hi: LAV_M }

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const out3 = (x: number) => 1 - (1 - x) ** 3
const inOut = (x: number) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const lerpAll = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const pts = (p: number[]) => p.map(v => Math.round(v * 100) / 100).join(' ')
const mirror = (p: number[]) => p.map((v, i) => (i % 2 ? v : 200 - v))

/** One cloth tail at time `sec`. `grow` 0..1(+overshoot) is how far it has snapped out; `gust` adds wave height. */
function tail(d: TailDef, sec: number, grow: number, gust: number) {
  const g = Math.max(grow, 0)
  const angle = d.angle + .035 * Math.sin(sec * .9 + d.phase) + (1 - Math.min(g, 1)) * .55
  const dx = Math.cos(angle), dy = Math.sin(angle)
  const height = d.amp * (.8 + .2 * Math.sin(sec * .7 + d.phase * 2)) + gust
  const spine: [number, number][] = []
  for (let i = 0; i <= FOLDS; i++) {
    const s = i / FOLDS
    const off = height * s ** 1.25 * Math.sin(d.phase + d.waves * s - d.speed * sec)
    spine.push([d.x + dx * d.length * g * s - dy * off, d.y + dy * d.length * g * s + dx * off])
  }
  const top: [number, number][] = [], bot: [number, number][] = [], dirs: [number, number][] = []
  for (let i = 0; i <= FOLDS; i++) {
    const a = spine[Math.max(i - 1, 0)], b = spine[Math.min(i + 1, FOLDS)]
    let tx = b[0] - a[0], ty = b[1] - a[1]
    const len = Math.hypot(tx, ty) || 1
    tx /= len; ty /= len
    if (i === 0) { tx = dx; ty = dy }   // the root stays square to the knot
    dirs.push([tx, ty])
    const h = (d.w0 + (d.w1 - d.w0) * (i / FOLDS)) / 2 * Math.min(g, 1)
    top.push([spine[i][0] + ty * h, spine[i][1] - tx * h])
    bot.push([spine[i][0] - ty * h, spine[i][1] + tx * h])
  }
  const tip = spine[FOLDS], tipDir = dirs[FOLDS]
  const notch: [number, number] = [tip[0] - tipDir[0] * d.notch * Math.min(g, 1), tip[1] - tipDir[1] * d.notch * Math.min(g, 1)]
  const folds: { points: string; fill: string }[] = []
  for (let i = 0; i < FOLDS; i++) {
    const turn = Math.atan2(spine[i + 1][1] - spine[i][1], spine[i + 1][0] - spine[i][0]) - angle
    const light = clamp(.5 - turn * 1.7)   // a fold that turns upward catches the light
    const shape = i === FOLDS - 1
      ? [...top[i], ...top[i + 1], ...notch, ...bot[i + 1], ...bot[i]]
      : [...top[i], ...top[i + 1], ...bot[i + 1], ...bot[i]]
    folds.push({ points: pts(shape), fill: rgb(mix(d.lo, d.hi, light)) })
  }
  const outline = pts([...top.flat(), ...notch, ...bot.slice().reverse().flat()])
  return { folds, outline, base: rgb(mix(d.lo, d.hi, .5)) }
}

type Pose = {
  wear: string; shift: string; clip: string
  a: ReturnType<typeof tail>; b: ReturnType<typeof tail>
  eyeL: string; eyeR: string; eyeOpacity: number
}

/** Long after the entrance: everything has settled. */
const SETTLED = 1e6

/** The whole mark at one moment. `t` is ms into the entrance (SETTLED = it is over). */
function pose(t: number, sec: number, eye: number[], blink: number): Pose {
  // the band whips across behind a slanted leading edge
  const across = seg(t, TIE.band, TIE.band + 200)
  const edge = 14 + 216 * out3(across)
  // ...and carries a little too far before it sits
  const slide = t < TIE.band ? 0 : -14 * (1 - out3(across)) + 5 * Math.sin(Math.PI * seg(t, TIE.band + 140, TIE.band + 380))
  const clip = pts([10, 0, edge + 13, 0, edge - 13, 140, 10, 140])

  // tails: snap out past full length and settle; the snap and the tug each throw a bigger wave
  const since = t - TIE.tails
  const grow = since < 0 ? 0 : 1 - Math.exp(-since / 85) * Math.cos(since / 62)
  const tug = t - TIE.tight
  const gust = (since < 0 ? 0 : 8 * Math.exp(-since / 260)) + (tug < 0 ? 0 : 5 * Math.exp(-tug / 220))

  // pulling tight: the band thins and stretches, the whole face drops a touch, then springs back
  const squeeze = tug < 0 ? 0 : Math.exp(-tug / 130) * Math.sin(tug / 50)
  const wear = `rotate(-3 100 60) translate(${(100 + slide).toFixed(2)} 60) scale(${(1 + .07 * squeeze).toFixed(4)} ${(1 - .34 * squeeze).toFixed(4)}) translate(-100 -60)`
  const shift = `translate(0 ${(3.2 * squeeze).toFixed(2)})`

  // eyes: thin shut lines grow in, snap open a little too wide on the tug, settle, then follow the mood
  let shape = eye
  let eyeOpacity = 1
  if (t < TIE.open) {
    const w = out3(seg(t, 0, 220))
    eyeOpacity = w
    shape = EYES.shut.map((v, i) => (i % 2 ? v : 75 + (v - 75) * w))
  } else if (t < TIE.open + 90) {
    shape = lerpAll(EYES.shut, OVER, out3(seg(t, TIE.open, TIE.open + 90)))
  } else if (t < TIE.done) {
    shape = lerpAll(OVER, eye, inOut(seg(t, TIE.open + 90, TIE.done)))
  }
  if (blink > 0) shape = lerpAll(shape, EYES.shut, blink)

  return {
    wear, shift, clip,
    a: tail(TAIL_A, sec, grow, gust), b: tail(TAIL_B, sec, grow, gust * .8),
    eyeL: pts(shape), eyeR: pts(mirror(shape)), eyeOpacity,
  }
}

export default function Mark({ mood = 'locked', play = 'on', still = false, crop = 'logo', className }: Props) {
  const root = useRef<SVGSVGElement>(null)
  const clipId = `mark-clip-${useId().replace(/:/g, '')}`
  // what the eyes are changing from and to, and when the change began
  const eyes = useRef({ from: EYES[mood], to: EYES[mood], at: -1e9 })
  const current = useRef(EYES[mood])

  // First paint, before any frame runs. Kept identical across re-renders so React leaves the live shapes alone.
  const first = useMemo(() => pose(play === 'tie' ? 0 : SETTLED, 0, EYES[mood], 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play])

  useEffect(() => {
    if (eyes.current.to === EYES[mood]) return
    eyes.current = { from: current.current, to: EYES[mood], at: performance.now() }
  }, [mood])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const one = <T extends Element>(name: string) => el.querySelector<T>(`[data-part="${name}"]`)!
    const all = (name: string) => Array.from(el.querySelectorAll(`[data-part="${name}"]`))
    const shift = one('shift'), wear = one('wear'), clip = one('clip')
    const eyeL = one('eye-l'), eyeR = one('eye-r'), eyeWrap = one('eyes')
    const tails = [
      { base: one('a-base'), folds: all('a-fold'), key: 'a' as const },
      { base: one('b-base'), folds: all('b-fold'), key: 'b' as const },
    ]

    const draw = (t: number, now: number, blink: number) => {
      const e = eyes.current
      const shape = lerpAll(e.from, e.to, out3(seg(now, e.at, e.at + 180)))
      current.current = shape
      const p = pose(t, now / 1000, shape, blink)
      shift.setAttribute('transform', p.shift)
      wear.setAttribute('transform', p.wear)
      clip.setAttribute('points', p.clip)
      eyeL.setAttribute('points', p.eyeL)
      eyeR.setAttribute('points', p.eyeR)
      eyeWrap.setAttribute('opacity', String(p.eyeOpacity))
      for (const tl of tails) {
        const data = p[tl.key]
        tl.base.setAttribute('points', data.outline)
        tl.folds.forEach((f, i) => {
          f.setAttribute('points', data.folds[i].points)
          f.setAttribute('fill', data.folds[i].fill)
        })
      }
    }

    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(SETTLED, 0, 0)
      return
    }

    const started = performance.now()
    const tie = play === 'tie'
    let nextBlink = started + (tie ? TIE.done + 600 : 350)
    let raf = 0
    const frame = (now: number) => {
      let blink = 0
      const since = now - nextBlink
      if (since >= 0) {
        blink = since < 70 ? out3(since / 70) : 1 - out3(seg(since, 70, 190))
        if (since >= 190) { blink = 0; nextBlink = now + 3200 + Math.random() * 2800 }
      }
      draw(tie ? now - started : SETTLED, now, blink)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [play, still])

  const tailShapes = (k: 'a' | 'b', data: Pose['a']) => (
    <>
      <polygon data-part={`${k}-base`} points={data.outline} fill={data.base} />
      {data.folds.map((f, i) => <polygon key={i} data-part={`${k}-fold`} points={f.points} fill={f.fill} />)}
    </>
  )

  return (
    <svg
      ref={root}
      className={`mark${className ? ` ${className}` : ''}`}
      viewBox={crop === 'icon' ? '44 22 124 124' : '30 20 172 108'}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}><polygon data-part="clip" points={first.clip} /></clipPath>
      </defs>
      <g data-part="shift" transform={first.shift}>
        <g data-part="wear" transform={first.wear}>
          {tailShapes('b', first.b)}
          {tailShapes('a', first.a)}
          <g clipPath={`url(#${clipId})`}>
            <polygon points="40,61 62,51 62,68.5 43,74.5" fill={rgb(LAV_D)} />
            <polygon points="62,51 100,47 100,66 62,68.5" fill={rgb(LAV_M)} />
            <polygon points="100,47 138,50 138,68 100,66" fill={rgb(LAV)} />
            <polygon points="138,50 157,56 157,72 138,68" fill={rgb(LAV_M)} />
            <polygon points="152,53 164,57 165,71 153,75" fill={rgb(LAV_D)} />
          </g>
        </g>
        <g data-part="eyes" className="mark__eyes" opacity={first.eyeOpacity}>
          <polygon data-part="eye-l" points={first.eyeL} />
          <polygon data-part="eye-r" points={first.eyeR} />
        </g>
      </g>
    </svg>
  )
}
