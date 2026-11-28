import {
  BOARD,
  FORCED_BUY_COMPENSATION_PERCENT,
  FORCED_BUY_LIMIT,
  FORCED_BUY_MULTIPLIERS,
  GROUP_INFO,
  forcedBuyMultiplier,
  forcedBuyPrice,
  propertyCurrentValue,
} from '../game/board'
import type { Action, GameState, Player, TileDef } from '../game/types'
import type { ToastInput } from './Toast'

interface Props {
  state: GameState
  player: Player
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
  onClose: () => void
}

const money = (value: number) => `$${value.toLocaleString('en-US')}`

export function AcquirePanel({ state, player, dispatch, onNotify, onClose }: Props) {
  const used = player.forcedBuysUsed
  const remaining = Math.max(0, FORCED_BUY_LIMIT - used)
  const multiplier = forcedBuyMultiplier(used)

  const opponents = state.players
    .filter((candidate) => candidate.id !== player.id && !candidate.bankrupt)
    .map((candidate) => ({
      player: candidate,
      tiles: BOARD.filter(
        (tile) => tile.type === 'property' && state.ownership[tile.id] === candidate.id,
      ),
    }))
    .filter((entry) => entry.tiles.length > 0)

  const forceBuy = (tile: TileDef, owner: Player) => {
    if (tile.type !== 'property' || !tile.group) return
    if (remaining <= 0) return
    const houses = state.houses[tile.id] ?? 0
    const price = forcedBuyPrice(tile, player.forcedBuysUsed, houses)
    if (player.cash < price) return
    const compensation = Math.floor((price * FORCED_BUY_COMPENSATION_PERCENT) / 100)

    onNotify({
      kicker: `FORCED ACQUISITION · P${player.id + 1}`,
      title: `${player.name} 强制收购 ${tile.name}`,
      detail: `${multiplier} 倍当前价值 · 支付 ${money(price)} · ${owner.name} 获得 ${money(compensation)} 补偿`,
      color: player.color,
    })
    dispatch({ type: 'FORCE_BUY', tileId: tile.id })
    onClose()
  }

  return (
    <div className="manager-overlay acquire-overlay" role="dialog" aria-modal="true" aria-label="强制收购">
      <div className="manager-panel acquire-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">HOSTILE ACQUISITION</span>
            <h2>强制收购</h2>
            <p className="manager-sub">
              {player.name} · 现金 {money(player.cash)}
            </p>
          </div>
          <button className="btn ghost sm" onClick={onClose}>
            关闭
          </button>
        </header>

        <div className="manager-body">
          <p className="manager-tip acquire-warning">
            每人每局最多强制收购 {FORCED_BUY_LIMIT} 次，价格分别为{' '}
            {FORCED_BUY_MULTIPLIERS.join(' / ')} 倍当前价值（地价 + 建筑投入）；
            支付金额的 {FORCED_BUY_COMPENSATION_PERCENT}% 补偿给被收购玩家，其余归银行。
            对方无法拒绝，建筑与抵押状态随地产转移，且不触发垄断分红或免租保护。
          </p>

          <div className="acquire-usage">
            <span>
              本局已使用 {used} / {FORCED_BUY_LIMIT} 次
            </span>
            <strong>
              {remaining > 0 ? `下一次 ${multiplier} 倍当前价值` : '强制收购次数已用尽'}
            </strong>
          </div>

          {remaining === 0 && (
            <div className="manager-empty">你本局的强制收购次数已经用尽。</div>
          )}

          {opponents.length === 0 && (
            <div className="manager-empty">对手还没有地产，暂时没有可收购目标。</div>
          )}

          {opponents.map(({ player: owner, tiles }) => (
            <section className="acquire-owner" key={owner.id}>
              <div className="acquire-owner-head">
                <span
                  className="turn-dot"
                  style={{ background: owner.color, boxShadow: `0 0 10px ${owner.color}` }}
                />
                <span className="acquire-owner-name">
                  {owner.name}
                  <i className="player-index">P{owner.id + 1}</i>
                </span>
                <span className="acquire-owner-cash">{money(owner.cash)}</span>
              </div>

              {tiles.map((tile) => {
                const group = tile.group ? GROUP_INFO[tile.group] : null
                const houses = state.houses[tile.id] ?? 0
                const currentValue = propertyCurrentValue(tile, houses)
                const price = forcedBuyPrice(tile, used, houses)
                const compensation = Math.floor(
                  (price * FORCED_BUY_COMPENSATION_PERCENT) / 100,
                )
                const bankCut = price - compensation
                const mortgaged = state.mortgaged[tile.id]
                const blocked = (state.blockedTiles[tile.id] ?? 0) > state.round
                const affordable =
                  remaining > 0 && player.cash >= price && !blocked

                return (
                  <div className="acquire-row" key={tile.id}>
                    <span
                      className="acquire-dot"
                      style={{
                        background: group?.color ?? '#8792ad',
                        boxShadow: `0 0 8px ${group?.color ?? '#8792ad'}66`,
                      }}
                    />
                    <div className="acquire-main">
                      <div className="acquire-title">
                        <span>{tile.name}</span>
                        <span className="manager-en">{tile.en}</span>
                        {mortgaged && <span className="mortgage-tag inline">抵押</span>}
                        {blocked && <span className="mortgage-tag inline">封锁</span>}
                      </div>
                      <div className="acquire-meta">
                        {group?.name ?? '世界城市'} · 当前价值 {money(currentValue)}
                        {houses === 5
                          ? ' · 旅馆'
                          : houses === 4
                            ? ' · 别墅'
                            : houses > 0
                              ? ` · ${houses} 栋房屋`
                              : ' · 空地'}
                      </div>
                    </div>
                    <div className="acquire-price">
                      <span>
                        强制价格 · {multiplier} 倍当前价值
                      </span>
                      <strong>{money(price)}</strong>
                      <small>
                        补偿 {money(compensation)} · 银行 {money(bankCut)}
                      </small>
                    </div>
                    <button
                      className="btn primary sm"
                      disabled={!affordable}
                      onClick={() => forceBuy(tile, owner)}
                    >
                      强制收购
                    </button>
                  </div>
                )
              })}
            </section>
          ))}
        </div>

        <footer className="manager-foot">
          <span>
            强制收购无法被拒绝；最多 {FORCED_BUY_LIMIT} 次，价格依次为{' '}
            {FORCED_BUY_MULTIPLIERS.join(' / ')} 倍当前价值
          </span>
          <button className="btn ghost sm" onClick={onClose}>
            关闭
          </button>
        </footer>
      </div>
    </div>
  )
}
