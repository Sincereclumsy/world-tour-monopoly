import { useState } from 'react'
import {
  BANK_COLOR,
  BANK_DIVIDEND_RATE,
  BANK_MAX_ROUNDS,
  BANK_STARTING_RESERVE,
  BANK_TYCOON_START_CASH,
  GROUP_INFO,
  GROUP_ORDER,
  GROUP_TILES,
} from '../game/board'
import type { GameOptions } from '../game/types'

const PLAYER_COLORS = ['#D95D4E', '#2F7A76', '#C58B2A', '#7A6A9A']
const TYCOON_COLORS = ['#D95D4E', '#2F7A76', '#7A6A9A']

type SetupStage = 'welcome' | 'mode' | 'setup'
type SetupMode = 'classic' | 'bank'

interface Props {
  onStart: (names: string[], colors: string[], options?: GameOptions) => void
  onOpenOnline: () => void
}

export function Setup({ onStart, onOpenOnline }: Props) {
  const [stage, setStage] = useState<SetupStage>('welcome')
  const [mode, setMode] = useState<SetupMode>('classic')
  const [count, setCount] = useState(2)
  const [bankIndex, setBankIndex] = useState(0)
  const [names, setNames] = useState(['旅行者 1', '旅行者 2', '旅行者 3', '旅行者 4'])

  const updateName = (index: number, value: string) => {
    setNames((prev) => prev.map((name, i) => (i === index ? value : name)))
  }

  const chooseMode = (next: SetupMode) => {
    setMode(next)
    if (next === 'bank') {
      setCount(4)
      setBankIndex(0)
    }
    setStage('setup')
  }

  const start = () => {
    const finalNames = names
      .slice(0, count)
      .map((name, index) => name.trim() || `旅行者 ${index + 1}`)

    if (mode === 'classic') {
      onStart(finalNames, PLAYER_COLORS.slice(0, count))
      return
    }

    const bankName = finalNames[bankIndex] || '银行'
    const tycoonNames = finalNames.filter((_, index) => index !== bankIndex)
    onStart(tycoonNames, TYCOON_COLORS, {
      mode: 'bank',
      bankName,
      bankColor: BANK_COLOR,
    })
  }

  const modeLabel = mode === 'bank' ? '银行危机' : '地产争夺'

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
            <li>9 个国家 · 27 座名城 · 中国 4 城</li>
            <li>地产争夺 · 经典资产排名</li>
            <li>银行危机 · 1 银行对抗 3 富翁</li>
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

        <section className={`setup-panel ${stage === 'setup' ? 'is-setup' : ''}`}>
          {stage === 'welcome' && (
            <>
              <div className="setup-panel-head">
                <span className="panel-kicker">NEW GAME</span>
                <h2>和朋友一起</h2>
                <p className="setup-stage-sub">
                  选择一种桌游规则，和身边或远方的朋友开局。
                </p>
              </div>

              <button className="btn primary start-btn" onClick={() => setStage('mode')}>
                和朋友一起
              </button>
              <button className="btn ghost online-entry-btn" onClick={onOpenOnline}>
                和朋友远程联机 · 地产争夺
              </button>

              <p className="setup-foot">
                起始资金、回合上限与卡牌都会按模式自动调整。
                <br />
                地产争夺支持 2–4 人；银行危机固定 4 人：1 名银行 + 3 名富翁。
              </p>
            </>
          )}

          {stage === 'mode' && (
            <>
              <div className="setup-panel-head">
                <span className="panel-kicker">CHOOSE MODE</span>
                <h2>选择模式</h2>
                <p className="setup-stage-sub">原来的玩法叫「地产争夺」，新玩法叫「银行危机」。</p>
              </div>

              <div className="mode-select">
                <button className="mode-card" onClick={() => chooseMode('classic')}>
                  <span className="mode-card-kicker">CLASSIC · 2–4 人</span>
                  <strong>地产争夺</strong>
                  <span>买地、集齐同国、收租、交易，按资产排名决出首富。</span>
                  <em>36 / 30 / 25 回合</em>
                </button>
                <button className="mode-card is-bank" onClick={() => chooseMode('bank')}>
                  <span className="mode-card-kicker">CO-OP · 固定 4 人</span>
                  <strong>银行危机</strong>
                  <span>三位富翁共享胜利，取消队内租金，靠地产托管收益抽干银行金库。</span>
                  <em>1 银行 + 3 富翁 · {BANK_MAX_ROUNDS} 回合 · 同屏 4 人</em>
                </button>
              </div>

              <button className="btn ghost online-entry-btn" onClick={() => setStage('welcome')}>
                返回
              </button>
            </>
          )}

          {stage === 'setup' && (
            <>
              <div className="setup-panel-head setup-panel-head-row">
                <div>
                  <span className="panel-kicker">{mode === 'bank' ? 'CO-OP MODE' : 'CLASSIC MODE'}</span>
                  <h2>{modeLabel}</h2>
                </div>
                <button className="btn ghost sm" onClick={() => setStage('mode')}>
                  换模式
                </button>
              </div>

              {mode === 'bank' && (
                <div className="bank-mode-brief">
                  <span>银行金库 ${BANK_STARTING_RESERVE.toLocaleString('en-US')}</span>
                  <span>富翁各 ${BANK_TYCOON_START_CASH.toLocaleString('en-US')}</span>
                  <span>托管收益 {Math.round(BANK_DIVIDEND_RATE * 100)}%/回合</span>
                </div>
              )}

              <div className="setup-section">
                <span className="field-label">同行人数</span>
                {mode === 'bank' ? (
                  <div className="count-tabs">
                    <button className="count-tab is-on" disabled>
                      4 人
                    </button>
                  </div>
                ) : (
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
                )}
              </div>

              <div className="setup-section">
                <span className="field-label">
                  {mode === 'bank' ? '选择银行席位' : '旅行者名字'}
                </span>
                <div className="name-rows">
                  {Array.from({ length: count }, (_, index) => {
                    const isBank = mode === 'bank' && index === bankIndex
                    const tycoonIndex =
                      mode === 'bank'
                        ? Array.from({ length: index }, (_, prev) => prev).filter(
                            (prev) => prev !== bankIndex,
                          ).length
                        : 0
                    const color = isBank
                      ? BANK_COLOR
                      : mode === 'bank'
                        ? TYCOON_COLORS[tycoonIndex]
                        : PLAYER_COLORS[index]
                    return (
                      <label
                        className={`name-row ${isBank ? 'is-bank-seat' : ''}`}
                        key={index}
                        onClick={() => mode === 'bank' && setBankIndex(index)}
                      >
                        <span
                          className="avatar"
                          style={{
                            background: color,
                            boxShadow: `0 0 14px ${color}66`,
                          }}
                        >
                          {isBank ? '银' : (names[index] || '?').slice(0, 1)}
                        </span>
                        <input
                          value={names[index]}
                          maxLength={8}
                          onChange={(event) => updateName(index, event.target.value)}
                          placeholder={isBank ? '银行' : `旅行者 ${index + 1}`}
                          aria-label={
                            isBank ? '银行的名字' : `旅行者 ${index + 1} 的名字`
                          }
                        />
                        <span className="name-index">
                          {isBank ? 'BANK' : `0${index + 1}`}
                        </span>
                      </label>
                    )
                  })}
                </div>
                {mode === 'bank' && (
                  <p className="setup-inline-hint">
                    点击任意一行切换银行；其余三人为富翁，共享胜利。
                  </p>
                )}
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
                {mode === 'bank' ? '开启银行危机' : '开始旅行'}
              </button>

              <p className="setup-foot">
                {mode === 'bank' ? (
                  <>
                    取消富翁间收租 · 银行地产付过路费 · 每回合银行支付地产托管收益
                    <br />
                    银行金库归零则富翁胜；三位富翁全部破产则银行胜
                  </>
                ) : (
                  <>
                    起始资金 $3,000 · 经过起点 +$300 · 连续三次双数入狱
                    <br />
                    2/3/4 人分别在 36/30/25 轮后按总资产结算 · 同国城市集齐租金翻倍
                  </>
                )}
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
