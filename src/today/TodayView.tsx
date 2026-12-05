/* Today: the week card, the workout and water, and the day's meals. */
import { Art, WaterDrop } from './Art'
import { useHold } from './useHold'
import { WeekStrip } from './Week'
import { catOf } from './food'
import { fmtTime, MEAL_COLOR, type MealPlan } from './plan'
import { mondayOf, type MealLog } from './log'
import { dayName, evalDay, evalWeek, fmtShortDate, header, owedWorkout, type Ctx } from './score'

export interface TodayActions {
  mealTap: (id: string) => void
  mealHold: (id: string) => void
  workoutTap: () => void
  workoutHold: () => void
  waterTap: () => void
  waterHold: () => void
  dayTap: (key: string) => void
  exitFill: () => void
  openJourney: () => void
}

/** What he has already done once. Until then, the tiles say how to log. */
export interface Learned { meal: boolean; workout: boolean; water: boolean; hold: boolean }

const LATE_AFTER = 90

export function TodayView({ ctx, viewKey, fill, justLit, learned, act }: {
  ctx: Ctx; viewKey: string; fill: boolean; justLit: Set<string>; learned: Learned; act: TodayActions
}) {
  const e = evalDay(ctx, viewKey)
  const isToday = viewKey === ctx.today
  const week = evalWeek(ctx, mondayOf(ctx.today))
  const h = header(ctx)
  const meals = e.plan.meals
  const log = e.log
  const done = meals.filter(m => log.meals[m.id]?.status === 'done').length
  const firstOpen = isToday && !fill ? meals.find(m => !log.meals[m.id]) : undefined
  const cols = meals.length >= 5 ? 3 : 2
  // First time: point at the meal to tap, until he has logged one
  const teachMeal = !learned.meal && !fill && meals.length > 0
  const teachId = (firstOpen ?? meals.find(m => !log.meals[m.id]) ?? meals[0])?.id
  const teachIndex = Math.max(0, meals.findIndex(m => m.id === teachId))
  const teachLeft = `calc(${((teachIndex % cols) + 0.5) * (100 / cols)}% - 7px)`

  return (
    <div className="today">
      <p className="today__date">{fmtShortDate(ctx.today)}</p>

      {fill ? (
        <section className="fillcard">
          <div>
            <h1 className="fillcard__title">Filling in {dayName(viewKey)}</h1>
            <p className="fillcard__line">Tap what you had. Hold for more.</p>
          </div>
          <button className="fillcard__done" onClick={act.exitFill}>Done</button>
        </section>
      ) : (
        <section className="weekcard" aria-label="This week" onClick={act.openJourney}>
          <div className="weekcard__top">
            <div>
              <h1 className="weekcard__big">{h.big}</h1>
              <p className="weekcard__small">{h.small}</p>
            </div>
            <button className="weekcard__tag" onClick={ev => { ev.stopPropagation(); act.openJourney() }} aria-label={`Week ${Math.max(1, week.index)}. Open Journey`}>
              Week {Math.max(1, week.index)}
              <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden="true"><path d="M1.2 1.2 5.6 6l-4.4 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <WeekStrip days={week.days} today={ctx.today} onDay={act.dayTap} />
        </section>
      )}

      <div className="pair">
        <WorkoutTile ctx={ctx} viewKey={viewKey} lit={justLit.has(`${viewKey}:workout`)} teach={!learned.workout} act={act} />
        <WaterTile ctx={ctx} viewKey={viewKey} lit={justLit.has(`${viewKey}:water`)} teach={!learned.water} act={act} />
      </div>

      <div className="section-head">
        <h2>Meals</h2>
        <span>{done} of {meals.length} on plan</span>
      </div>
      {teachMeal && (
        <p className="teach" role="note">
          Tap a meal once you've eaten it.
          <span className="teach__arrow" style={{ left: teachLeft }} aria-hidden="true" />
        </p>
      )}
      <div className={`meals meals--${cols}`}>
        {meals.map((m, i) => (
          <MealTile
            key={m.id} m={m} l={log.meals[m.id]}
            wide={cols === 2 && meals.length % 2 === 1 && i === meals.length - 1}
            first={firstOpen?.id === m.id}
            teach={teachMeal && teachId === m.id}
            late={isToday && !fill && !log.meals[m.id] && ctx.now > m.time + LATE_AFTER}
            lit={justLit.has(`${viewKey}:${m.id}`)}
            onTap={() => act.mealTap(m.id)} onHold={() => act.mealHold(m.id)}
          />
        ))}
      </div>
      {learned.meal && !learned.hold && <p className="hold-hint">Hold a meal for more options.</p>}
    </div>
  )
}

