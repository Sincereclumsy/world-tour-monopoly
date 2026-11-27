import type { CSSProperties } from 'react'
import { BOARD, GROUP_INFO, JAIL_POS, TRAVEL_COST } from '../game/board'
import type { Action, GameState, Player, TileDef } from '../game/types'
import type { ToastInput } from './Toast'

interface Props {
  state: GameState
  player: Player
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

function tileAccent(tile: TileDef): string {
  if (tile.group) return GROUP_INFO[tile.group].color
  switch (tile.type) {
    case 'chance':
      return '#C85F5A'
    case 'chest':
      return '#2F7A76'
    case 'tax':
      return '#D9A441'
    case 'gotojail':
      return '#C85F5A'
    case 'go':
      return '#D95D4E'
    case 'travel':
      return '#B08D57'
    default:
      return '#B8B09B'
  }
}

function tileMeta(tile: TileDef): string {
  if (tile.group) {
    return `${GROUP_INFO[tile.group].name} · ${money(tile.price ?? 0)}`
  }
  switch (tile.type) {
    case 'chance':
      return '机会格'
    case 'chest':
      return '命运格'
    case 'tax':
      return `${tile.name} · ${money(tile.amount ?? 0)}`
    case 'go':
      return '起点'
    case 'gotojail':
      return '会被送进监狱'
    case 'travel':
      return '旅游格'
    default:
      return '世界地标'
  }
}

export function TravelPanel({ state, player, dispatch, onNotify }: Props) {
  const canAfford = player.cash >= TRAVEL_COST
  const destinations = BOARD.filter((tile) => tile.id !== JAIL_POS)
  const currentTile = state.players[state.current]?.pos

  const visit = (tile: TileDef) => {
    if (!canAfford || tile.id === currentTile) return
    onNotify({
      kicker: 'TRAVEL DEPARTURE',
      title: `前往 ${tile.name}`,
      detail: `支付 ${money(TRAVEL_COST)} · 直接到达并结算目的地`,
      color: tileAccent(tile),
    })
    dispatch({ type: 'TRAVEL', tileId: tile.id })
  }

  const decline = () => {
    onNotify({
      kicker: 'TRAVEL DECLINED',
      title: '留在原地',
      detail: '不支付旅游费用，继续停留在旅游格',
      color: '#8F8876',
    })
    dispatch({ type: 'TRAVEL_DECLINE' })
  }

  return (
    <div
      className="manager-overlay travel-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="选择旅游目的地"
    >
      <div className="manager-panel travel-panel">
        <header className="manager-head travel-head">
          <div>
            <span className="side-kicker">TRAVEL DESK · WORLD TOUR</span>
            <h2>选择旅游目的地</h2>
            <p className="manager-sub">
              {player.name} · 支付 {money(TRAVEL_COST)}，任选一个目的地直接到达并结算该格。
              监狱格不可前往。
            </p>
          </div>
          <div className="travel-wallet">
            <span>当前现金</span>
            <strong>{money(player.cash)}</strong>
            <i>出发后 {money(Math.max(0, player.cash - TRAVEL_COST))}</i>
          </div>
        </header>

        <div className="manager-body travel-body">
          {!canAfford && (
            <div className="travel-warning">
              现金不足 {money(TRAVEL_COST)}，本次只能放弃旅游、留在原地。
            </div>
          )}

          <div className="travel-grid">
            {destinations.map((tile) => {
              const isCurrent = tile.id === currentTile
              const accent = tileAccent(tile)
              return (
                <button
                  key={tile.id}
                  className={`travel-destination ${isCurrent ? 'is-current' : ''}`}
                  style={{ '--travel-accent': accent } as CSSProperties}
                  disabled={!canAfford || isCurrent}
                  onClick={() => visit(tile)}
                >
                  <span className="travel-dot" style={{ background: accent }} />
                  <span className="travel-destination-main">
                    <strong>{tile.name}</strong>
                    <span>{isCurrent ? '当前位置' : tileMeta(tile)}</span>
                  </span>
                  <span className="travel-arrow" aria-hidden>
                    →
                  </span>
                </button>
              )
            })}
          </div>

          <p className="travel-note">
            直接到达目的地，不领取经过起点的 $200；目的地是机会 / 命运、无主城市或税务格时，
            会继续进入对应结算流程。
          </p>
        </div>

        <footer className="manager-foot travel-foot">
          <span>旅游费用从现金支付给银行 · 只能选择非监狱格</span>
          <button className="btn ghost" onClick={decline}>
            放弃旅游，留在原地
          </button>
        </footer>
      </div>
    </div>
  )
}
