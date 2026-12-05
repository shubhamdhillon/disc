/* A bottom sheet over a dimmed screen. Tap outside or press Escape to close. */
import { useEffect, useRef, type ReactNode } from 'react'

export function Sheet({ onClose, children, label, tall = false }: { onClose: () => void; children: ReactNode; label: string; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); prev?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div className="sheet-layer">
      <button className="sheet-scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div className={`sheet ${tall ? 'sheet--tall' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <div className="sheet__grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}

export function SheetHead({ icon, title, line }: { icon?: ReactNode; title: string; line?: string }) {
  return (
    <div className="sheet__head">
      {icon && <div className="sheet__icon">{icon}</div>}
      <h2 className="sheet__title">{title}</h2>
      {line && <p className="sheet__line">{line}</p>}
    </div>
  )
}

export function SheetButton({ kind = 'second', onClick, children }: { kind?: 'main' | 'second' | 'quiet'; onClick: () => void; children: ReactNode }) {
  return <button className={`sheet-btn sheet-btn--${kind}`} onClick={onClick}>{children}</button>
}
