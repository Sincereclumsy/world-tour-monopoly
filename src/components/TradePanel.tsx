import { useRef, useState, type ChangeEvent } from 'react'
import {
  BOARD,
  GROUP_INFO,
  GROUP_ORDER,
  GROUP_TILES,
  MONOPOLY_DIVIDEND_PERCENT,
  RENT_IMMUNITY_ROUNDS,
  TRADE_BONUS,
  houseInvestment,
} from '../game/board'
import { playTradeProposal } from '../sound'
import type { TradeProposal } from '../online/types'
import type { Action, GameState, GroupId, Player, TileDef } from '../game/types'
import type { ToastInput } from './Toast'

interface Props {
  state: GameState
  player: Player
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
  onClose: () => void
  online?: boolean
  onPropose?: (proposal: TradeProposal) => void
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

export function TradePanel({
  state,
  player,
  dispatch,
  onNotify,
  onClose,
  online = false,
  onPropose,
}: Props) {
  const others = state.players.filter((p) => p.id !== player.id && !p.bankrupt)
  const [partnerId, setPartnerId] = useState(others[0]?.id ?? -1)
  const [offerCash, setOfferCash] = useState(0)
  const [requestCash, setRequestCash] = useState(0)
  const [offerTiles, setOfferTiles] = useState<number[]>([])
  const [requestTiles, setRequestTiles] = useState<number[]>([])
  const [offerTravelPasses, setOfferTravelPasses] = useState(0)
  const [requestTravelPasses, setRequestTravelPasses] = useState(0)
  const [offerJailCards, setOfferJailCards] = useState(0)
  const [requestJailCards, setRequestJailCards] = useState(0)
  const [offerConnectionCards, setOfferConnectionCards] = useState(0)
  const [requestConnectionCards, setRequestConnectionCards] = useState(0)
  const [stage, setStage] = useState<'build' | 'confirm'>('build')
  const [proposer, setProposer] = useState<'me' | 'partner'>('me')
  const submitted = useRef(false)

  const partner = others.find((p) => p.id === partnerId) ?? others[0]

  const reset = () => {
    setOfferCash(0)
    setRequestCash(0)
    setOfferTiles([])
    setRequestTiles([])
    setOfferTravelPasses(0)
    setRequestTravelPasses(0)
    setOfferJailCards(0)
    setRequestJailCards(0)
    setOfferConnectionCards(0)
    setRequestConnectionCards(0)
    setStage('build')
    setProposer('me')
  }

  const selectPartner = (id: number) => {
    setPartnerId(id)
    reset()
  }

  const groupBlocked = (tile: TileDef) => {
    if (!tile.group) return true
    return GROUP_TILES[tile.group].some((id) => (state.houses[id] ?? 0) > 0)
  }

  const myTiles = BOARD.filter(
    (tile) => tile.type === 'property' && state.ownership[tile.id] === player.id,
  )
  const partnerTiles = partner
    ? BOARD.filter(
        (tile) => tile.type === 'property' && state.ownership[tile.id] === partner.id,
      )
    : []

  const toggleTile = (setter: typeof setOfferTiles) => (tileId: number) => {
    setter((previous) =>
      previous.includes(tileId)
        ? previous.filter((id) => id !== tileId)
        : [...previous, tileId],
    )
  }

  const cashChange =
    (setter: typeof setOfferCash, max: number) => (event: ChangeEvent<HTMLInputElement>) => {
      const value = Math.max(0, Math.min(max, Math.floor(Number(event.target.value) || 0)))
      setter(value)
    }

  const summarize = (cash: number, tiles: number[]) => {
    const parts = tiles.map((id) => BOARD[id].name)
    if (cash > 0) parts.push(money(cash))
    return parts.length > 0 ? parts.join(' + ') : '无'
  }

  const summarizeCards = (
    travelPasses: number,
    jailCards: number,
    connectionCards: number,
  ) => {
    const parts: string[] = []
    if (travelPasses > 0) parts.push(`免费旅游卡×${travelPasses}`)
    if (jailCards > 0) parts.push(`出狱卡×${jailCards}`)
    if (connectionCards > 0) parts.push(`关系户×${connectionCards}`)
    return parts.join(' + ')
  }
  const offerCardSummary = summarizeCards(
    offerTravelPasses,
    offerJailCards,
    offerConnectionCards,
  )
  const requestCardSummary = summarizeCards(
    requestTravelPasses,
    requestJailCards,
    requestConnectionCards,
  )
  const offerSummary = [summarize(offerCash, offerTiles), offerCardSummary]
    .filter((part) => part && part !== '无')
    .join(' + ') || '无'
  const requestSummary = [summarize(requestCash, requestTiles), requestCardSummary]
    .filter((part) => part && part !== '无')
    .join(' + ') || '无'
  const hasOffer =
    offerCash > 0 ||
    requestCash > 0 ||
    offerTiles.length > 0 ||
    requestTiles.length > 0 ||
    offerTravelPasses > 0 ||
    requestTravelPasses > 0 ||
    offerJailCards > 0 ||
    requestJailCards > 0 ||
    offerConnectionCards > 0 ||
    requestConnectionCards > 0

  const isBankMode = state.mode === 'bank'
  const playerBonusEligible = !isBankMode && player.tradeBonusRound !== state.round
  const partnerBonusEligible = Boolean(
    !isBankMode && partner && partner.tradeBonusRound !== state.round,
  )
  const playerBonus = playerBonusEligible ? TRADE_BONUS : 0
  const partnerBonus = partnerBonusEligible ? TRADE_BONUS : 0
  const playerCashAfter = player.cash - offerCash + requestCash + playerBonus
  const partnerCashAfter = partner
    ? partner.cash - requestCash + offerCash + partnerBonus
    : 0

  const afterOwner = (tileId: number): number | null => {
    if (offerTiles.includes(tileId)) return partner?.id ?? null
    if (requestTiles.includes(tileId)) return player.id
    return state.ownership[tileId]
  }

  const assetValueAfter = (playerId: number, cash: number) => {
    let total = cash
    for (const tile of BOARD) {
      if (tile.type !== 'property') continue
      if (afterOwner(tile.id) !== playerId) continue
      total += tile.price ?? 0
      total += houseInvestment(tile, state.houses[tile.id] ?? 0)
    }
    return total
  }

  const playerAssetsAfter = assetValueAfter(player.id, playerCashAfter)
  const partnerAssetsAfter = partner
    ? assetValueAfter(partner.id, partnerCashAfter)
    : 0

  const completedByPlayer: GroupId[] = GROUP_ORDER.filter((group) => {
    if (!requestTiles.some((id) => BOARD[id].group === group)) return false
    return GROUP_TILES[group].every((id) => afterOwner(id) === player.id)
  })

  const completedByPartner: GroupId[] = partner
    ? GROUP_ORDER.filter((group) => {
        if (!offerTiles.some((id) => BOARD[id].group === group)) return false
        return GROUP_TILES[group].every((id) => afterOwner(id) === partner.id)
      })
    : []

  const bonusLabel = isBankMode
    ? '银行危机：队内交易不产生租金、补贴或垄断分红'
    : playerBonusEligible && partnerBonusEligible
      ? `本轮首次交易：双方各 +$${TRADE_BONUS} 银行补贴`
      : playerBonusEligible || partnerBonusEligible
        ? `本轮交易补贴：${
            [playerBonusEligible ? player.name : null, partnerBonusEligible ? partner?.name : null]
              .filter(Boolean)
              .join('、')
          } 可领取 $${TRADE_BONUS}`
        : '本轮交易补贴已领取'

  const renderAsset = (
    tile: TileDef,
    selected: number[],
    toggle: (tileId: number) => void,
  ) => {
    if (!tile.group) return null
    const blocked = groupBlocked(tile)
    const info = GROUP_INFO[tile.group]

    return (
      <label
        className={`trade-asset ${blocked ? 'is-blocked' : ''}`}
        key={tile.id}
        title={blocked ? '同组有建筑，需先卖房' : undefined}
      >
        <input
          type="checkbox"
          checked={selected.includes(tile.id)}
          disabled={blocked}
          onChange={() => toggle(tile.id)}
        />
        <span className="trade-dot" style={{ background: info.color }} />
        <span className="trade-name">{tile.name}</span>
        {state.mortgaged[tile.id] && <span className="trade-tag">抵押</span>}
        {blocked && <span className="trade-tag">有建筑</span>}
      </label>
    )
  }

  const accept = () => {
    if (!partner || submitted.current) return
    submitted.current = true

    if (online) {
      onNotify({
        kicker: `TRADE INVITATION · TO ${partner.name}`,
        title: '交易邀请已发送',
        detail: `给出 ${offerSummary} · 得到 ${requestSummary} · 等待对方回应`,
        color: '#2F7A76',
      })
      onPropose?.({
        toId: partner.id,
        offerCash,
        requestCash,
        offerTiles,
        requestTiles,
        offerTravelPasses,
        requestTravelPasses,
        offerJailCards,
        requestJailCards,
        offerConnectionCards,
        requestConnectionCards,
      })
      onClose()
      return
    }

    onNotify({
      kicker: `TRADE CONFIRMED · P${player.id + 1} ⇄ P${partner.id + 1}`,
      title: '交易完成',
      detail: `给出 ${offerSummary} · 得到 ${requestSummary}`,
      color: '#2F7A76',
    })
    dispatch({
      type: 'TRADE',
      toId: partner.id,
      offerCash,
      requestCash,
      offerTiles,
      requestTiles,
      offerTravelPasses,
      requestTravelPasses,
      offerJailCards,
      requestJailCards,
      offerConnectionCards,
      requestConnectionCards,
    })
    onClose()
  }

  const renderImpact = () => (
    <div className="trade-impact">
      <div className="trade-impact-row">
        <span>交易后现金</span>
        <strong>
          {player.name} {money(playerCashAfter)} · {partner?.name} {money(partnerCashAfter)}
        </strong>
      </div>
      <div className="trade-impact-row">
        <span>预计总资产</span>
        <strong>
          {player.name} {money(playerAssetsAfter)} · {partner?.name} {money(partnerAssetsAfter)}
        </strong>
      </div>
      <div className="trade-impact-row">
        <span>交易补贴</span>
        <strong>{bonusLabel}</strong>
      </div>

      {isBankMode ? (
        <div className="trade-impact-note is-good">
          银行危机：交易用于团队集齐国家、提高托管收益；队内不产生租金或垄断分红。
        </div>
      ) : (
        <>
          {completedByPlayer.length > 0 && (
            <div className="trade-impact-note is-good">
              你将集齐 {completedByPlayer.map((group) => GROUP_INFO[group].name).join('、')}：
              {partner?.name} 保留 {MONOPOLY_DIVIDEND_PERCENT}% 未来租金，并获得{' '}
              {RENT_IMMUNITY_ROUNDS} 轮免租。
            </div>
          )}
          {completedByPartner.length > 0 && (
            <div className="trade-impact-note is-risk">
              注意：{partner?.name} 将集齐{' '}
              {completedByPartner.map((group) => GROUP_INFO[group].name).join('、')}。你将保留{' '}
              {MONOPOLY_DIVIDEND_PERCENT}% 未来租金，并获得 {RENT_IMMUNITY_ROUNDS} 轮免租。
            </div>
          )}
          {completedByPlayer.length === 0 && completedByPartner.length === 0 && (
            <div className="trade-impact-note">这笔交易不会直接形成垄断。</div>
          )}
        </>
      )}
    </div>
  )

  return (
    <div className="manager-overlay trade-overlay" role="dialog" aria-modal="true" aria-label="玩家交易">
      <div className="manager-panel trade-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">PLAYER TRADE</span>
            <h2>交易谈判</h2>
            <p className="manager-sub">
              {player.name} · 现金 {money(player.cash)}
            </p>
          </div>
          <button className="btn ghost sm" onClick={onClose}>
            关闭
          </button>
        </header>

        {!partner ? (
          <div className="manager-body">
            <div className="manager-empty">当前没有可以交易的玩家。</div>
          </div>
        ) : stage === 'build' ? (
          <>
            <div className="manager-body">
              <div className="trade-partners">
                {others.map((candidate) => (
                  <button
                    key={candidate.id}
                    className={`trade-partner ${candidate.id === partner.id ? 'is-on' : ''}`}
                    style={
                      candidate.id === partner.id
                        ? { borderColor: candidate.color, boxShadow: `0 0 16px ${candidate.color}22` }
                        : undefined
                    }
                    onClick={() => selectPartner(candidate.id)}
                  >
                    <span
                      className="trade-dot"
                      style={{ background: candidate.color, boxShadow: `0 0 8px ${candidate.color}66` }}
                    />
                    {candidate.name}
                    <i className="player-index">P{candidate.id + 1}</i>
                  </button>
                ))}
              </div>

              <p className="manager-tip">
                选择双方资产与现金，确认后交易立即生效。同组有建筑的城市需要先在资产管理中卖房。
              </p>

              <p className="trade-proposer">
                当前由 {proposer === 'me' ? player.name : partner.name} 提出报价
              </p>

              <div className="trade-board-layout">
                <div className="trade-columns">
                  <section className="trade-column">
                  <h3>
                    {player.name} · 现金 <span>{money(player.cash)}</span>
                  </h3>
                  <label className="trade-cash">
                    现金
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, player.cash)}
                      value={offerCash}
                      onChange={cashChange(setOfferCash, Math.max(0, player.cash))}
                    />
                  </label>
                  <div className="trade-special-counts">
                    <label className="trade-cash">
                      免费旅游卡（{player.travelPasses}）
                      <input
                        type="number"
                        min={0}
                        max={player.travelPasses}
                        value={offerTravelPasses}
                        onChange={cashChange(setOfferTravelPasses, player.travelPasses)}
                      />
                    </label>
                    <label className="trade-cash">
                      出狱卡（{player.jailCards}）
                      <input
                        type="number"
                        min={0}
                        max={player.jailCards}
                        value={offerJailCards}
                        onChange={cashChange(setOfferJailCards, player.jailCards)}
                      />
                    </label>
                    <label className="trade-cash">
                      关系户（{player.connectionCards}）
                      <input
                        type="number"
                        min={0}
                        max={player.connectionCards}
                        value={offerConnectionCards}
                        onChange={cashChange(
                          setOfferConnectionCards,
                          player.connectionCards,
                        )}
                      />
                    </label>
                  </div>
                  <div className="trade-list">
                    {myTiles.length === 0 && <span className="trade-empty">尚无地产</span>}
                    {myTiles.map((tile) =>
                      renderAsset(tile, offerTiles, toggleTile(setOfferTiles)),
                    )}
                  </div>
                </section>

                <section className="trade-column">
                  <h3>
                    {partner.name} · 现金 <span>{money(partner.cash)}</span>
                  </h3>
                  <label className="trade-cash">
                    现金
                    <input
                      type="number"
                      min={0}
                      max={partner.cash}
                      value={requestCash}
                      onChange={cashChange(setRequestCash, partner.cash)}
                    />
                  </label>
                  <div className="trade-special-counts">
                    <label className="trade-cash">
                      免费旅游卡（{partner.travelPasses}）
                      <input
                        type="number"
                        min={0}
                        max={partner.travelPasses}
                        value={requestTravelPasses}
                        onChange={cashChange(setRequestTravelPasses, partner.travelPasses)}
                      />
                    </label>
                    <label className="trade-cash">
                      出狱卡（{partner.jailCards}）
                      <input
                        type="number"
                        min={0}
                        max={partner.jailCards}
                        value={requestJailCards}
                        onChange={cashChange(setRequestJailCards, partner.jailCards)}
                      />
                    </label>
                    <label className="trade-cash">
                      关系户（{partner.connectionCards}）
                      <input
                        type="number"
                        min={0}
                        max={partner.connectionCards}
                        value={requestConnectionCards}
                        onChange={cashChange(
                          setRequestConnectionCards,
                          partner.connectionCards,
                        )}
                      />
                    </label>
                  </div>
                  <div className="trade-list">
                    {partnerTiles.length === 0 && <span className="trade-empty">对方尚无地产</span>}
                    {partnerTiles.map((tile) =>
                      renderAsset(tile, requestTiles, toggleTile(setRequestTiles)),
                    )}
                  </div>
                </section>
                </div>
              </div>

              {renderImpact()}
            </div>

            <footer className="manager-foot">
              <span>
                由 {proposer === 'me' ? player.name : partner.name} 提出 · 双方确认后立即交换
              </span>
              <div className="trade-foot-actions">
                <button className="btn ghost sm" onClick={onClose}>
                  取消
                </button>
                <button
                  className="btn primary sm"
                  disabled={!hasOffer}
                  onClick={() => {
                    playTradeProposal()
                    setStage('confirm')
                  }}
                >
                  {proposer === 'me' ? '发起交易' : '提交还价'}
                </button>
              </div>
            </footer>
          </>
        ) : (
          <div className="manager-body">
            <div className="trade-confirm-layout">
              <div className="trade-confirm">
                <span className="side-kicker">TRADE PROPOSAL</span>
              <h3>
                {online
                  ? `发送给 ${partner.name}`
                  : `请 ${proposer === 'me' ? partner.name : player.name} 确认`}
              </h3>
              <p className="manager-tip">
                {online
                  ? '发送后由对方在联机房间里接受或拒绝，交易不会立即生效。'
                  : `由 ${proposer === 'me' ? player.name : partner.name} 提出。交易一旦接受会立即交换资产，无法撤销。`}
              </p>

              <div className="trade-summary">
                <div>
                  <span>{player.name} 给出</span>
                  <strong>{offerSummary}</strong>
                </div>
                <div>
                  <span>{partner.name} 给出</span>
                  <strong>{requestSummary}</strong>
                </div>
              </div>

              {renderImpact()}

              <div className="trade-confirm-actions">
                {!online && (
                  <button
                    className="btn ghost"
                    onClick={() => {
                      playTradeProposal()
                      setProposer(proposer === 'me' ? 'partner' : 'me')
                      setStage('build')
                    }}
                  >
                    还价
                  </button>
                )}
                <button className="btn primary" onClick={accept}>
                  {online ? '发送交易邀请' : '接受交易'}
                </button>
              </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
