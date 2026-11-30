import { useEffect, useMemo, useState } from 'react'
import {
  BANK_DIVIDEND_RATE,
  BOARD,
  GROUP_INFO,
  houseInvestment,
} from '../game/board'
import { bankPolicyById } from '../game/bank'
import type { Action, GameState } from '../game/types'

interface Props {
  state: GameState
  dispatch: (action: Action) => void
  canAct?: boolean
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function BankPanel({ state, dispatch, canAct = true }: Props) {
  const bank = state.bank
  const land = bank?.land ?? []
  const [selectedId, setSelectedId] = useState<number | null>(land[0] ?? null)
  const [price, setPrice] = useState(() => {
    const tile = land[0] !== undefined ? BOARD[land[0]] : null
    return tile ? Math.round((tile.price ?? 0) * 0.7) : 0
  })

  useEffect(() => {
    if (selectedId === null || !land.includes(selectedId)) {
      setSelectedId(land[0] ?? null)
    }
  }, [land, selectedId])

  const selectedTile = selectedId !== null ? BOARD[selectedId] : null
  const suggested = selectedTile ? Math.round((selectedTile.price ?? 0) * 0.7) : 0

  const teamValue = useMemo(
    () =>
      state.players.reduce((sum, player) => {
        if (player.bankrupt) return sum
        return (
          sum +
          BOARD.reduce((tileSum, tile) => {
            if (tile.type !== 'property' || state.ownership[tile.id] !== player.id) {
              return tileSum
            }
            if (state.mortgaged[tile.id]) return tileSum
            return (
              tileSum +
              (tile.price ?? 0) +
              houseInvestment(tile, state.houses[tile.id] ?? 0)
            )
          }, 0)
        )
      }, 0),
    [state],
  )
  const projectedDividend = Math.round(teamValue * BANK_DIVIDEND_RATE)
  const policy = bank?.policyCard ? bankPolicyById(bank.policyCard) : null
  const activeEffects: string[] = []
  if (bank?.buildFrozenRound === state.round) activeEffects.push('冻结建设')
  if (bank?.dividendHalfRound === state.round) activeEffects.push('托管收益减半')
  if (bank?.tollBoostRound === state.round) activeEffects.push('过路费 +50%')

  useEffect(() => {
    if (!selectedTile) return
    setPrice(Math.round((selectedTile.price ?? 0) * 0.7))
  }, [selectedTile])

  if (!bank) return null

  const choosePreset = (ratio: number) => {
    if (!selectedTile) return
    setPrice(Math.max(1, Math.round((selectedTile.price ?? 0) * ratio)))
  }

  const offer = () => {
    if (selectedId === null || price <= 0) return
    dispatch({ type: 'BANK_OFFER', tileId: selectedId, price })
  }

  return (
    <div
      className="manager-overlay bank-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="银行阶段"
    >
      <div className="manager-panel bank-panel">
        <header className="manager-head bank-head">
          <div>
            <span className="side-kicker">BANK CRISIS · BANK PHASE</span>
            <h2>{bank.name} 的银行阶段</h2>
            <p className="manager-sub">
              第 {state.round} 回合 · 金库 {money(bank.reserve)} · 银行地产{' '}
              {bank.land.length} 处
            </p>
          </div>
          <span className="bank-seal" aria-hidden>
            BANK
          </span>
        </header>

        <div className="manager-body bank-body">
          <div className="bank-metrics">
            <div>
              <span>银行金库</span>
              <strong>{money(bank.reserve)}</strong>
            </div>
            <div>
              <span>团队地产价值</span>
              <strong>{money(teamValue)}</strong>
            </div>
            <div>
              <span>预计托管收益</span>
              <strong>−{money(projectedDividend)}</strong>
            </div>
            <div>
              <span>上轮实际支付</span>
              <strong>−{money(bank.lastDividend)}</strong>
            </div>
          </div>

          {activeEffects.length > 0 && (
            <div className="bank-active-effects">
              本轮生效：{activeEffects.join(' · ')}
            </div>
          )}

          {policy && (
            <div className="bank-policy">
              <div className="bank-policy-main">
                <span className="side-kicker">POLICY CARD · {policy.en}</span>
                <h3>{policy.name}</h3>
                <p>{policy.text}</p>
              </div>
              <div className="bank-policy-actions">
                <button
                  className="btn ghost sm"
                  disabled={!canAct}
                  onClick={() => dispatch({ type: 'BANK_SKIP_POLICY' })}
                >
                  跳过
                </button>
                <button
                  className="btn primary sm"
                  disabled={!canAct}
                  onClick={() => dispatch({ type: 'BANK_PLAY_POLICY' })}
                >
                  打出政策
                </button>
              </div>
            </div>
          )}

          <p className="manager-tip bank-tip">
            选择一块银行地产挂牌。团队可以按挂牌价买下；如果没人买，土地继续归银行，
            团队踩到时仍要支付过路费。每回合最多挂牌一块。
          </p>

          <div className="bank-offer-layout">
            <div className="bank-land-list">
              {land.length === 0 && (
                <div className="manager-empty">
                  银行地产已全部售出，本轮只能跳过挂牌。
                </div>
              )}
              {land.map((tileId) => {
                const tile = BOARD[tileId]
                const group = tile.group ? GROUP_INFO[tile.group] : null
                return (
                  <button
                    key={tileId}
                    className={`bank-land-row ${selectedId === tileId ? 'is-on' : ''}`}
                    onClick={() => setSelectedId(tileId)}
                    disabled={!canAct}
                  >
                    <span
                      className="bank-land-dot"
                      style={{ background: group?.color ?? '#8792ad' }}
                    />
                    <span className="bank-land-name">{tile.name}</span>
                    <span className="bank-land-meta">
                      {group?.name ?? '世界城市'} · 标价 {money(tile.price ?? 0)}
                    </span>
                  </button>
                )
              })}
            </div>

            <aside className="bank-offer-card">
              <span className="side-kicker">LAND OFFER</span>
              {selectedTile ? (
                <>
                  <h3>{selectedTile.name}</h3>
                  <p>
                    {selectedTile.group ? GROUP_INFO[selectedTile.group].name : '世界城市'} ·
                    标价 {money(selectedTile.price ?? 0)}
                  </p>
                  <label className="bank-price-field">
                    挂牌价
                    <input
                      type="number"
                      min={1}
                      value={price}
                      disabled={!canAct}
                      onChange={(event) =>
                        setPrice(Math.max(1, Math.floor(Number(event.target.value) || 0)))
                      }
                    />
                  </label>
                  <div className="bank-price-presets">
                    <button disabled={!canAct} onClick={() => choosePreset(0.5)}>
                      50%
                    </button>
                    <button disabled={!canAct} onClick={() => choosePreset(0.7)}>
                      70%
                    </button>
                    <button disabled={!canAct} onClick={() => choosePreset(1)}>
                      100%
                    </button>
                  </div>
                  <p className="bank-offer-note">
                    建议价 {money(suggested)}。定价太高可能无人购买；定价太低会让团队快速累积托管收益。
                  </p>
                </>
              ) : (
                <p className="manager-empty">暂无可挂牌地产。</p>
              )}
            </aside>
          </div>
        </div>

        <footer className="manager-foot bank-foot">
          <span>挂牌后，三位富翁依次行动；本轮结束银行支付地产托管收益。</span>
          <div className="bank-foot-actions">
            <button
              className="btn ghost sm"
              disabled={!canAct}
              onClick={() => dispatch({ type: 'BANK_SKIP_OFFER' })}
            >
              本轮不挂牌
            </button>
            <button
              className="btn primary sm"
              disabled={!canAct || selectedId === null || price <= 0}
              onClick={offer}
            >
              挂牌并开始回合
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
