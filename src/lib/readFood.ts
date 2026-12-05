/* Sends what he ate, typed or spoken, to /api/read-food and returns the estimate. */
import type { FoodCat } from '../today/log'

export interface FoodItem { name: string; kcal: number; protein: number }
export interface FoodRead {
  notFood: boolean
  heard?: string
  name?: string
  cat: FoodCat
  items: FoodItem[]
  kcal: number
  protein: number
  lighter?: string
}

export class ReadFoodError extends Error {
  /** true when it's worth offering the quick picks instead (no signal, reader down) */
  fallback: boolean
  constructor(message: string, fallback = true) { super(message); this.fallback = fallback }
}

export async function readFood(input: { text: string } | { audio: { data: string; mimeType: string } }): Promise<FoodRead> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ReadFoodError("You're offline. Pick the closest one for now.")
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 25000)
  let res: Response
  try {
    res = await fetch('/api/read-food', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal: ctrl.signal })
  } catch {
    throw new ReadFoodError("Couldn't reach us. Pick the closest one for now.")
  } finally {
    window.clearTimeout(timer)
  }
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: '' }))
    throw new ReadFoodError(
      error === 'busy' ? 'Too many checks right now. Pick the closest one for now.'
      : error === 'too-long' ? 'That was a long one. Try saying it in a few words.'
      : "Couldn't check that right now. Pick the closest one for now.",
      error !== 'too-long',
    )
  }
  return res.json()
}

/* ---------- Voice ----------
   Records with the phone's own recorder, then turns it into a small 16 kHz WAV
   so every phone sends the same thing, whatever it records in. */

export const canRecord = () =>
  typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export interface Recording { stop: () => Promise<{ data: string; mimeType: string }>; cancel: () => void }

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  const rec = new MediaRecorder(stream)
  const chunks: Blob[] = []
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
  rec.start()
  const release = () => stream.getTracks().forEach(t => t.stop())
  return {
    cancel: () => { try { rec.stop() } catch { /* already stopped */ } release() },
    stop: () => new Promise((resolve, reject) => {
      rec.onstop = async () => {
        release()
        try { resolve(await toWav(new Blob(chunks, { type: rec.mimeType }))) } catch (e) { reject(e) }
      }
      rec.stop()
    }),
  }
}

async function toWav(blob: Blob): Promise<{ data: string; mimeType: string }> {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AC()
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
  void ctx.close()
  const rate = 16000
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate)
  const src = off.createBufferSource()
  src.buffer = decoded
  src.connect(off.destination)
  src.start()
  const mono = (await off.startRendering()).getChannelData(0)

  const buf = new ArrayBuffer(44 + mono.length * 2)
  const v = new DataView(buf)
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); v.setUint32(4, 36 + mono.length * 2, true); w(8, 'WAVE')
  w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  w(36, 'data'); v.setUint32(40, mono.length * 2, true)
  for (let i = 0; i < mono.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mono[i])) * 0x7fff, true)

  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return { data: btoa(bin), mimeType: 'audio/wav' }
}
