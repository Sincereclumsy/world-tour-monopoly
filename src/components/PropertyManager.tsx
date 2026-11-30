import {
  BOARD,
  GROUP_INFO,
  GROUP_ORDER,
  GROUP_TILES,
  HOTEL_LEVEL,
  HOUSE_COST_MULTIPLIER,
  baseRent,
  buildCost,
  mortgageValue,
  sellHouseValue,
} from '../game/board'
import type { Action, GameState, Player } from '../game/types'
import type { ToastInput } from './Toast'
import { VillaIcon } from './VillaIcon'

interface Props {
  state: GameState
  player: Player
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
  onClose: () => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function PropertyManager({ state, player, dispatch, onNotify, onClose }: Props) {
  const partnerId = state.cooperation
    ? state.cooperation.memberIds.find((id) => id !== player.id)
    : undefined
  const partner = partnerId !== undefined ? state.players[partnerId] : null

  const groups = GROUP_ORDER.map((groupId) => {
    const tiles = GROUP_TILES[groupId]
    const myCount = tiles.filter((id) => state.ownership[id] === player.id).length
    const partnerCount = partner
      ? tiles.filter((id) => state.ownership[id] === partner.id).length
      : 0
    const teamCount = tiles.filter((id) => state.ownership[id] !== null).length
    const combinedComplete =
      state.mode === 'bank'
        ? teamCount === tiles.length
        : myCount + partnerCount === tiles.length

    return {
      id: groupId,
      info: GROUP_INFO[groupId],
      tiles,
      myCount,
      partnerCount,
      teamCount,
      combinedComplete,
      ownTiles: tiles
        .filter((id) => state.ownership[id] === player.id)
        .map((id) => BOARD[id]),
      partnerTiles:
        partner && combinedComplete
          ? tiles
              .filter((id) => state.ownership[id] === partner.id)
              .map((id) => BOARD[id])
          : [],
    }
  }).filter(
    (group) =>
      group.myCount > 0 || (group.combinedComplete && group.partnerCount > 0),
  )

  const notify = (toast: ToastInput) => onNotify(toast)

  return (
    <div className="manager-overlay" role="dialog" aria-modal="true" aria-label="资产管理">
      <div className="manager-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">ASSET MANAGEMENT</span>
            <h2>资产管理</h2>
            <p className="manager-sub">
              {player.name} · 现金 {money(player.cash)}
              {partner ? ` · 联合阵线：${partner.name}` : ''}
            </p>
          </div>
          <button className="btn ghost sm" onClick={onClose}>
            关闭
          </button>
        </header>

        <div className="manager-body">
          <p className="manager-tip">
            集齐同国全部城市后可建造。同组房屋需要均衡建造；抵押前必须清空同组建筑。
            建房成本随栋数递增，第 1–5 栋分别为基础价的 {HOUSE_COST_MULTIPLIER.join(' / ')} 倍。
            {state.mode === 'bank'
              ? ' 银行危机模式下，三位富翁的城市合并计算集齐；建筑费用付给银行。'
              : ' 联合阵线期间，两人的城市可以合并计算集齐；为盟友城市代建只支付 85% 费用。'}
          </p>

          {groups.length === 0 && (
            <div className="manager-empty">
              还没有地产。先掷骰子买下城市，再回来建设吧。
            </div>
          )}

          {groups.map((group) => {
            const rowTiles = [...group.ownTiles, ...group.partnerTiles]
            const levels = group.tiles.map((id) => state.houses[id] ?? 0)
            const maxLevel = Math.max(...levels)
            const minLevel = Math.min(...levels)
            const anyMortgaged = group.tiles.some((id) => state.mortgaged[id])
            const hasBuildings = levels.some((count) => count > 0)

            return (
              <section className="manager-group" key={group.id}>
                <div className="manager-group-head">
                  <span className="manager-dot" style={{ background: group.info.color }} />
                  <span className="manager-group-name">{group.info.name}</span>
                  <span className="manager-group-progress">
                    {state.mode === 'bank'
                      ? `${group.teamCount}/${group.tiles.length} 城`
                      : `${group.myCount + group.partnerCount}/${group.tiles.length} 城`}
                    {partner && group.partnerCount > 0 ? ` · 盟友 ${group.partnerCount}` : ''}
                    {group.combinedComplete
                      ? state.mode === 'bank'
                        ? ' · 团队集齐'
                        : ' · 联合集齐'
                      : ''}
                  </span>
                </div>

                {rowTiles.map((tile) => {
                  const level = state.houses[tile.id] ?? 0
                  const ownerId = state.ownership[tile.id]
                  const partnerOwned = partner !== null && ownerId === partner.id
                  const mortgaged = state.mortgaged[tile.id]

                  const cost = buildCost(tile, partnerOwned, level)
                  const sellValue = sellHouseValue(tile, level)
                  const mortValue = mortgageValue(tile)
                  const redeemCost = Math.ceil(mortValue * 1.1)

                  const blocked = (state.blockedTiles[tile.id] ?? 0) > state.round
                  const buildFrozen =
                    state.mode === 'bank' &&
                    state.bank?.buildFrozenRound === state.round
                  const canBuild =
                    group.combinedComplete &&
                    !anyMortgaged &&
                    !blocked &&
                    !buildFrozen &&
                    level < HOTEL_LEVEL &&
                    level <= minLevel &&
                    player.cash >= cost
                  const canSell = !partnerOwned && level > 0 && level >= maxLevel
                  const canMortgage = !partnerOwned && !mortgaged && !hasBuildings
                  const canRedeem =
                    !partnerOwned && mortgaged && player.cash >= redeemCost

                  let buildReason = ''
                  if (!group.combinedComplete) buildReason = '需集齐同国城市'
                  else if (buildFrozen) buildReason = '银行冻结建设中'
                  else if (blocked) buildReason = '城市封锁中'
                  else if (anyMortgaged) buildReason = '同组有抵押地产'
                  else if (level >= HOTEL_LEVEL) buildReason = '已建满旅馆'
                  else if (level > minLevel) buildReason = '需先均衡同组房屋'
                  else if (player.cash < cost) buildReason = '现金不足'

                  const buildLabel =
                    level === HOTEL_LEVEL - 1
                      ? `${partnerOwned ? '代建旅馆' : '建旅馆'} ${money(cost)}`
                      : level === 3
                        ? `${partnerOwned ? '代建别墅' : '建别墅'} ${money(cost)}`
                        : `${partnerOwned ? '代建' : '建'}第 ${level + 1} 栋 ${money(cost)}`

                  return (
                    <div
                      className={`manager-row ${partnerOwned ? 'is-partner-owned' : ''}`}
                      key={tile.id}
                    >
                      <div className="manager-row-main">
                        <div className="manager-title">
                          <span>{tile.name}</span>
                          <span className="manager-en">{tile.en}</span>
                          {partnerOwned && (
                            <span className="manager-partner-tag">盟友城市</span>
                          )}
                          {mortgaged && <span className="mortgage-tag inline">抵押</span>}
                          {blocked && <span className="mortgage-tag inline">封锁</span>}
                        </div>
                        <div className="manager-meta">
                          售价 {money(tile.price ?? 0)} · 基础租金 {money(baseRent(tile))}
                        </div>
                        <div className="manager-buildings">
                          {level === HOTEL_LEVEL ? (
                            <i className="hotel" />
                          ) : level === 4 ? (
                            <VillaIcon />
                          ) : (
                            Array.from({ length: level }, (_, index) => (
                              <i className="house" key={index} />
                            ))
                          )}
                          <span>
                            {level === HOTEL_LEVEL
                              ? '旅馆'
                              : level === 4
                                ? '4/5 栋房屋 · 别墅'
                                : level > 0
                                  ? `${level}/5 栋房屋`
                                  : '空地'}
                          </span>
                        </div>
                      </div>

                      <div className="manager-actions">
                        <button
                          className="btn primary sm"
                          disabled={!canBuild}
                          title={buildReason || '建造房屋'}
                          onClick={() => {
                            notify({
                              kicker: partnerOwned
                                ? `COALITION BUILD · P${player.id + 1} → P${partner!.id + 1}`
                                : `BUILD CONFIRMED · P${player.id + 1}`,
                              title: partnerOwned
                                ? `代 ${partner!.name} 建造 ${tile.name}`
                                : `${tile.name} · ${
                                    level + 1 === HOTEL_LEVEL
                                      ? '旅馆'
                                      : level + 1 === 4
                                        ? '别墅'
                                        : `${level + 1} 栋房屋`
                                  }`,
                              detail: partnerOwned
                                ? `支付 ${money(cost)} · 联合代建 85%`
                                : `支付 ${money(cost)}`,
                              color: GROUP_INFO[tile.group!].color,
                            })
                            dispatch({ type: 'BUILD', tileId: tile.id })
                            onClose()
                          }}
                        >
                          {level >= HOTEL_LEVEL ? '已建满' : buildLabel}
                        </button>

                        {!partnerOwned && (
                          <button
                            className="btn ghost sm"
                            disabled={!canSell}
                            onClick={() => {
                              notify({
                                kicker: `BUILDING SOLD · P${player.id + 1}`,
                                title: `${tile.name} · 卖出 1 处建筑`,
                                detail: `获得 ${money(sellValue)}`,
                                color: GROUP_INFO[tile.group!].color,
                              })
                              dispatch({ type: 'SELL_HOUSE', tileId: tile.id })
                              onClose()
                            }}
                          >
                            卖房 +{money(sellValue)}
                          </button>
                        )}

                        {!partnerOwned &&
                          (mortgaged ? (
                            <button
                              className="btn ghost sm"
                              disabled={!canRedeem}
                              onClick={() => {
                                notify({
                                  kicker: `REDEEMED · P${player.id + 1}`,
                                  title: `${tile.name} 已赎回`,
                                  detail: `支付 ${money(redeemCost)}`,
                                  color: player.color,
                                })
                                dispatch({ type: 'UNMORTGAGE', tileId: tile.id })
                                onClose()
                              }}
                            >
                              赎回 -{money(redeemCost)}
                            </button>
                          ) : (
                            <button
                              className="btn ghost sm"
                              disabled={!canMortgage}
                              title={hasBuildings ? '需先清空同组建筑' : '抵押地产'}
                              onClick={() => {
                                notify({
                                  kicker: `MORTGAGE · P${player.id + 1}`,
                                  title: `${tile.name} 已抵押`,
                                  detail: `获得 ${money(mortValue)}`,
                                  color: player.color,
                                })
                                dispatch({ type: 'MORTGAGE', tileId: tile.id })
                                onClose()
                              }}
                            >
                              抵押 +{money(mortValue)}
                            </button>
                          ))}
                      </div>

                      {buildReason && <div className="manager-note">{buildReason}</div>}
                    </div>
                  )
                })}
              </section>
            )
          })}
        </div>

        <footer className="manager-foot">
          <span>建造和抵押仅在掷骰前进行</span>
          <button className="btn primary sm" onClick={onClose}>
            完成管理
          </button>
        </footer>
      </div>
    </div>
  )
}
