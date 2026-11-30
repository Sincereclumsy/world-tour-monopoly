import { useState } from 'react'

export function OrientationHint() {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div className="orientation-hint" role="dialog" aria-modal="true" aria-label="建议横屏游玩">
      <div className="orientation-card">
        <span className="orientation-icon" aria-hidden>
          ↻
        </span>
        <span className="side-kicker">BETTER IN LANDSCAPE</span>
        <h2>请横屏游玩</h2>
        <p>横屏后棋盘、交易和机会卡面板会自动适配，按钮不会被挤出屏幕。</p>
        <button className="btn ghost" onClick={() => setDismissed(true)}>
          仍然竖屏进入
        </button>
      </div>
    </div>
  )
}
