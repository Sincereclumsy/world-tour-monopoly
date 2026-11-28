import { useState } from 'react'
import {
  BOARD,
  GROUP_TILES,
  mortgageValue,
  sellHouseValue,
} from '../game/board'
import type { Action, GameState, TileDef } from '../game/types'

interface Props {
  state: GameState
  dispatch: (action: Action) => void
  online?: boolean
  localPlayerId?: number | null
  onOpenTrade: () => void
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

export function DebtDialog({
  state,
  dispatch,
  online = false,
  localPlayerId = null,
  onOpenTrade,
}: Props) {
  const pending = state.pending
  const [confirmBankrupt, setConfirmBankrupt] = useState(false)
  if (pending?.type !== 'deficit') return null

  const debtor = state.players[pending.debtorId]
  if (!debtor) return null

  const canAct = !online || localPlayerId === pending.debtorId
  const shortfall = Math.max(0, -debtor.cash)
  const settled = debtor.cash >= 0
  const owned = BOARD.filter(
    (tile) =>
      tile.type === 'property' && state.ownership[tile.id] === debtor.id,
  )
  const others = state.players.filter(
    (player) => !player.bankrupt && player.id !== debtor.id,
  )

  const groupHasBuildings = (tile: TileDef) =>
    Boolean(
      tile.group &&
        GROUP_TILES[tile.group].some((id) => (state.houses[id] ?? 0) > 0),
    )

  return (
    <div
      className="manager-overlay deficit-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="现金不足，调度资产"
    >
      <div className="manager-panel deficit-panel">
        <header className="manager-head deficit-head">
          <div>
            <span className="side-kicker">CASH CALL // FUNDING DESK</span>
            <h2>现金不足</h2>
            <p className="manager-sub">
              {debtor.name} 需要{pending.reason} {money(pending.amount)}
            </p>
          </div>
          <span className="deficit-avatar" style={{ background: debtor.color }} aria-hidden>
            {debtor.name.slice(0, 1)}
          </span>
        </header>

        <div className="manager-body deficit-body">
          <div className="deficit-summary">
            <div>
              <span>应付</span>
              <strong>{money(pending.amount)}</strong>
            </div>
            <div>
              <span>当前现金</span>
              <strong className={debtor.cash < 0 ? 'is-negative' : ''}>
                {money(debtor.cash)}
              </strong>
            </div>
            <div>
              <span>{settled ? '已补足' : '还需补足'}</span>
              <strong className={settled ? 'is-ok' : 'is-negative'}>
                {settled ? '可以支付' : money(shortfall)}
              </strong>
            </div>
          </div>

          <p className="deficit-tip">
            现金已经变成负数。现在由你决定处置哪些资产：抵押给银行、卖出建筑，或与玩家交易。
            <b> 系统不会自动抵押或卖房 </b>，现金补回 0 以上后，确认支付才会把钱付给债权方并继续游戏。
          </p>

          {canAct ? (
            <>
              <div className="deficit-section-head">
                <span>可处置资产</span>
                <span>{owned.length} 处地产</span>
              </div>
              <div className="deficit-list">
                {owned.length === 0 && (
                  <p className="deficit-empty">没有可处置的地产。</p>
                )}
                {owned.map((tile) => {
                  const level = state.houses[tile.id] ?? 0
                  const mortgaged = state.mortgaged[tile.id]
                  const blockedByBuildings = groupHasBuildings(tile)
                  const maxLevel = tile.group
                    ? Math.max(...GROUP_TILES[tile.group].map((id) => state.houses[id] ?? 0))
                    : 0
                  const canSell = level > 0 && level >= maxLevel
                  const canMortgage = !mortgaged && !blockedByBuildings

                  return (
                    <div className="deficit-row" key={tile.id}>
                      <div className="deficit-tile">
                        <strong>{tile.name}</strong>
                        <span>
                          {mortgaged
                            ? '已抵押'
                            : level > 0
                              ? `${level === 5 ? '旅馆' : `${level} 栋房屋`}`
                              : '空地'}
                          {blockedByBuildings && !mortgaged
                            ? ' · 同组有建筑，需先卖房'
                            : ''}
                        </span>
                      </div>
                      <div className="deficit-row-actions">
                        {!mortgaged && (
                          <button
                            className="btn ghost sm"
                            disabled={!canMortgage}
                            onClick={() =>
                              dispatch({ type: 'MORTGAGE', tileId: tile.id })
                            }
                          >
                            抵押 +{money(mortgageValue(tile))}
                          </button>
                        )}
                        {level > 0 && (
                          <button
                            className="btn ghost sm"
                            disabled={!canSell}
                            onClick={() =>
                              dispatch({ type: 'SELL_HOUSE', tileId: tile.id })
                            }
                          >
                            卖 1 栋 +{money(sellHouseValue(tile, level))}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="deficit-trade-row">
                <div>
                  <strong>不想抵押？</strong>
                  <span>可以和其他玩家谈一笔交易，换取现金。</span>
                </div>
                <button
                  className="btn ghost"
                  onClick={onOpenTrade}
                  disabled={others.length === 0}
                >
                  与玩家交易
                </button>
              </div>
            </>
          ) : (
            <p className="online-card-wait">
              等待 {debtor.name} 调度资产。完成后才会继续游戏。
            </p>
          )}
        </div>

        <footer className="manager-foot deficit-foot">
          <span>
            {settled
              ? '现金已补回 0 以上，确认后完成支付'
              : `还差 ${money(shortfall)}，暂时不能继续`}
          </span>
          <div className="deficit-foot-actions">
            {canAct && (
              <button
                className="btn ghost"
                onClick={() => {
                  if (confirmBankrupt) {
                    dispatch({ type: 'DECLARE_BANKRUPTCY' })
                  } else {
                    setConfirmBankrupt(true)
                  }
                }}
              >
                {confirmBankrupt ? '确认宣告破产' : '宣告破产'}
              </button>
            )}
            {canAct && (
              <button
                className="btn primary"
                disabled={!settled}
                onClick={() => dispatch({ type: 'SETTLE_DEFICIT' })}
              >
                确认支付并继续
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}
