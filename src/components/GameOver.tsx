import { netWorth } from '../game/engine'
import type { GameState } from '../game/types'

interface Props {
  state: GameState
  onRestart: () => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function GameOver({ state, onRestart }: Props) {
  const winner = state.players.find((p) => p.id === state.winner) ?? null
  const isBankMode = state.mode === 'bank'
  const tycoonsWin = isBankMode && state.winnerSide === 'tycoons'

  const standings = [...state.players]
    .map((player) => ({ player, worth: netWorth(state, player.id) }))
    .sort((a, b) => b.worth - a.worth || b.player.cash - a.player.cash)

  const allTycoonsOut =
    isBankMode && state.players.every((player) => player.bankrupt)
  const subline = isBankMode
    ? tycoonsWin
      ? `${state.bank?.name ?? '银行'}金库见底 · 富翁团队获胜`
      : allTycoonsOut
        ? '三位富翁全部破产 · 银行清盘成功'
        : `${state.maxRounds} 回合结束 · ${state.bank?.name ?? '银行'}守住金库`
    : state.endReason === 'rounds'
      ? `${state.maxRounds} 轮结束 · 按最终资产排名`
      : '最后生还者 · 最终资产排名'

  return (
    <div className="overlay">
      <div className="overlay-card">
        <span className="side-kicker">{isBankMode ? 'BANK CRISIS COMPLETE' : 'MATCH COMPLETE'}</span>
        <h2 className="overlay-title">
          {isBankMode
            ? tycoonsWin
              ? '富翁团队击穿银行'
              : '银行完成清盘'
            : winner
              ? `${winner.name} 环游世界成功`
              : '旅程结束'}
        </h2>
        <p className="overlay-sub">{subline}</p>

        {isBankMode && state.bank && (
          <div className="bank-result">
            <span>银行金库剩余</span>
            <strong>{money(state.bank.reserve)}</strong>
            <span>银行地产 {state.bank.land.length} 处 · 上轮托管 −{money(state.bank.lastDividend)}</span>
          </div>
        )}

        <div className="ranking">
          {standings.map(({ player, worth }, index) => (
            <div
              className={`rank-row ${
                (isBankMode ? tycoonsWin : index === 0) ? 'is-winner' : ''
              }`}
              key={player.id}
            >
              <span className="rank-no">{String(index + 1).padStart(2, '0')}</span>
              <span
                className="rank-dot"
                style={{ background: player.color, boxShadow: `0 0 10px ${player.color}88` }}
              />
              <span className="rank-name">
                {player.name}
                {player.bankrupt && <i className="rank-out">出局</i>}
                {isBankMode && tycoonsWin && !player.bankrupt && (
                  <i className="rank-win">获胜</i>
                )}
              </span>
              <span className="rank-worth">{money(worth)}</span>
            </div>
          ))}
        </div>

        <button className="btn primary overlay-btn" onClick={onRestart}>
          再来一局
        </button>
      </div>
    </div>
  )
}
