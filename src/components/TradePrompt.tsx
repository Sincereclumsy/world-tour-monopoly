import { useRef } from 'react'
import { BOARD } from '../game/board'
import type { GameState } from '../game/types'
import type { TradeOffer } from '../online/types'
import { MiniBoard } from './MiniBoard'

interface Props {
  state: GameState
  offer: TradeOffer
  onAccept: () => void
  onDecline: () => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function TradePrompt({ state, offer, onAccept, onDecline }: Props) {
  const submitted = useRef(false)
  const from = state.players[offer.fromId]
  const to = state.players[offer.toId]
  if (!from || !to) return null

  const summarize = (
    cash: number,
    tiles: number[],
    travelPasses = 0,
    jailCards = 0,
  ) => {
    const names = tiles.map((id) => BOARD[id]?.name).filter(Boolean)
    if (cash > 0) names.push(money(cash))
    if (travelPasses > 0) names.push(`免费旅游卡×${travelPasses}`)
    if (jailCards > 0) names.push(`出狱卡×${jailCards}`)
    return names.length > 0 ? names.join(' + ') : '无'
  }

  const fromGives = summarize(
    offer.offerCash,
    offer.offerTiles,
    offer.offerTravelPasses,
    offer.offerJailCards,
  )
  const toGives = summarize(
    offer.requestCash,
    offer.requestTiles,
    offer.requestTravelPasses,
    offer.requestJailCards,
  )
  const highlight: Record<number, string> = {}
  for (const id of offer.offerTiles) highlight[id] = '#2F7A76'
  for (const id of offer.requestTiles) highlight[id] = '#D95D4E'

  const respond = (accept: boolean) => {
    if (submitted.current) return
    submitted.current = true
    if (accept) onAccept()
    else onDecline()
  }

  return (
    <div
      className="manager-overlay trade-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="联机交易邀请"
    >
      <div className="manager-panel trade-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">ONLINE TRADE OFFER</span>
            <h2>交易邀请</h2>
            <p className="manager-sub">
              {from.name} 想和你交换资产 · 由你确认
            </p>
          </div>
        </header>

        <div className="manager-body">
          <div className="trade-confirm-layout">
            <div className="trade-confirm">
            <div className="trade-summary">
              <div>
                <span>{from.name} 给出</span>
                <strong>{fromGives}</strong>
              </div>
              <div>
                <span>{to.name} 给出</span>
                <strong>{toGives}</strong>
              </div>
            </div>

            <div className="trade-impact">
              <div className="trade-impact-row">
                <span>交易后现金</span>
                <strong>
                  {from.name}{' '}
                  {money(from.cash - offer.offerCash + offer.requestCash)} ·{' '}
                  {to.name} {money(to.cash - offer.requestCash + offer.offerCash)}
                </strong>
              </div>
              <div className="trade-impact-note">
                接受后交易会立即生效。同组有建筑的城市不能交易，最终以服务端规则校验为准。
              </div>
            </div>

            <div className="trade-confirm-actions">
              <button className="btn ghost" onClick={() => respond(false)}>
                拒绝交易
              </button>
              <button className="btn primary" onClick={() => respond(true)}>
                接受交易
              </button>
            </div>
            </div>
            <aside className="trade-board-aside">
              <MiniBoard
                state={state}
                highlight={highlight}
                title="交易地图"
                caption={`前两字 = 城市 · 青边 = ${from.name} 给出 · 红边 = ${to.name} 收进 · 底色 = 归属`}
              />
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}
