import { useState } from 'react'
import { GROUP_INFO, GROUP_ORDER, GROUP_TILES } from '../game/board'

const PLAYER_COLORS = ['#D95D4E', '#2F7A76', '#C58B2A', '#7A6A9A']

interface Props {
  onStart: (names: string[], colors: string[]) => void
  onOpenOnline: () => void
}

export function Setup({ onStart, onOpenOnline }: Props) {
  const [count, setCount] = useState(2)
  const [names, setNames] = useState(['旅行者 1', '旅行者 2', '旅行者 3', '旅行者 4'])

  const updateName = (index: number, value: string) => {
    setNames((prev) => prev.map((name, i) => (i === index ? value : name)))
  }

  const start = () => {
    const finalNames = names
      .slice(0, count)
      .map((name, index) => name.trim() || `旅行者 ${index + 1}`)
    onStart(finalNames, PLAYER_COLORS.slice(0, count))
  }

  return (
    <div className="setup">
      <div className="setup-grid" aria-hidden />
      <div className="setup-glow glow-cyan" aria-hidden />
      <div className="setup-glow glow-magenta" aria-hidden />

      <div className="setup-layout">
        <section className="setup-hero">
          <span className="hero-kicker">WORLD TOUR // BOARD GAME</span>
          <h1 className="hero-title">
            <span className="hero-title-main">环游世界</span>
            <span className="hero-title-sub">大富翁</span>
          </h1>
          <p className="hero-tagline">买下世界名城，让同行的人付过路费。</p>

          <ul className="hero-features">
            <li>9 个国家 · 26 座名城</li>
            <li>同国集齐 · 租金翻倍</li>
            <li>按人数 45/36/27 轮结算 · 财富榜最高者胜</li>
          </ul>

          <div className="hero-groups" aria-hidden>
            {GROUP_ORDER.map((id) => (
              <div className="hero-group" key={id}>
                {GROUP_TILES[id].map((tileId) => (
                  <span
                    key={tileId}
                    style={{
                      background: GROUP_INFO[id].color,
                      boxShadow: `0 0 14px ${GROUP_INFO[id].color}55`,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="setup-panel">
          <div className="setup-panel-head">
            <span className="panel-kicker">NEW GAME</span>
            <h2>组建旅行团</h2>
          </div>

          <div className="setup-section">
            <span className="field-label">同行人数</span>
            <div className="count-tabs">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  className={`count-tab ${count === n ? 'is-on' : ''}`}
                  aria-pressed={count === n}
                  onClick={() => setCount(n)}
                >
                  {n} 人
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section">
            <span className="field-label">旅行者名字</span>
            <div className="name-rows">
              {Array.from({ length: count }, (_, index) => (
                <label className="name-row" key={index}>
                  <span
                    className="avatar"
                    style={{
                      background: PLAYER_COLORS[index],
                      boxShadow: `0 0 14px ${PLAYER_COLORS[index]}66`,
                    }}
                  >
                    {(names[index] || '?').slice(0, 1)}
                  </span>
                  <input
                    value={names[index]}
                    maxLength={8}
                    onChange={(event) => updateName(index, event.target.value)}
                    placeholder={`旅行者 ${index + 1}`}
                    aria-label={`旅行者 ${index + 1} 的名字`}
                  />
                  <span className="name-index">0{index + 1}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="group-legend">
            <span className="field-label">城市色组</span>
            <div className="legend-grid">
              {GROUP_ORDER.map((id) => (
                <div className="legend-item" key={id}>
                  <span
                    className="legend-dot"
                    style={{
                      background: GROUP_INFO[id].color,
                      boxShadow: `0 0 8px ${GROUP_INFO[id].color}66`,
                    }}
                  />
                  <span className="legend-name">{GROUP_INFO[id].name}</span>
                  <span className="legend-count">{GROUP_TILES[id].length}城</span>
                </div>
              ))}
            </div>
          </div>

          <button className="btn primary start-btn" onClick={start}>
            开始旅行
          </button>

          <button className="btn ghost online-entry-btn" onClick={onOpenOnline}>
            和朋友远程联机
          </button>

          <p className="setup-foot">
            起始资金 $3,000 · 经过起点 +$300 · 连续三次双数入狱
            <br />
            2/3/4 人分别在 45/36/27 轮后按总资产结算 · 同国城市集齐租金翻倍 · 首富资产超过第二名 1.25 倍后开放联合阵线
          </p>
        </section>
      </div>
    </div>
  )
}