function MealTile({ m, l, first, late, lit, wide, teach, onTap, onHold }: {
  m: MealPlan; l?: MealLog; first: boolean; late: boolean; lit: boolean; wide: boolean; teach: boolean; onTap: () => void; onHold: () => void
}) {
  const hold = useHold(onTap, onHold)
  const color = MEAL_COLOR[m.icon]
  let icon = <Art name={m.icon} color={color} />
  let sub = <span className="tile__sub">{fmtTime(m.time)}</span>
  let state = ''
  if (l?.status === 'done') {
    state = 'is-on'
    sub = <span className="tile__sub">Eaten at {fmtTime(l.at % 1440)}</span>
  } else if (l?.status === 'swap' && l.cat) {
    const c = catOf(l.cat)
    icon = <Art name={c.icon} color={c.color} />
    sub = <span className="tile__sub tile__sub--warm">Had {c.short} instead</span>
  } else if (l?.status === 'skip') {
    icon = <Art name={m.icon} color={color} muted />
    sub = <span className="tile__sub">Skipped</span>
    state = 'is-muted'
  } else if (late) {
    sub = <span className="tile__sub tile__sub--lav">Was at {fmtTime(m.time)}</span>
  } else if (first) {
    sub = <span className="tile__sub tile__sub--lav">Next · {fmtTime(m.time)}</span>
  }
  const label = `${m.name}, ${l?.status === 'done' ? 'eaten' : l?.status === 'swap' ? 'had something else' : l?.status === 'skip' ? 'skipped' : `at ${fmtTime(m.time)}`}`
  return (
    <button className={`tile hold ${state} ${lit ? 'just-lit' : ''} ${wide ? 'tile--wide' : ''} ${teach ? 'is-teach' : ''}`} style={{ '--c': color } as React.CSSProperties}
      aria-label={label} aria-pressed={l?.status === 'done'} {...hold}>
      <span className="tile__icon">{icon}</span>
      <b className="tile__name">{m.name}</b>
      {first && !l && m.dish && <span className="tile__dish">{m.dish}</span>}
      {sub}
    </button>
  )
}

function WorkoutTile({ ctx, viewKey, lit, teach, act }: { ctx: Ctx; viewKey: string; lit: boolean; teach: boolean; act: TodayActions }) {
  const hold = useHold(act.workoutTap, act.workoutHold)
  const e = evalDay(ctx, viewKey)
  const w = e.log.workout
  const coral = '#F2552C', lav = '#9C88FF'
  let icon = <Art name="barbell" color={coral} />
  let name = e.plan.workout?.name ?? 'Rest day'
  let sub = e.plan.workout ? fmtTime(e.plan.workout.time) : 'No gym today'
  let teaching = false
  let state = ''
  let color = coral
  if (e.plan.workout) {
    if (!w && teach) { sub = 'Tap when you\'re done'; teaching = true }
    if (w?.status === 'done') { state = 'is-on'; sub = w.at ? `Done at ${fmtTime(w.at % 1440)}` : 'Done' }
    else if (w?.status === 'skip') { state = 'is-muted'; sub = 'Skipped'; icon = <Art name="barbell" color={coral} muted /> }
    else if (w?.status === 'excused') { state = 'is-muted'; sub = 'Off · not feeling well'; icon = <Art name="barbell" color={coral} muted /> }
  } else if (w?.makeupFor) {
    const owedName = evalDay(ctx, w.makeupFor).plan.workout?.name ?? 'Workout'
    name = owedName
    sub = w.status === 'done' ? `Made up for ${dayName(w.makeupFor)}` : `Making up for ${dayName(w.makeupFor)}`
    state = w.status === 'done' ? 'is-on' : ''
  } else if (w?.status === 'done') {
    name = 'Extra session'; sub = w.at ? `Done at ${fmtTime(w.at % 1440)}` : 'Done'; state = 'is-on'
  } else {
    icon = <Art name="zzz" color={lav} />
    state = 'is-on is-rest'
    color = lav
    const owed = viewKey === ctx.today ? owedWorkout(ctx) : null
    if (owed) sub = `${owed.name} to make up`
  }
  return (
    <button className={`tile hold ${state} ${lit ? 'just-lit' : ''}`} style={{ '--c': color } as React.CSSProperties}
      aria-label={`${name}, ${sub}`} aria-pressed={w?.status === 'done'} {...hold}>
      <span className="tile__icon">{icon}</span>
      <b className="tile__name">{name}</b>
      <span className={`tile__sub ${teaching ? 'tile__sub--lav' : ''}`}>{sub}</span>
    </button>
  )
}

function WaterTile({ ctx, viewKey, lit, teach, act }: { ctx: Ctx; viewKey: string; lit: boolean; teach: boolean; act: TodayActions }) {
  const hold = useHold(act.waterTap, act.waterHold)
  const n = evalDay(ctx, viewKey).log.water
  const goal = ctx.coach.bottles
  const [one, many] = ctx.coach.bottleWord
  const full = n >= goal
  return (
    <button className={`tile hold ${full ? 'is-on' : ''} ${lit ? 'just-lit' : ''}`} style={{ '--c': '#2297F8' } as React.CSSProperties}
      aria-label={`Water, ${n} of ${goal} ${goal === 1 ? one : many}. Tap to add one.`} {...hold}>
      <span className="tile__icon"><WaterDrop level={n / goal} /></span>
      <b className="tile__name">Water</b>
      <span className={`tile__sub ${teach && n === 0 ? 'tile__sub--lav' : ''}`}>{teach && n === 0 ? `Tap for each ${one}` : `${n} of ${goal} ${goal === 1 ? one : many}`}</span>
    </button>
  )
}

