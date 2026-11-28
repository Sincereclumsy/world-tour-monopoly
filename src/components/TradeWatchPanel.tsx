import { BOARD } from '../game/board'
import type { GameState } from '../game/types'
import type { TradeOffer } from '../online/types'
import { MiniBoard } from './MiniBoard'

interface Props {
  state: GameState
  offer: TradeOffer
  localPlayerId?: number | null
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

function summarize(
  cash: number,
  tiles: number[],
  travelPasses = 0,
  jailCards = 0,
) {
  const names = tiles.map((id) => BOARD[id]?.name).filter(Boolean)
  if (cash > 0) names.push(money(cash))
  if (travelPasses > 0) names.push(`免费旅游卡×${travelPasses}`)
  if (jailCards > 0) names.push(`出狱卡×${jailCards}`)
  return names.length > 0 ? names.join(' + ') : '无'
}

export function TradeWatchPanel({ state, offer, localPlayerId = null }: Props) {
  const from = state.players[offer.fromId]
  const to = state.players[offer.toId]
  if (!from || !to) return null

  const highlight: Record<number, string> = {}
  for (const id of offer.offerTiles) highlight[id] = '#2F7A76'
  for (const id of offer.requestTiles) highlight[id] = '#D95D4E'

  const isProposer = localPlayerId === offer.fromId
  const message = isProposer
    ? `等待 ${to.name} 接受或拒绝这笔交易…`
    : `${from.name} 与 ${to.name} 正在交易，等待 ${to.name} 回应。`

  return (
    <div
      className="manager-overlay trade-overlay trade-watch-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="交易进行中"
    >
      <div className="manager-panel trade-panel trade-watch-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">LIVE TRADE ROOM</span>
            <h2>交易进行中</h2>
            <p className="manager-sub">{message}</p>
          </div>
          <span className="trade-watch-live">LIVE</span>
        </header>

        <div className="manager-body trade-watch-body">
          <div className="trade-watch-main">
            <div className="trade-watch-pair">
              <span
                className="trade-watch-avatar"
                style={{ background: from.color }}
                aria-hidden
              >
                {from.name.slice(0, 1)}
              </span>
              <strong>{from.name}</strong>
              <i>⇄</i>
              <span
                className="trade-watch-avatar"
                style={{ background: to.color }}
                aria-hidden
              >
                {to.name.slice(0, 1)}
              </span>
              <strong>{to.name}</strong>
            </div>

            <div className="trade-summary">
              <div>
                <span>{from.name} 给出</span>
                <strong>
                  {summarize(
                    offer.offerCash,
                    offer.offerTiles,
                    offer.offerTravelPasses,
                    offer.offerJailCards,
                  )}
                </strong>
              </div>
              <div>
                <span>{to.name} 给出</span>
                <strong>
                  {summarize(
                    offer.requestCash,
                    offer.requestTiles,
                    offer.requestTravelPasses,
                    offer.requestJailCards,
                  )}
                </strong>
              </div>
            </div>

            <div className="trade-impact">
              <div className="trade-impact-row">
                <span>交易后现金</span>
                <strong>
                  {from.name} {money(from.cash - offer.offerCash + offer.requestCash)}{' '}
                  · {to.name} {money(to.cash - offer.requestCash + offer.offerCash)}
                </strong>
              </div>
              <div className="trade-impact-note">
                交易结果会写入右侧信息栏。你正在观看本笔交易，不会参与确认。
              </div>
            </div>
          </div>

          <aside className="trade-watch-map">
            <MiniBoard
              state={state}
              highlight={highlight}
              title="交易地图"
              caption="前两字 = 城市 · 青边 = 发起方给出 · 红边 = 对方收进 · 底色 = 归属"
            />
          </aside>
        </div>
      </div>
    </div>
  )
}
