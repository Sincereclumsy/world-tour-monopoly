import { netWorth } from '../game/engine'
import type { GameState } from '../game/types'

interface Props {
  state: GameState
  onRestart: () => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function GameOver({ state, onRestart }: Props) {
  const winner = state.players.find((p) => p.id === state.winner) ?? null

  const standings = [...state.players]
    .map((player) => ({ player, worth: netWorth(state, player.id) }))
    .sort((a, b) => b.worth - a.worth || b.player.cash - a.player.cash)

  const subline =
    state.endReason === 'rounds'
      ? `${state.maxRounds} 轮结束 · 按最终资产排名`
      : '最后生还者 · 最终资产排名'

  return (
    <div className="overlay">
      <div className="overlay-card">
        <span className="side-kicker">MATCH COMPLETE</span>
        <h2 className="overlay-title">
          {winner ? `${winner.name} 环游世界成功` : '旅程结束'}
        </h2>
        <p className="overlay-sub">{subline}</p>

        <div className="ranking">
          {standings.map(({ player, worth }, index) => (
            <div className={`rank-row ${index === 0 ? 'is-winner' : ''}`} key={player.id}>
              <span className="rank-no">{String(index + 1).padStart(2, '0')}</span>
              <span
                className="rank-dot"
                style={{ background: player.color, boxShadow: `0 0 10px ${player.color}88` }}
              />
              <span className="rank-name">
                {player.name}
                {player.bankrupt && <i className="rank-out">出局</i>}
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
