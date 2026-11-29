import { useEffect, useState } from 'react'
import {
  BOARD,
  FORCED_BUY_LIMIT,
  GROUP_INFO,
  GROUP_TILES,
  GO_SALARY,
  JAIL_FINE,
  TRAVEL_COST,
  baseRent,
} from '../game/board'
import type { Action, GameState } from '../game/types'
import { Dice } from './Dice'
import { playCardDraw } from '../sound'
import type { ToastInput } from './Toast'

interface Props {
  state: GameState
  dispatch: (action: Action) => void
  animating: boolean
  onNotify: (toast: ToastInput) => void
  onOpenManage: () => void
  onOpenTrade: () => void
  onOpenAcquire: () => void
  online?: boolean
  localPlayerId?: number | null
  travelSelecting: boolean
  travelTarget: number | null
  travelUsePass: boolean
  onBeginTravel: (usePass: boolean) => void
  onDeclineTravel: () => void
  onConfirmTravel: () => void
  onClearTravelTarget: () => void
  onCancelTravel: () => void
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

export function CenterPanel({
  state,
  dispatch,
  animating,
  onNotify,
  onOpenManage,
  onOpenTrade,
  onOpenAcquire,
  online = false,
  localPlayerId = null,
  travelSelecting,
  travelTarget,
  travelUsePass,
  onBeginTravel,
  onDeclineTravel,
  onConfirmTravel,
  onClearTravelTarget,
  onCancelTravel,
}: Props) {
  const player = state.players[state.current]
  const canControl = !online || localPlayerId === player.id
  const ownedCount = BOARD.filter(
    (tile) => tile.type === 'property' && state.ownership[tile.id] === player.id,
  ).length
  const canManage = ownedCount > 0 || Boolean(state.cooperation)
  const canTrade = state.players.filter((p) => !p.bankrupt).length > 1
  const canAcquire =
    state.mode !== 'bank' &&
    player.forcedBuysUsed < FORCED_BUY_LIMIT &&
    state.players.some(
      (candidate) =>
        candidate.id !== player.id &&
        !candidate.bankrupt &&
        BOARD.some(
          (tile) => tile.type === 'property' && state.ownership[tile.id] === candidate.id,
        ),
    )
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    if (state.rollSeq === 0) return
    setLocked(true)
    const timer = window.setTimeout(() => setLocked(false), 900)
    return () => window.clearTimeout(timer)
  }, [state.rollSeq])

  const pending = state.pending
  const buyTile = pending?.type === 'buy' ? BOARD[pending.tileId] : null
  const bankOfferTile =
    state.mode === 'bank' && state.bank?.offerTileId != null
      ? BOARD[state.bank.offerTileId]
      : null
  const connectionStage = player.connectionStage
  const freeTravel = pending?.type === 'travel' && Boolean(pending.free)
  const group = buyTile?.group ? GROUP_INFO[buyTile.group] : null
  const groupTiles = buyTile?.group ? GROUP_TILES[buyTile.group] : []
  const ownedInGroup = buyTile?.group
    ? groupTiles.filter((id) => state.ownership[id] === player.id).length
    : 0
  const completesGroup =
    buyTile?.group != null ? ownedInGroup + 1 === groupTiles.length : false
  const disabled = locked || animating
  const cardDrawId = pending?.type === 'card' ? pending.cardId : null

  useEffect(() => {
    if (cardDrawId && !animating) playCardDraw()
  }, [cardDrawId, animating])

  const handleBuy = () => {
    if (!buyTile) return
    onNotify({
      kicker: `PURCHASE CONFIRMED · P${player.id + 1}`,
      title: `已买下 ${buyTile.name}`,
      detail: `${group?.name ?? ''} · 支付 ${money(buyTile.price ?? 0)} · 基础租金 ${money(baseRent(buyTile))}`,
      color: player.color,
    })
    dispatch({ type: 'BUY' })
  }

  const handleTurnResult = () => {
    dispatch({ type: 'END_TURN' })
  }

  const handleCardConfirm = () => {
    if (pending?.type !== 'card') return
    const isChance = pending.kind === 'chance'
    onNotify({
      kicker: `P${player.id + 1} · ${isChance ? 'CHANCE RESOLVED' : 'FORTUNE RESOLVED'}`,
      title: isChance ? '机会卡' : '命运卡',
      detail: `「${pending.text}」`,
      color: isChance ? '#C85F5A' : '#2F7A76',
    })
    dispatch({ type: 'RESOLVE_CARD' })
  }

  return (
    <div className="center-inner">
      <div className="planet-system" aria-hidden>
        <div className="planet-glow" />

        <span className="orbit-trail trail-a" />
        <span className="orbit-trail trail-b" />
        <span className="orbit-trail trail-c" />
        <span className="orbit-trail trail-d" />

        <div className="orbit-plane orbit-back">
          <div className="orbit-ring ring-back" />
        </div>

        <svg className="center-globe" viewBox="0 0 400 400">
          <defs>
            <radialGradient id="globe-fill" cx="34%" cy="28%" r="78%">
              <stop offset="0%" stopColor="#fffaf0" />
              <stop offset="44%" stopColor="#f4e8d2" />
              <stop offset="100%" stopColor="#dfe9d9" />
            </radialGradient>
            <radialGradient id="globe-shine" cx="30%" cy="24%" r="48%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="globe-wash" cx="76%" cy="80%" r="64%">
              <stop offset="0%" stopColor="#d95d4e" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#d9a441" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#d9a441" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="globe-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2f7a76" />
              <stop offset="55%" stopColor="#d9a441" />
              <stop offset="100%" stopColor="#d95d4e" />
            </linearGradient>
            <clipPath id="globe-clip">
              <circle cx="200" cy="200" r="142" />
            </clipPath>
          </defs>

          <circle className="globe-fill" cx="200" cy="200" r="142" />
          <circle cx="200" cy="200" r="142" fill="url(#globe-shine)" />
          <circle cx="200" cy="200" r="142" fill="url(#globe-wash)" />

          <g className="globe-continents" clipPath="url(#globe-clip)">
            <path d="M78 130c8-26 42-38 70-26 20 8 22 28 10 44-10 12-8 28-22 36-16 10-28-2-36-18-14-8-30-18-22-36Z" />
            <path d="M142 206c14-8 28-2 32 14 6 20-6 38-14 60-6 16-20 20-24 4-4-18-12-38-6-56Z" />
            <path d="M206 110c14-10 32-8 44 4 12 12 4 26-8 34 2 18 18 40 10 66-6 22-22 44-34 60-12 16-24 6-22-14 2-22-10-38-8-60 2-22-8-40 0-58 4-14 10-24 18-32Z" />
            <path d="M244 112c26-16 56-8 72 12 16 20 12 42-4 54-12 10-26 8-38 18-12 10-26 2-32-12-6-14 0-30-6-42-4-12 0-22 8-30Z" />
            <path d="M286 246c16-8 34-2 38 12 4 14-10 24-24 22-14-2-22-16-14-34Z" />
          </g>
          <path
            className="globe-route"
            d="M104 154c38-40 112-48 190-8 28 16 24 56-6 78-40 30-104 34-142 6"
            clipPath="url(#globe-clip)"
          />

          <g className="globe-grid">
            <circle cx="200" cy="200" r="160" />
            <circle cx="200" cy="200" r="142" />
            <ellipse cx="200" cy="200" rx="142" ry="62" />
            <ellipse cx="200" cy="200" rx="142" ry="106" />
            <ellipse cx="200" cy="200" rx="62" ry="142" />
            <ellipse cx="200" cy="200" rx="106" ry="142" />
            <line x1="200" y1="40" x2="200" y2="360" />
            <line x1="40" y1="200" x2="360" y2="200" />
          </g>

          <circle className="globe-atmo" cx="200" cy="200" r="142" />
          <circle className="globe-rim" cx="200" cy="200" r="142" />

          <g className="globe-dots">
            <circle className="globe-dot dot-a" cx="132" cy="150" r="4" />
            <circle className="globe-dot dot-b" cx="262" cy="118" r="3.5" />
            <circle className="globe-dot dot-c" cx="286" cy="248" r="3" />
            <circle className="globe-dot dot-d" cx="160" cy="285" r="3" />
            <circle className="globe-dot dot-e" cx="210" cy="220" r="2.5" />
            <circle className="globe-dot dot-f" cx="115" cy="225" r="2.5" />
            <circle className="globe-dot dot-g" cx="230" cy="300" r="2" />
          </g>
        </svg>

        <div className="orbit-plane orbit-front">
          <div className="orbit-ring ring-front" />
        </div>

        <span className="planet-moon moon-1" />
        <span className="planet-moon moon-2" />
        <span className="planet-moon moon-3" />
        <span className="planet-moon moon-4" />
        <span className="planet-moon moon-5 moon-ringed" />
        <span className="planet-moon moon-6" />
        <span className="planet-moon moon-7" />
        <span className="planet-moon moon-8 moon-ringed" />
      </div>

      <div className="brand">
        <span className="brand-small">WORLD TOUR // MONOPOLY</span>
        <span className="brand-title">环游世界</span>
        <span className="brand-sub">大富翁</span>
      </div>

      <div className="turn-line">
        <span className="turn-round">第 {state.round} 回合</span>
        <span
          className="turn-dot"
          style={{ background: player.color, boxShadow: `0 0 12px ${player.color}` }}
        />
        <span>
          轮到 <strong>{player.name}</strong>
        </span>
        {player.inJail && <span className="jail-tag">监狱中</span>}
        <span className="turn-cash">{money(player.cash)}</span>
      </div>

      <Dice dice={state.dice} seq={state.rollSeq} />

      {state.phase === 'roll' && !canControl && (
        <div className="online-waiting">
          <span className="side-kicker">WAITING FOR PLAYER</span>
          <strong>{player.name}</strong>
          <p>等待对方操作，请不要关闭页面。</p>
        </div>
      )}

      {state.phase === 'roll' && !player.inJail && !connectionStage && canControl && (
        <div className="roll-zone">
          <button
            className="btn primary roll-btn"
            disabled={disabled}
            onClick={() => dispatch({ type: 'ROLL' })}
          >
            掷骰子
          </button>
          {player.forceRollTwelve && (
            <span className="doubles-hint">火速前进生效 · 下一次必定 6+6</span>
          )}
          {player.fastForwardCards > 0 && !player.forceRollTwelve && (
            <button
              className="btn ghost sm"
              disabled={disabled}
              onClick={() => dispatch({ type: 'USE_FAST_FORWARD' })}
            >
              使用火速前进（{player.fastForwardCards}）
            </button>
          )}
          {player.connectionCards > 0 && (
            <button
              className="btn ghost sm"
              disabled={disabled}
              onClick={() => dispatch({ type: 'USE_CONNECTION_CARD' })}
            >
              使用关系户（{player.connectionCards}）
            </button>
          )}
          {state.extraRoll && <span className="doubles-hint">双数加成 · 本回合可再掷一次</span>}
          {(canManage || canTrade) && (
            <div className="roll-tools">
              {canManage && (
                <button
                  className="btn ghost sm"
                  disabled={animating}
                  onClick={onOpenManage}
                >
                  资产管理
                </button>
              )}
              {canTrade && (
                <button
                  className="btn ghost sm"
                  disabled={animating}
                  onClick={onOpenTrade}
                >
                  交易
                </button>
              )}
              {canAcquire && (
                <button
                  className="btn ghost sm"
                  disabled={animating}
                  onClick={onOpenAcquire}
                >
                  强制收购
                </button>
              )}
            </div>
          )}
          {bankOfferTile && state.bank && (
            <div className="bank-offer-mini">
              <span>
                银行挂牌 · {bankOfferTile.name} · ${state.bank.offerPrice}
              </span>
              <button
                className="btn ghost sm"
                disabled={disabled || player.cash < state.bank.offerPrice}
                onClick={() => dispatch({ type: 'BUY_BANK_OFFER' })}
              >
                买下挂牌地
              </button>
            </div>
          )}
        </div>
      )}

      {state.phase === 'roll' && connectionStage === 'skip' && canControl && (
        <div className="action-stack connection-stage-card">
          <span className="side-kicker">CONNECTION CARD</span>
          <strong>关系户：本回合只能跳过</strong>
          <p>进入监狱后的下一回合不能行动；再下一回合可任选一个格子抵达。</p>
          <button
            className="btn primary"
            disabled={disabled}
            onClick={() => dispatch({ type: 'SKIP_CONNECTION_TURN' })}
          >
            跳过本回合
          </button>
        </div>
      )}

      {state.phase === 'roll' && player.inJail && !connectionStage && canControl && (
        <div className="action-stack">
          <button
            className="btn primary"
            disabled={disabled}
            onClick={() => dispatch({ type: 'ROLL' })}
          >
            掷骰子（掷出双数出狱）
          </button>
          <div className="inline-actions">
            <button
              className="btn ghost sm"
              disabled={disabled || player.cash < JAIL_FINE}
              onClick={() => dispatch({ type: 'PAY_BAIL' })}
            >
              付 {money(JAIL_FINE)} 保释金
            </button>
            {player.jailCards > 0 && (
              <button
                className="btn ghost sm"
                disabled={disabled}
                onClick={() => dispatch({ type: 'USE_JAIL_CARD' })}
              >
                使用出狱卡（{player.jailCards}）
              </button>
            )}
            {player.fastForwardCards > 0 && !player.forceRollTwelve && (
              <button
                className="btn ghost sm"
                disabled={disabled}
                onClick={() => dispatch({ type: 'USE_FAST_FORWARD' })}
              >
                使用火速前进（{player.fastForwardCards}）
              </button>
            )}
          </div>
          {(canManage || canTrade) && (
            <div className="roll-tools">
              {canManage && (
                <button className="btn ghost sm" disabled={animating} onClick={onOpenManage}>
                  资产管理
                </button>
              )}
              {canTrade && (
                <button className="btn ghost sm" disabled={animating} onClick={onOpenTrade}>
                  交易
                </button>
              )}
              {canAcquire && (
                <button className="btn ghost sm" disabled={animating} onClick={onOpenAcquire}>
                  强制收购
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!animating && pending?.type === 'buy' && buyTile && group && (
        <div className="event-card buy-card" style={{ borderTopColor: group.color }}>
          <div className="event-kicker">FOR SALE · {group.en}</div>
          <div className="event-title-row">
            <span className="event-title">{buyTile.name}</span>
            <span className="event-en">{buyTile.en}</span>
          </div>
          <div className="event-stats">
            <span>
              售价 <b>{money(buyTile.price ?? 0)}</b>
            </span>
            <span>
              基础租金 <b>{money(baseRent(buyTile))}</b>
            </span>
          </div>
          <div className="event-progress">
            {group.name}城市 {ownedInGroup}/{groupTiles.length}
            {completesGroup ? ' · 买下即集齐，租金翻倍' : ''}
          </div>
          {pending.note && <p className="event-note">{pending.note}</p>}
          {canControl ? (
            <div className="event-actions">
              <button
                className="btn primary"
                disabled={disabled || player.cash < (buyTile.price ?? 0)}
                onClick={handleBuy}
              >
                购买
              </button>
              <button
                className="btn ghost"
                disabled={disabled}
                onClick={() => dispatch({ type: 'SKIP' })}
              >
                放弃拍卖
              </button>
            </div>
          ) : (
            <p className="online-card-wait">等待 {player.name} 决定购买或拍卖</p>
          )}
        </div>
      )}

      {!animating && pending?.type === 'bankLand' && (
        <div className="event-card bank-land-card">
          <div className="event-kicker">BANK LAND · 银行地产</div>
          <div className="event-title-row">
            <span className="event-title">{BOARD[pending.tileId].name}</span>
            <span className="event-en">BANK PROPERTY</span>
          </div>
          <div className="event-stats">
            <span>
              买下 <b>{money(pending.price)}</b>
            </span>
            <span>
              过路费 <b>{money(pending.toll)}</b>
            </span>
          </div>
          <p className="event-note">{pending.note}</p>
          {canControl ? (
            <div className="event-actions">
              <button
                className="btn primary"
                disabled={disabled || player.cash < pending.price}
                onClick={() => dispatch({ type: 'BUY_BANK_LAND' })}
              >
                买下地产
              </button>
              <button
                className="btn ghost"
                disabled={disabled}
                onClick={() => dispatch({ type: 'PAY_BANK_TOLL' })}
              >
                只付过路费
              </button>
            </div>
          ) : (
            <p className="online-card-wait">等待 {player.name} 决定买地或支付过路费</p>
          )}
        </div>
      )}

      {!animating && pending?.type === 'ack' && (
        <div className="event-card ack-card">
          <div className="event-kicker">TURN RESULT</div>
          <p className="event-text">{pending.text}</p>
          {canControl ? (
            <div className="event-actions">
              <button
                className="btn primary"
                disabled={disabled}
                onClick={handleTurnResult}
              >
                继续
              </button>
            </div>
          ) : (
            <p className="online-card-wait">等待 {player.name} 继续</p>
          )}
        </div>
      )}

      {!animating && pending?.type === 'card' && (
        <div
          className={`event-card card-draw ${pending.kind === 'chance' ? 'is-chance' : 'is-fortune'}`}
          style={{ borderTopColor: pending.kind === 'chance' ? '#C85F5A' : '#2F7A76' }}
        >
          <div className="event-kicker">
            {pending.kind === 'chance' ? 'CHANCE CARD' : 'FORTUNE CARD'}
          </div>
          <div className="event-title-row">
            <span className="event-title">
              {pending.kind === 'chance' ? '机会卡' : '命运卡'}
            </span>
            <span className="event-en">
              {pending.kind === 'chance' ? 'CHANCE' : 'FORTUNE'}
            </span>
          </div>
          <p className="card-draw-text">「{pending.text}」</p>
          {pending.kind === 'chance' && (
            <p className="event-note">
              机会牌库剩余 {state.chanceDeck.length} 张
              {state.chanceDeck.length === 0 &&
                '；牌库已空，之后三个机会格都按命运格结算'}
            </p>
          )}
          {pending.note && <p className="event-note">{pending.note}</p>}
          {canControl ? (
            <div className="event-actions">
              <button
                className="btn primary"
                disabled={locked || animating}
                onClick={handleCardConfirm}
              >
                确定
              </button>
            </div>
          ) : (
            <p className="online-card-wait">等待 {player.name} 确认卡牌</p>
          )}
        </div>
      )}

      {!animating && pending?.type === 'travel' && canControl && !travelSelecting && (
        <div className={`event-card travel-choice-card ${freeTravel ? 'is-connection' : ''}`}>
          <div className="event-kicker">
            {freeTravel ? 'CONNECTION · FREE ARRIVAL' : 'TRAVEL DESK · WORLD TOUR'}
          </div>
          <div className="event-title-row">
            <span className="event-title">{freeTravel ? '关系户' : '旅游'}</span>
            <span className="event-en">{freeTravel ? 'CONNECTION' : 'TRAVEL'}</span>
          </div>
          <div className="event-stats">
            <span>
              费用 <b>{freeTravel ? '免费' : money(TRAVEL_COST)}</b>
            </span>
            <span>
              当前现金 <b>{money(player.cash)}</b>
            </span>
          </div>
          <p className="card-draw-text">
            {freeTravel
              ? '使用关系户，任选一个目的地直接抵达。'
              : `「支付 ${money(TRAVEL_COST)}，任选一个目的地直接到达」`}
          </p>
          <p className="event-note">
            监狱格不可前往；直接到达不会领取经过起点的工资。
          </p>
          <div className="event-actions">
            {freeTravel ? (
              <button
                className="btn primary"
                disabled={disabled}
                onClick={() => onBeginTravel(false)}
              >
                选择目的地（关系户）
              </button>
            ) : (
              <>
                <button
                  className="btn primary"
                  disabled={disabled || player.cash < TRAVEL_COST}
                  onClick={() => onBeginTravel(false)}
                >
                  支付 {money(TRAVEL_COST)} 旅游
                </button>
                {player.travelPasses > 0 && (
                  <button
                    className="btn primary"
                    disabled={disabled}
                    onClick={() => onBeginTravel(true)}
                  >
                    使用免费旅游卡（{player.travelPasses}）
                  </button>
                )}
                <button className="btn ghost" disabled={disabled} onClick={onDeclineTravel}>
                  放弃，留在原地
                </button>
              </>
            )}
          </div>
          {!freeTravel && player.cash < TRAVEL_COST && player.travelPasses === 0 && (
            <p className="event-note">现金不足 {money(TRAVEL_COST)}，只能放弃旅游。</p>
          )}
        </div>
      )}

      {!animating && pending?.type === 'travel' && canControl && travelSelecting && (
        <div className={`event-card travel-choice-card is-selecting ${freeTravel ? 'is-connection' : ''}`}>
          <div className="event-kicker">
            {freeTravel ? 'CONNECTION · CHOOSING' : 'TRAVEL DESK · CHOOSING'}
          </div>
          <div className="event-title-row">
            <span className="event-title">
              {travelTarget !== null ? BOARD[travelTarget].name : '选择目的地'}
            </span>
            <span className="event-en">DESTINATION</span>
          </div>
          <p className="event-progress">
            棋盘上所有非监狱格已高亮闪烁，点击一个目标格。
          </p>
          {travelTarget !== null ? (
            <p className="card-draw-text">
              前往「{BOARD[travelTarget].name}」，确认后
              {freeTravel
                ? '使用关系户直接抵达。'
                : travelUsePass
                  ? '消耗 1 张免费旅游卡。'
                  : `支付 ${money(TRAVEL_COST)}。`}
            </p>
          ) : (
            <p className="card-draw-text">点击棋盘目的地</p>
          )}
          <div className="event-actions">
            <button
              className="btn primary"
              disabled={
                disabled ||
                travelTarget === null ||
                (!freeTravel &&
                  (travelUsePass
                    ? player.travelPasses <= 0
                    : player.cash < TRAVEL_COST))
              }
              onClick={onConfirmTravel}
            >
              {freeTravel
                ? '确认前往（关系户）'
                : travelUsePass
                  ? '确认前往（免费旅游卡）'
                  : `确认前往（${money(TRAVEL_COST)}）`}
            </button>
            <button
              className="btn ghost"
              disabled={disabled || travelTarget === null}
              onClick={onClearTravelTarget}
            >
              重新选择
            </button>
            <button className="btn ghost" disabled={disabled} onClick={onCancelTravel}>
              返回
            </button>
          </div>
          <p className="event-note">
            确认后直接抵达目标格；不会领取经过起点的 {money(GO_SALARY)}。
          </p>
        </div>
      )}

      {state.phase === 'roll' && connectionStage === 'skip' && !canControl && (
        <div className="event-card travel-wait-card">
          <div className="event-kicker">CONNECTION CARD</div>
          <p className="online-card-wait">
            等待 {player.name} 跳过本回合
          </p>
        </div>
      )}

      {!animating && pending?.type === 'travel' && !canControl && (
        <div className="event-card travel-wait-card">
          <div className="event-kicker">
            {freeTravel ? 'CONNECTION · FREE ARRIVAL' : 'TRAVEL DESK · WORLD TOUR'}
          </div>
          <div className="event-title-row">
            <span className="event-title">{freeTravel ? '关系户' : '旅游'}</span>
            <span className="event-en">{freeTravel ? 'CONNECTION' : 'TRAVEL'}</span>
          </div>
          <p className="card-draw-text">
            {freeTravel
              ? '使用关系户，任选一个目的地直接抵达。'
              : `「支付 ${money(TRAVEL_COST)}，任选一个目的地直接到达」`}
          </p>
          <p className="online-card-wait">
            等待 {player.name} 选择目的地
          </p>
        </div>
      )}

      <div className="center-hud">
        <span>
          <i className="hud-dot hud-cyan" />
          同国集齐 ×2
        </span>
        <span>
          <i className="hud-dot hud-magenta" />
          {state.maxRounds} 轮结算
        </span>
        <span>
          <i className="hud-dot hud-lime" />
          起点 +{money(GO_SALARY)}
        </span>
      </div>
    </div>
  )
}
