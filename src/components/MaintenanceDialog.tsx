import { maintenanceIntervalFor, maintenanceRateFor } from '../game/board'
import type { Action, GameState } from '../game/types'

interface Props {
  state: GameState
  dispatch: (action: Action) => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function MaintenanceDialog({ state, dispatch }: Props) {
  const pending = state.pending
  if (pending?.type !== 'maintenance') return null

  const total = pending.fees.reduce((sum, fee) => sum + fee.amount, 0)
  const interval = maintenanceIntervalFor(state.players.length)

  return (
    <div
      className="manager-overlay maintenance-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="地产维护费确认"
    >
      <div className="manager-panel maintenance-panel">
        <header className="manager-head maintenance-head">
          <div>
            <span className="side-kicker">
              ROUND {String(pending.round).padStart(2, '0')} // PROPERTY TAX
            </span>
            <h2>地产维护费</h2>
            <p className="manager-sub">
              第 {pending.round} 回合开始前 · 本局每 {interval} 回合征收一次
            </p>
          </div>
          <span className="maintenance-stamp" aria-hidden>
            TAX
          </span>
        </header>

        <div className="manager-body maintenance-body">
          <div className="maintenance-summary">
            <div>
              <span>本轮维护费合计</span>
              <strong>{money(total)}</strong>
            </div>
            <p>
              确认前不会扣除任何现金。确认后才扣款；若有人现金不足，会进入资金调度，由该玩家自行抵押或交易。
            </p>
          </div>

          <div className="maintenance-list">
            {pending.fees.map((fee) => {
              const player = state.players[fee.playerId]
              if (!player) return null
              const short = fee.cash < fee.amount

              return (
                <div className="maintenance-row" key={fee.playerId}>
                  <span
                    className="maintenance-avatar"
                    style={{ background: player.color }}
                    aria-hidden
                  >
                    {player.name.slice(0, 1)}
                  </span>
                  <div className="maintenance-player">
                    <strong>{player.name}</strong>
                    <span>
                      {fee.tileCount} 处未集齐城市 ·{' '}
                      {Math.round(maintenanceRateFor(fee.tileCount) * 100)}% 维护费率 · 当前现金{' '}
                      {money(fee.cash)}
                    </span>
                    {short && (
                      <em className="maintenance-warn">
                        现金不足，确认后将由该玩家自行调度资产
                      </em>
                    )}
                  </div>
                  <span className="maintenance-amount">−{money(fee.amount)}</span>
                </div>
              )
            })}
          </div>

          <p className="maintenance-note">
            未集齐国家的城市按持有数量阶梯缴纳：1–2 处 4%，3–4 处 5%，5 处以上 6%（每处至少 $1）；
            已集齐国家的城市免征。本局为 {state.players.length} 人，每 {interval} 回合征收一次。
          </p>
        </div>

        <footer className="manager-foot maintenance-foot">
          <span>确认后立即扣款，并开始第 {pending.round} 回合</span>
          <button
            className="btn primary"
            onClick={() => dispatch({ type: 'CONFIRM_MAINTENANCE' })}
          >
            确认扣除 · 继续
          </button>
        </footer>
      </div>
    </div>
  )
}
