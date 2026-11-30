import type { CSSProperties } from 'react'
import {
  BANK_LAND_TOLL_MIN,
  BANK_LAND_TOLL_RATE,
  BOARD,
  COOPERATION_RENT_MULTIPLIER,
  GO_SALARY,
  GROUP_INFO,
  GROUP_TILES,
  HOTEL_LEVEL,
  HOUSE_RENT_MULTIPLIER,
  INCOME_TAX_PERCENT,
  RENT_MULTIPLIER,
  RENT_REDUCTION,
  TRAVEL_COST,
  VAT_CAP,
  VAT_START,
  VAT_STEP,
} from '../game/board'
import type { GameState } from '../game/types'

interface Props {
  state: GameState
  tileId: number
  style: CSSProperties
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

export function TilePreview({ state, tileId, style }: Props) {
  const tile = BOARD[tileId]
  if (!tile) return null

  const ownerId = state.ownership[tile.id]
  const owner =
    ownerId != null && !state.players[ownerId]?.bankrupt
      ? state.players[ownerId]
      : null
  const bankOwned = Boolean(state.bank?.land.includes(tile.id))
  const baseBankToll = Math.max(
    BANK_LAND_TOLL_MIN,
    Math.round((tile.price ?? 0) * BANK_LAND_TOLL_RATE),
  )
  const bankToll =
    state.bank?.tollBoostRound === state.round
      ? Math.round(baseBankToll * 1.5)
      : baseBankToll
  const bankOfferPrice =
    state.bank?.offerTileId === tile.id ? state.bank.offerPrice : null
  const group = tile.group ? GROUP_INFO[tile.group] : null
  const houses = state.houses[tile.id] ?? 0
  const mortgaged = Boolean(state.mortgaged[tile.id])
  const partnerId = owner
    ? state.cooperation?.memberIds.find((id) => id !== owner.id) ?? null
    : null
  const groupComplete =
    Boolean(tile.group && owner) &&
    GROUP_TILES[tile.group!].every(
      (id) =>
        state.ownership[id] === owner!.id ||
        (partnerId !== null && state.ownership[id] === partnerId),
    )

  let baseRentValue = tile.rent ?? 0
  if (houses > 0) {
    baseRentValue *= HOUSE_RENT_MULTIPLIER[houses] ?? 1
  } else if (groupComplete) {
    baseRentValue *= 2
  }
  baseRentValue = Math.max(
    0,
    Math.round(baseRentValue * RENT_MULTIPLIER) - RENT_REDUCTION,
  )

  const ownerInCoalition = Boolean(
    owner && state.cooperation?.memberIds.includes(owner.id),
  )
  const allyRent = Math.round(baseRentValue * 0.5)
  const externalRent = Math.round(baseRentValue * COOPERATION_RENT_MULTIPLIER)
  const blocked = (state.blockedTiles[tile.id] ?? 0) > state.round
  const hasRentShare = Boolean(
    owner &&
      tile.group &&
      groupComplete &&
      state.rentShares[tile.group]?.ownerId === owner.id,
  )

  const specialText =
    tile.type === 'go'
      ? `经过领取 ${money(GO_SALARY)}`
      : tile.type === 'travel'
        ? `${money(TRAVEL_COST)} 自选目的地`
        : tile.type === 'gotojail'
          ? '前往监狱'
          : tile.type === 'jail'
            ? '路过探监 · 可保释'
            : tile.type === 'bonus'
              ? `领取 ${money(tile.amount ?? 0)} 津贴`
              : tile.type === 'tax'
                ? tile.taxMode === 'percent'
                  ? `缴纳当前现金的 ${tile.taxPercent ?? INCOME_TAX_PERCENT}%`
                  : `缴纳 ${money(state.vatAmount ?? VAT_START)} · 每次 +${money(VAT_STEP)}，上限 ${money(VAT_CAP)}`
                : tile.type === 'chance' || tile.type === 'chest'
                ? '抽取一张卡牌'
                : '特殊格子'

  return (
    <div className="tile-preview" style={style} role="status">
      <div
        className="tile-preview-band"
        style={{ background: group?.color ?? '#b08d57' }}
      />
      <div className="tile-preview-head">
        <div>
          <span>{group?.name ?? 'WORLD TOUR'}</span>
          <strong>{tile.name}</strong>
        </div>
        {tile.en && <i>{tile.en}</i>}
      </div>

      {tile.type === 'property' ? (
        bankOwned ? (
          <>
            <div className="tile-preview-row">
              <span>地产归属</span>
              <b style={{ color: state.bank?.color }}>{state.bank?.name ?? '银行'}</b>
            </div>
            <div className="tile-preview-row">
              <span>过路费</span>
              <b>{money(bankToll)}</b>
            </div>
            <div className="tile-preview-row">
              <span>买地价</span>
              <b>{money(bankOfferPrice ?? tile.price ?? 0)}</b>
            </div>
            <div className="tile-preview-meta">
              银行地产 · 团队可买下停止过路费
              {bankOfferPrice !== null ? ' · 本轮挂牌中' : ''}
              {blocked ? ' · 封锁中' : ''}
            </div>
          </>
        ) : (
          <>
            <div className="tile-preview-row">
              <span>购地价</span>
              <b>{money(tile.price ?? 0)}</b>
            </div>
            <div className="tile-preview-row">
              <span>地产归属</span>
              <b className={owner ? 'is-owned' : ''} style={owner ? { color: owner.color } : undefined}>
                {owner ? `${owner.name} · P${owner.id + 1}` : '未售出'}
              </b>
            </div>
            <div className="tile-preview-row">
              <span>
                {!owner ? '基础租金' : ownerInCoalition ? '标准租金' : '当前租金'}
              </span>
              <b>{mortgaged ? '抵押中 · 不收租' : money(baseRentValue)}</b>
            </div>
            {ownerInCoalition && !mortgaged && (
              <div className="tile-preview-coop">
                联合阵线：盟友 {money(allyRent)} · 对外 {money(externalRent)}
              </div>
            )}
            <div className="tile-preview-meta">
              {houses === HOTEL_LEVEL
                ? '旅馆'
                : houses === 4
                  ? '4 栋房屋 · 别墅'
                  : houses > 0
                    ? `${houses} 栋房屋`
                    : groupComplete
                      ? '集齐同国 · 租金翻倍'
                      : '未集齐同国'}
              {hasRentShare ? ' · 含垄断分红' : ''}
              {blocked ? ' · 封锁中' : ''}
            </div>
          </>
        )
      ) : (
        <>
          <div className="tile-preview-row">
            <span>格子类型</span>
            <b>{specialText}</b>
          </div>
          <div className="tile-preview-meta">不可购买</div>
        </>
      )}
    </div>
  )
}
