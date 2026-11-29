import { BOARD, GROUP_INFO } from '../game/board'
import type { Action, GameState } from '../game/types'

interface Props {
  state: GameState
  dispatch: (action: Action) => void
  online?: boolean
  localPlayerId?: number | null
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function CardChoiceDialog({
  state,
  dispatch,
  online = false,
  localPlayerId = null,
}: Props) {
  const pending = state.pending
  if (
    !pending ||
    (pending.type !== 'cardBlock' &&
      pending.type !== 'cardParity' &&
      pending.type !== 'cardDuel')
  ) {
    return null
  }

  const canAct = !online || localPlayerId === state.current
  const title =
    pending.type === 'cardBlock'
      ? '过河拆桥'
      : pending.type === 'cardParity'
        ? '奇偶运'
        : '拍卖决斗'

  return (
    <div className="manager-overlay card-choice-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="manager-panel card-choice-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">CHANCE CARD · CHOICE</span>
            <h2>{title}</h2>
            <p className="manager-sub">{pending.text}</p>
          </div>
        </header>

        <div className="manager-body card-choice-body">
          {!canAct && (
            <p className="online-card-wait">等待 {state.players[state.current].name} 做出选择</p>
          )}

          {canAct && pending.type === 'cardBlock' && (
            <>
              <p className="manager-tip">选择一座城市封锁两个回合。封锁期间无法购买、盖房或收租。</p>
              <div className="card-choice-list">
                {BOARD.filter((tile) => tile.type === 'property').map((tile) => {
                  const info = tile.group ? GROUP_INFO[tile.group] : null
                  const ownerId = state.ownership[tile.id]
                  const owner =
                    ownerId != null ? state.players[ownerId] : null
                  return (
                    <button
                      key={tile.id}
                      className="card-choice-row"
                      onClick={() => dispatch({ type: 'CHOOSE_BLOCK_TILE', tileId: tile.id })}
                    >
                      <span className="card-choice-dot" style={{ background: info?.color }} />
                      <span className="card-choice-name">{tile.name}</span>
                      <span className="card-choice-meta">
                        {owner ? `${owner.name} · ${money(tile.price ?? 0)}` : `未售出 · ${money(tile.price ?? 0)}`}
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {canAct && pending.type === 'cardParity' && (
            <div className="card-parity-body">
              <p className="manager-tip">选择奇偶后掷两颗骰子；猜对获得 $200，猜错失去 $200，不移动棋子。</p>
              <div className="card-parity-actions">
                <button
                  className="btn primary"
                  onClick={() => dispatch({ type: 'CHOOSE_CARD_PARITY', choice: 'odd' })}
                >
                  选择奇数
                </button>
                <button
                  className="btn primary"
                  onClick={() => dispatch({ type: 'CHOOSE_CARD_PARITY', choice: 'even' })}
                >
                  选择偶数
                </button>
              </div>
            </div>
          )}

          {canAct && pending.type === 'cardDuel' && pending.stage === 'tile' && (
            <>
              <p className="manager-tip">先选择一座空城，再选择一名对手进入只能 +$50 的特殊拍卖。</p>
              <div className="card-choice-list">
                {BOARD.filter(
                  (tile) =>
                    tile.type === 'property' &&
                    state.ownership[tile.id] === null &&
                    !state.bank?.land.includes(tile.id),
                ).map((tile) => {
                  const info = tile.group ? GROUP_INFO[tile.group] : null
                  return (
                    <button
                      key={tile.id}
                      className="card-choice-row"
                      onClick={() => dispatch({ type: 'CHOOSE_DUEL_TILE', tileId: tile.id })}
                    >
                      <span className="card-choice-dot" style={{ background: info?.color }} />
                      <span className="card-choice-name">{tile.name}</span>
                      <span className="card-choice-meta">
                        {info?.name ?? '世界城市'} · {money(tile.price ?? 0)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {canAct && pending.type === 'cardDuel' && pending.stage === 'opponent' && (
            <>
              <p className="manager-tip">
                已选「{pending.tileId !== undefined ? BOARD[pending.tileId].name : '空城'}」，选择拍卖对手。
              </p>
              <div className="card-choice-list">
                {state.players
                  .filter((player) => !player.bankrupt && player.id !== state.current)
                  .map((player) => (
                    <button
                      key={player.id}
                      className="card-choice-row"
                      onClick={() =>
                        dispatch({ type: 'CHOOSE_DUEL_OPPONENT', opponentId: player.id })
                      }
                    >
                      <span className="card-choice-dot" style={{ background: player.color }} />
                      <span className="card-choice-name">{player.name}</span>
                      <span className="card-choice-meta">
                        现金 {money(player.cash)} · 资产 {money(state.wealthRanking.find((entry) => entry.playerId === player.id)?.total ?? player.cash)}
                      </span>
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
