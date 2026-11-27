import type { CSSProperties } from 'react'

export interface ToastInput {
  kicker: string
  title: string
  detail?: string
  color: string
}

export interface ToastData extends ToastInput {
  id: number
}

export function Toast({ toast }: { toast: ToastData }) {
  return (
    <div
      className="toast"
      role="status"
      aria-live="polite"
      style={{ '--toast-accent': toast.color } as CSSProperties}
    >
      <span className="toast-accent" />
      <div className="toast-body">
        <span className="toast-kicker" style={{ color: toast.color }}>
          {toast.kicker}
        </span>
        <strong className="toast-title">{toast.title}</strong>
        {toast.detail && <span className="toast-detail">{toast.detail}</span>}
      </div>
      <span className="toast-scan" aria-hidden />
    </div>
  )
}
