import { useRef, useState } from 'react'
import { OptionRows } from './inputs/Options'
import { readPlan, ReadPlanError, MAX_PLAN_FILES } from '../lib/readPlan'
import type { Answers } from '../onboarding/answers'
import type { PlanDetail, Range } from '../lib/readPlan'

const DAY = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }
const span = (r: Range | undefined, unit: string) => (!r || r[1] === 0 ? '' : r[0] === r[1] ? `${r[0]} ${unit}` : `${r[0]} to ${r[1]} ${unit}`)

/* The plan shown back as we read it, so a wrong read is caught before the journey starts. */
function PlanBack({ plan }: { plan?: PlanDetail }) {
  if (!plan) return null
  const gym = plan.workout.filter(d => !d.rest)
  const head = { marginTop: 16 }
  return (
    <>
      {plan.meals.length > 0 && (
        <>
          <p className="upload-found__title" style={head}>Your meals</p>
          <ul>
            {plan.meals.map((m, i) => {
              const numbers = [span(m.calories, 'cal'), span(m.protein, 'g protein')].filter(Boolean).join(', ')
              return <li key={i}>{m.name}{numbers ? `. ${numbers}` : ''}{m.soft || m.estimated ? ' (rough)' : ''}</li>
            })}
          </ul>
        </>
      )}
      {gym.length > 0 && (
        <>
          <p className="upload-found__title" style={head}>Your gym days</p>
          <ul>{gym.map(d => <li key={d.day}>{DAY[d.day]}{d.focus ? `. ${d.focus}` : ''}</li>)}</ul>
        </>
      )}
      {plan.rules.length > 0 && (
        <>
          <p className="upload-found__title" style={head}>Rules on your plan</p>
          <ul>{plan.rules.map(r => <li key={r}>{r}</li>)}</ul>
        </>
      )}
    </>
  )
}

/* "Yes, I'll add mine": upload a photo or PDF of the plan, or type the numbers. */
export default function PlanUpload({ a, set }: { a: Answers; set: (p: Partial<Answers>) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'idle' | 'reading' | 'error'>('idle')
  const [error, setError] = useState('')

  async function onFiles(list: FileList | null) {
    const files = Array.from(list ?? [])
    if (!files.length) return
    setState('reading')
    try {
      const r = await readPlan(files)
      if (r.notAPlan || (!r.calories && !r.protein && r.workoutDays === undefined && !r.meals.length)) {
        setState('error')
        setError("We couldn't find any plan numbers in that. Try another page, or type them in.")
        return
      }
      const found: string[] = []
      if (r.calories) found.push(`${r.calories.toLocaleString('en-IN')} calories a day`)
      if (r.protein) found.push(`${r.protein} g protein a day`)
      if (r.workoutDays !== undefined) found.push(`${r.workoutDays} workout days a week`)
      if (r.waterMl) found.push(`${(r.waterMl / 1000).toFixed(1).replace('.0', '')} L water a day`)
      set({
        planSource: 'upload',
        planFound: { summary: r.summary, estimated: r.estimated, found },
        planDetail: { caloriesRange: r.caloriesRange, proteinRange: r.proteinRange, meals: r.meals, rules: r.rules, workout: r.workout },
        ...(r.calories ? { myCalories: r.calories } : {}),
        ...(r.protein ? { myProtein: r.protein } : {}),
        ...(r.workoutDays !== undefined ? { myWorkoutDays: r.workoutDays } : {}),
        ...(r.waterMl ? { myWaterMl: r.waterMl } : {}),
      })
      setState('idle')
    } catch (e) {
      setState('error')
      setError(e instanceof ReadPlanError ? e.message : "We couldn't read that one. Try again, or type the numbers in.")
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  return (
    <>
      <OptionRows<'upload' | 'type'>
        options={[
          { value: 'upload', label: 'Upload photos or a PDF', hint: `Meals and workouts, up to ${MAX_PLAN_FILES} pages` },
          { value: 'type', label: "I'll type the numbers" },
        ]}
        selected={a.planSource ? [a.planSource] : []}
        onPick={v => {
          if (v === 'type') { set({ planSource: 'type', planFound: undefined, planDetail: undefined }); setState('idle'); return }
          input.current?.click()
        }}
      />
      <input ref={input} type="file" accept="image/*,application/pdf" multiple hidden onChange={e => onFiles(e.target.files)} />

      {state === 'reading' && <p className="upload-reading"><i aria-hidden="true" />Reading your plan…</p>}
      {state === 'error' && <p className="answer-note answer-note--warn" role="alert">{error}</p>}
      {state === 'idle' && a.planSource === 'upload' && a.planFound && (
        <div className="upload-found">
          <p className="upload-found__title">Found in your plan</p>
          {a.planFound.summary && <p className="field-note" style={{ paddingLeft: 0 }}>{a.planFound.summary}</p>}
          <ul>{a.planFound.found.map(f => <li key={f}>{f}</li>)}</ul>
          <PlanBack plan={a.planDetail} />
          <p className="field-note" style={{ paddingLeft: 0, marginTop: 10 }}>
            {a.planFound.estimated ? 'Your plan lists meals, not totals, so these are our estimate. ' : ''}
            You can check and change everything next.
          </p>
        </div>
      )}
      {a.planSource !== 'type' && state !== 'reading' && (
        <p className="field-note" style={{ marginTop: 14 }}>Google's Gemini AI reads the file. Disc checks the numbers itself and doesn't keep the file.</p>
      )}
    </>
  )
}
