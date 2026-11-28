import { BOARD, GROUP_INFO } from '../game/board'
import type { GameState } from '../game/types'
import { gridPos } from './Board'

interface Props {
  state: GameState
  highlight?: Record<number, string>
  title?: string
  caption?: string
  focusLabel?: string
}

const SPECIAL_LABEL: Record<string, string> = {
  go: 'GO',
  jail: '狱',
  travel: '游',
  gotojail: '入',
  tax: '税',
  chance: '?',
  chest: '★',
}

export function MiniBoard({
  state,
  highlight = {},
  title = '地图缩略图',
  caption = '彩色边框为归属 · 圆点为玩家位置',
  focusLabel,
}: Props) {
  return (
    <figure className="mini-board-card">
      <div className="mini-board-head">
        <span>{title}</span>
        <span>LIVE MAP</span>
      </div>
      {focusLabel && <div className="mini-board-focus">{focusLabel}</div>}
      <div className="mini-board" role="img" aria-label="棋盘缩略图">
        {BOARD.map((tile) => {
          const { row, col } = gridPos(tile.id)
          const ownerId = state.ownership[tile.id]
          const owner =
            ownerId != null && !state.players[ownerId]?.bankrupt
              ? state.players[ownerId]
              : null
          const houses = state.houses[tile.id] ?? 0
          const players = state.players.filter(
            (player) => !player.bankrupt && player.pos === tile.id,
          )
          const color = tile.type === 'property' && tile.group
            ? GROUP_INFO[tile.group].color
            : undefined
          const outline = highlight[tile.id] ?? (owner ? owner.color : undefined)
          const borderStyle = highlight[tile.id]
            ? `2px solid ${highlight[tile.id]}`
            : owner
              ? `1.5px solid ${owner.color}`
              : undefined

          return (
            <div
              key={tile.id}
              className={`mini-board-cell ${tile.type === 'property' ? 'is-property' : 'is-special'}`}
              style={{
                gridRow: row,
                gridColumn: col,
                background: color,
                border: borderStyle,
                opacity: state.mortgaged[tile.id] ? 0.46 : 1,
                boxShadow: outline ? `0 0 0 1px ${outline}66` : undefined,
              }}
              title={`${tile.name}${owner ? ` · ${owner.name}` : ''}`}
            >
              {tile.type !== 'property' && (
                <span className="mini-board-label">
                  {SPECIAL_LABEL[tile.type] ?? ''}
                </span>
              )}
              {tile.type === 'property' && houses > 0 && (
                <span className={`mini-board-houses ${houses === 5 ? 'is-hotel' : ''}`}>
                  {houses === 5 ? 'H' : houses}
                </span>
              )}
              {players.length > 0 && (
                <span className="mini-board-tokens">
                  {players.map((player) => (
                    <i
                      key={player.id}
                      style={{ background: player.color }}
                      title={player.name}
                    />
                  ))}
                </span>
              )}
            </div>
          )
        })}
        <div className="mini-board-core" aria-hidden>
          <span>WORLD TOUR</span>
          <b>地图</b>
        </div>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
