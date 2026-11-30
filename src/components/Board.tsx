import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  BANK_LAND_TOLL_MIN,
  BANK_LAND_TOLL_RATE,
  BOARD,
  VAT_START,
} from '../game/board'
import type { GameState } from '../game/types'
import { Tile, type TileSide } from './Tile'
import { TilePreview } from './TilePreview'

const RING = 40

interface CellPos {
  row: number
  col: number
  side: TileSide
}

export function gridPos(index: number): CellPos {
  if (index === 0) return { row: 11, col: 11, side: 'corner' }
  if (index === 10) return { row: 11, col: 1, side: 'corner' }
  if (index === 20) return { row: 1, col: 1, side: 'corner' }
  if (index === 30) return { row: 1, col: 11, side: 'corner' }
  if (index < 10) return { row: 11, col: 11 - index, side: 'bottom' }
  if (index < 20) return { row: 21 - index, col: 1, side: 'left' }
  if (index < 30) return { row: 1, col: index - 19, side: 'top' }
  return { row: index - 29, col: 11, side: 'right' }
}

interface TilePreviewState {
  tileId: number
  left: number
  top: number
  below: boolean
  width: number
}

interface Props {
  state: GameState
  children?: ReactNode
  onMovingChange?: (moving: boolean) => void
  travelSelecting?: boolean
  travelTargetId?: number | null
  onTravelSelect?: (tileId: number) => void
}

export function Board({
  state,
  children,
  onMovingChange,
  travelSelecting = false,
  travelTargetId = null,
  onTravelSelect,
}: Props) {
  const [display, setDisplay] = useState<Record<number, number>>(() =>
    Object.fromEntries(state.players.map((p) => [p.id, p.pos])),
  )
  const [preview, setPreview] = useState<TilePreviewState | null>(null)
  const previewTimer = useRef<number | null>(null)
  const moveReadyAt = useRef(0)

  // 等骰子动画结束后再让棋子开始移动
  useEffect(() => {
    moveReadyAt.current = Date.now() + (state.rollSeq > 0 ? 650 : 0)
  }, [state.rollSeq])

  useEffect(() => {
    const moving = state.players.filter((p) => !p.bankrupt && display[p.id] !== p.pos)
    if (moving.length === 0) return

    const remaining = Math.max(0, moveReadyAt.current - Date.now())
    const delay = remaining > 0 ? remaining : 170

    const timer = window.setTimeout(() => {
      setDisplay((prev) => {
        const next = { ...prev }
        for (const player of moving) {
          const current = next[player.id] ?? player.pos
          const forward = (player.pos - current + RING) % RING
          const backward = (current - player.pos + RING) % RING
          const distance = state.direction < 0 ? backward : forward
          if (distance === 0) continue
          next[player.id] =
            distance > 14
              ? player.pos
              : (current + state.direction + RING) % RING
        }
        return next
      })
    }, delay)

    return () => window.clearTimeout(timer)
  }, [display, state.players, state.direction])

  const currentId = state.players[state.current]?.id ?? -1

  const inspectTile = (tileId: number, rect: DOMRect) => {
    if (travelSelecting) return
    const width = window.innerWidth <= 620 ? 220 : 248
    const half = width / 2
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, half + 10),
      window.innerWidth - half - 10,
    )
    const below = rect.top < 230
    setPreview({
      tileId,
      left,
      top: below ? rect.bottom + 8 : rect.top - 8,
      below,
      width,
    })
    if (previewTimer.current !== null) window.clearTimeout(previewTimer.current)
    previewTimer.current = window.setTimeout(() => setPreview(null), 2000)
  }

  useEffect(() => {
    if (travelSelecting) setPreview(null)
  }, [travelSelecting])

  useEffect(
    () => () => {
      if (previewTimer.current !== null) window.clearTimeout(previewTimer.current)
    },
    [],
  )

  const isMoving = state.players.some((p) => !p.bankrupt && display[p.id] !== p.pos)

  useEffect(() => {
    onMovingChange?.(isMoving)
  }, [isMoving, onMovingChange])

  return (
    <>
    <div className="board-frame">
      <div
        className={`board ${isMoving ? 'is-moving' : ''} ${
          travelSelecting ? 'is-travel-selecting' : ''
        }`}
      >
        {BOARD.map((tile) => {
          const { row, col, side } = gridPos(tile.id)
          const ownerId = state.ownership[tile.id]
          const owner =
            ownerId != null && !state.players[ownerId].bankrupt ? state.players[ownerId] : null
          const bankOwned = Boolean(state.bank?.land.includes(tile.id))
          const baseToll = Math.max(
            BANK_LAND_TOLL_MIN,
            Math.round((tile.price ?? 0) * BANK_LAND_TOLL_RATE),
          )
          const bankToll =
            state.bank?.tollBoostRound === state.round
              ? Math.round(baseToll * 1.5)
              : baseToll
          const chips = state.players.filter((p) => !p.bankrupt && display[p.id] === tile.id)
          const renderTile =
            tile.type === 'chance' && state.chanceDeck.length === 0
              ? { ...tile, type: 'chest' as const, name: '命运' }
              : tile.type === 'tax' && tile.taxMode === 'vat'
                ? { ...tile, amount: state.vatAmount ?? VAT_START }
                : tile

          return (
            <Tile
              key={tile.id}
              tile={renderTile}
              side={side}
              style={{ gridRow: row, gridColumn: col }}
              owner={owner}
              bankOwned={bankOwned}
              bankColor={state.bank?.color}
              bankToll={bankToll}
              houses={state.houses[tile.id] ?? 0}
              mortgaged={state.mortgaged[tile.id] ?? false}
              blocked={(state.blockedTiles[tile.id] ?? 0) > state.round}
              chips={chips}
              currentId={currentId}
              travelSelecting={travelSelecting}
              travelTarget={travelTargetId === tile.id}
              onTravelSelect={onTravelSelect}
              onInspect={inspectTile}
            />
          )
        })}

        <div className="board-center">{children}</div>
      </div>
    </div>

    {preview &&
      createPortal(
        <TilePreview
          state={state}
          tileId={preview.tileId}
          style={{
            left: preview.left,
            top: preview.top,
            width: preview.width,
            transform: preview.below
              ? 'translateX(-50%)'
              : 'translate(-50%, -100%)',
          }}
        />,
        document.body,
      )}
    </>
  )
}
