import { useEffect, useState } from 'react'

function isPortraitPhone() {
  if (typeof window === 'undefined') return false
  return window.innerWidth <= 1000 && window.innerHeight > window.innerWidth
}

export function OrientationHint() {
  const [dismissed, setDismissed] = useState(false)
  const [portrait, setPortrait] = useState(isPortraitPhone)

  useEffect(() => {
    const sync = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      setPortrait(width <= 1000 && height > width)
    }

    sync()
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    window.visualViewport?.addEventListener('resize', sync)
    // iOS occasionally updates its visual viewport after the orientation
    // event; a short poll keeps the prompt/layout in sync.
    const poll = window.setInterval(sync, 700)

    return () => {
      window.clearInterval(poll)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      window.visualViewport?.removeEventListener('resize', sync)
    }
  }, [])

  if (dismissed || !portrait) return null

  return (
    <div className="orientation-hint" role="dialog" aria-modal="true" aria-label="建议横屏游玩">
      <div className="orientation-card">
        <span className="orientation-icon" aria-hidden>
          ↻
        </span>
        <span className="side-kicker">BETTER IN LANDSCAPE</span>
        <h2>请横屏游玩</h2>
        <p>
          横屏后棋盘、交易和机会卡面板会自动适配，按钮不会被挤出屏幕。
          如果已经横屏但仍显示此页，请刷新页面。
        </p>
        <button className="btn ghost" onClick={() => setDismissed(true)}>
          仍然竖屏进入
        </button>
      </div>
    </div>
  )
}
