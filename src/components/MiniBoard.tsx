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

function relativeLuminance(hex: string) {
  const value = hex.replace('#', '')
  if (value.length !== 6) return 1
  const channels = [0, 2, 4].map((index) => {
    const channel = parseInt(value.slice(index, index + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function ownerTextStyle(color: string) {
  const light = relativeLuminance(color) >= 0.26
  return {
    color: light ? '#363b33' : '#fffaf0',
    textShadow: light
      ? '0 1px 1px rgba(255, 250, 240, 0.55)'
      : '0 1px 1px rgba(36, 39, 32, 0.45)',
  }
}

export function MiniBoard({
  state,
  highlight = {},
  title = '地图缩略图',
  caption = '城市名取前两字 · 底色 = 所属玩家',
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
          const isOwned = Boolean(owner)
          const bankOwned = Boolean(state.bank?.land.includes(tile.id))
          const cellBackground = isOwned ? owner!.color : color
          const outline = highlight[tile.id] ?? (owner ? owner.color : undefined)
          const borderStyle = highlight[tile.id]
            ? `2px solid ${highlight[tile.id]}`
            : owner
              ? '1.5px solid #fffaf0'
              : bankOwned
                ? `1px solid ${state.bank?.color ?? '#B58A3C'}`
                : undefined
          const shortName =
            tile.name.length > 2 ? tile.name.slice(0, 2) : tile.name

          return (
            <div
              key={tile.id}
              className={`mini-board-cell ${tile.type === 'property' ? 'is-property' : 'is-special'}`}
              style={{
                gridRow: row,
                gridColumn: col,
                background: cellBackground,
                border: borderStyle,
                opacity: state.mortgaged[tile.id] ? 0.46 : 1,
                boxShadow: [
                  outline ? `0 0 0 1px ${outline}66` : '',
                  owner && color ? `inset 0 -2px 0 ${color}` : '',
                  bankOwned ? `inset 0 -1px 0 ${state.bank?.color ?? '#B58A3C'}` : '',
                ]
                  .filter(Boolean)
                  .join(', ') || undefined,
              }}
              title={`${tile.name}${owner ? ` · ${owner.name}` : bankOwned ? ' · 银行地产' : ''}`}
            >
              {tile.type !== 'property' && (
                <span className="mini-board-label">
                  {SPECIAL_LABEL[tile.type] ?? ''}
                </span>
              )}
              {tile.type === 'property' && (
                <span
                  className={`mini-board-name ${isOwned ? 'is-owned' : ''}`}
                  style={owner ? ownerTextStyle(owner.color) : undefined}
                >
                  {shortName}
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
      <div className="mini-board-legend">
        {state.bank && (
          <span>
            <i style={{ background: state.bank.color }} />
            {state.bank.name}
          </span>
        )}
        {state.players
          .filter((player) => !player.bankrupt)
          .map((player) => (
            <span key={player.id}>
              <i style={{ background: player.color }} />
              {player.name}
            </span>
          ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
