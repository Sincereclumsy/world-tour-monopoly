import { useEffect, useRef, useState } from 'react'
import { BOARD, GROUP_INFO } from '../game/board'
import type { Action, GameState, Pending } from '../game/types'
import type { CelebrationInput } from './CenterCelebration'
import { MiniBoard } from './MiniBoard'
import type { ToastInput } from './Toast'

type AuctionPending = Extract<NonNullable<Pending>, { type: 'auction' }>

interface Props {
  state: GameState
  pending: AuctionPending
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
  onCelebrate: (input: CelebrationInput) => void
  online?: boolean
  localPlayerId?: number | null
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`
const INCREMENTS = [5, 20, 50, 100]
const DECISION_MS = 8000

export function AuctionPanel({
  state,
  pending,
  dispatch,
  onNotify,
  onCelebrate,
  online = false,
  localPlayerId = null,
}: Props) {
  const [remaining, setRemaining] = useState(DECISION_MS)
  const autoPassing = useRef(false)

  const tile = BOARD[pending.tileId]
  const group = tile.group ? GROUP_INFO[tile.group] : null
  const bidder = state.players[pending.turnId]
  const canAct = !online || localPlayerId === bidder?.id
  const increments = pending.special ? [50] : INCREMENTS
  const highBidder =
    pending.highBidder !== null ? state.players[pending.highBidder] : null

  const handleBid = (increment: number) => {
    if (!bidder || bidder.bankrupt || !canAct) return
    const nextBid = pending.highBid + increment
    if (bidder.cash < nextBid) return

    const remainingPlayers = pending.activeIds.filter((id) => id !== bidder.id)
    const ends = remainingPlayers.length === 0

    onNotify(
      ends
        ? {
            kicker: `AUCTION WON · P${bidder.id + 1}`,
            title: `${bidder.name} 拍得 ${tile.name}`,
            detail: `出价 ${money(nextBid)}${group ? ` · ${group.name}` : ''}`,
            color: bidder.color,
          }
        : {
            kicker: `AUCTION BID · P${bidder.id + 1}`,
            title: `${bidder.name} 出价 ${money(nextBid)}`,
            detail: tile.name,
            color: bidder.color,
          },
    )

    if (ends && !online) {
      onCelebrate({
        kind: 'auction',
        title: tile.name,
        subtitle: `${bidder.name} 竞拍得到`,
        detail: `出价 ${money(nextBid)}${group ? ` · ${group.name}` : ''}`,
        accent: group?.color ?? bidder.color,
        playerColor: bidder.color,
      })
    }

    dispatch({ type: 'BID', bidderId: bidder.id, increment })
  }

  const handlePass = (auto = false) => {
    if (!bidder || !canAct) return

    const remainingPlayers = pending.activeIds.filter((id) => id !== bidder.id)
    const ends =
      remainingPlayers.length === 0 ||
      (pending.highBidder !== null &&
        remainingPlayers.filter((id) => id !== pending.highBidder).length === 0)

    if (ends) {
      if (highBidder && pending.highBid > 0) {
        onNotify({
          kicker: `AUCTION WON · P${highBidder.id + 1}`,
          title: `${highBidder.name} 拍得 ${tile.name}`,
          detail: `出价 ${money(pending.highBid)}`,
          color: highBidder.color,
        })
        if (!online) {
          onCelebrate({
            kind: 'auction',
            title: tile.name,
            subtitle: `${highBidder.name} 竞拍得到`,
            detail: `出价 ${money(pending.highBid)}${group ? ` · ${group.name}` : ''}`,
            accent: group?.color ?? highBidder.color,
            playerColor: highBidder.color,
          })
        }
      } else {
        onNotify({
          kicker: 'AUCTION VOID',
          title: `${tile.name} 流拍`,
          detail: '无人出价',
          color: '#8f9bb8',
        })
      }
    } else {
      onNotify({
        kicker: auto ? 'AUCTION TIMEOUT' : `AUCTION PASS · P${bidder.id + 1}`,
        title: auto ? `${bidder.name} 超时自动放弃` : `${bidder.name} 放弃竞拍`,
        detail: tile.name,
        color: bidder.color,
      })
    }

    dispatch({ type: 'AUCTION_PASS', bidderId: bidder.id })
  }

  useEffect(() => {
    if (!bidder || !canAct) return

    setRemaining(DECISION_MS)
    autoPassing.current = false
    const deadline = Date.now() + DECISION_MS
    const interval = window.setInterval(() => {
      const left = deadline - Date.now()
      if (left <= 0) {
        window.clearInterval(interval)
        setRemaining(0)
        if (!autoPassing.current) {
          autoPassing.current = true
          handlePass(true)
        }
      } else {
        setRemaining(left)
      }
    }, 100)

    return () => window.clearInterval(interval)
    // 每次当前出价者 / 最高价 / 剩余参与人数变化时重新计时
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending.turnId, pending.highBid, pending.activeIds.length, bidder?.id, canAct])

  if (!bidder) return null

  const urgent = remaining <= 3000
  const seconds = Math.max(0, Math.ceil(remaining / 1000))
  const canAnyBid = increments.some((increment) => bidder.cash >= pending.highBid + increment)

  return (
    <div
      className="manager-overlay auction-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={pending.special ? '拍卖决斗' : '地产拍卖'}
    >
      <div
        className="manager-panel auction-panel"
        style={{ borderTopColor: group?.color ?? 'var(--cyan)' }}
      >
        <header className="auction-head">
          <div>
            <span className="side-kicker">
              {pending.special ? 'AUCTION DUEL' : 'PROPERTY AUCTION'}
            </span>
            <h2>{pending.special ? '拍卖决斗' : '公开拍卖'}</h2>
            <p className="auction-sub">
              {pending.special
                ? '仅限两名玩家 · 每次只能加价 $50'
                : '最高出价者获得地产 · 全部放弃则流拍'}
            </p>
          </div>
        </header>

        <div className="auction-layout">
          <div className="auction-main">
        <div className="auction-property">
          <span
            className="auction-band"
            style={{ background: group?.color ?? 'var(--cyan)' }}
          />
          <div className="auction-property-main">
            <div className="auction-title">
              {tile.name}
              <span className="event-en">{tile.en}</span>
            </div>
            <div className="auction-meta">
              {group?.name ?? '世界城市'} · 原价 {money(tile.price ?? 0)}
            </div>
          </div>
          <div className="auction-high">
            <span className="auction-label">当前最高</span>
            <strong>{money(pending.highBid)}</strong>
            <span>{highBidder ? highBidder.name : '暂无出价'}</span>
          </div>
        </div>

        <div className="auction-players">
          {state.players
            .filter((player) => !player.bankrupt)
            .map((player) => {
              const passed = !pending.activeIds.includes(player.id)
              const isHigh = pending.highBidder === player.id
              const isTurn = pending.turnId === player.id
              const status = isHigh ? '最高出价' : passed ? '已放弃' : isTurn ? '正在出价' : '等待'

              return (
                <div
                  className={`auction-player ${isTurn ? 'is-turn' : ''} ${passed ? 'is-passed' : ''}`}
                  key={player.id}
                >
                  <span
                    className="turn-dot"
                    style={{ background: player.color, boxShadow: `0 0 10px ${player.color}` }}
                  />
                  <span className="auction-name">
                    {player.name}
                    <i className="player-index">P{player.id + 1}</i>
                  </span>
                  <span className="auction-cash">{money(player.cash)}</span>
                  <span className={`auction-status ${isHigh ? 'is-high' : ''}`}>{status}</span>
                </div>
              )
            })}
        </div>
          </div>
          <aside className="auction-map">
            <MiniBoard
              state={state}
              highlight={{ [tile.id]: group?.color ?? '#D9A441' }}
              title="拍卖地图"
              focusLabel={`拍卖 · ${tile.name}`}
              caption="前两字 = 城市 · 底色 = 所属玩家 · 高亮 = 拍卖地产"
            />
          </aside>
        </div>

        <div className="auction-actions">
          <div className="auction-turn">
            <span
              className="turn-dot"
              style={{ background: bidder.color, boxShadow: `0 0 12px ${bidder.color}` }}
            />
            轮到 <strong>{bidder.name}</strong> · 现金 {money(bidder.cash)}
          </div>

          {canAct ? (
            <>
              <div className={`auction-timer ${urgent ? 'is-urgent' : ''}`}>
                <div className="auction-timer-head">
                  <span>决策倒计时</span>
                  <strong>{seconds}s</strong>
                </div>
                <div className="auction-timer-track">
                  <i
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (remaining / DECISION_MS) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="auction-bid-grid">
                {increments.map((increment) => {
                  const target = pending.highBid + increment
                  return (
                    <button
                      key={increment}
                      className="btn primary sm"
                      disabled={bidder.cash < target}
                      onClick={() => handleBid(increment)}
                    >
                      +${increment}
                    </button>
                  )
                })}
              </div>

              <button className="btn ghost auction-pass-btn" onClick={() => handlePass(false)}>
                放弃竞拍
              </button>

              {!canAnyBid && (
                <p className="auction-note">现金不足，无法继续出价，只能放弃本次竞拍。</p>
              )}
              <p className="auction-step">每次报价后 8 秒内决策 · 超时自动放弃</p>
            </>
          ) : (
            <div className="auction-wait">
              <span className="side-kicker">WAITING FOR BIDDER</span>
              <strong>等待 {bidder.name} 出价</strong>
              <p>对方正在决定加价或放弃，请保持页面开启。</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
