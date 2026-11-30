import { useEffect, useRef, useState } from 'react'
import { BankPanel } from './components/BankPanel'
import { Board } from './components/Board'
import { CardChoiceDialog } from './components/CardChoiceDialog'
import { CenterPanel } from './components/CenterPanel'
import { AcquirePanel } from './components/AcquirePanel'
import { AuctionPanel } from './components/AuctionPanel'
import {
  CenterCelebration,
  type CelebrationData,
  type CelebrationInput,
} from './components/CenterCelebration'
import { CooperationPanel } from './components/CooperationPanel'
import { CooperationPrompt } from './components/CooperationPrompt'
import { DebtDialog } from './components/DebtDialog'
import { GameOver } from './components/GameOver'
import { MaintenanceDialog } from './components/MaintenanceDialog'
import { OnlineLobby } from './components/OnlineLobby'
import { OrientationHint } from './components/OrientationHint'
import { PropertyManager } from './components/PropertyManager'
import { RulesPanel } from './components/RulesPanel'
import { Setup } from './components/Setup'
import { SidePanel } from './components/SidePanel'
import { Toast, type ToastData, type ToastInput } from './components/Toast'
import { TradePanel } from './components/TradePanel'
import { TradeWatchPanel } from './components/TradeWatchPanel'
import { TradePrompt } from './components/TradePrompt'
import {
  BOARD,
  FORCED_BUY_COMPENSATION_PERCENT,
  GROUP_INFO,
  HOTEL_LEVEL,
  TRAVEL_COST,
  buildCost,
  forcedBuyMultiplier,
  forcedBuyPrice,
} from './game/board'
import { createGame, reduce } from './game/engine'
import type { Action, GameState } from './game/types'
import { useOnlineRoom } from './online/useOnlineRoom'
import {
  playAcquire,
  playAuctionPass,
  playBuild,
  playCardConfirm,
  playCash,
  playCoalition,
  playCoalitionEnd,
  playCoin,
  playDice,
  playGameOver,
  playGavel,
  playHologram,
  playMaintenance,
  playMove,
  playPurchase,
  playTrade,
  setSoundMuted,
} from './sound'

export default function App() {
  const [game, setGame] = useState<GameState | null>(null)
  const [entryMode, setEntryMode] = useState<'local' | 'online'>('local')
  const online = useOnlineRoom(setGame)
  const onlineActive = Boolean(
    online.roomCode &&
      game &&
      online.phase !== 'idle' &&
      online.phase !== 'error',
  )
  const onlineInfo =
    online.roomCode && game
      ? {
          roomCode: online.roomCode,
          localPlayerId: online.localPlayerId ?? -1,
          isHost: online.isHost,
        }
      : null
  const viewerCanControl = Boolean(
    game &&
      (!onlineActive ||
        (online.localPlayerId !== null &&
          game.current === online.localPlayerId)),
  )
  const [animating, setAnimating] = useState(false)
  const [managing, setManaging] = useState(false)
  const [trading, setTrading] = useState(false)
  const [acquiring, setAcquiring] = useState(false)
  const [cooperationDialog, setCooperationDialog] = useState<'propose' | 'end' | null>(
    null,
  )
  const [rulesOpen, setRulesOpen] = useState(false)
  const [travelSelecting, setTravelSelecting] = useState(false)
  const [travelTarget, setTravelTarget] = useState<number | null>(null)
  const [travelUsePass, setTravelUsePass] = useState(false)
  const [debtReveal, setDebtReveal] = useState(false)
  const [toast, setToast] = useState<ToastData | null>(null)
  const [celebration, setCelebration] = useState<CelebrationData | null>(null)
  const [muted, setMuted] = useState(() => {
    try {
      return window.localStorage.getItem('wt-muted') === '1'
    } catch {
      return false
    }
  })
  const toastId = useRef(0)
  const celebrationId = useRef(0)
  const previousGame = useRef<GameState | null>(null)
  const pendingCelebration = useRef<CelebrationInput | null>(null)

  useEffect(() => {
    setSoundMuted(muted)
    try {
      window.localStorage.setItem('wt-muted', muted ? '1' : '0')
    } catch {
      // ignore storage failures
    }
  }, [muted])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!celebration) return
    const timer = window.setTimeout(() => setCelebration(null), 2000)
    return () => window.clearTimeout(timer)
  }, [celebration])

  useEffect(() => {
    if (animating) playMove()
  }, [animating])

  useEffect(() => {
    if (game?.phase === 'gameover') playGameOver()
  }, [game?.phase])

  useEffect(() => {
    setManaging(false)
    setTrading(false)
    setAcquiring(false)
    setCooperationDialog(null)
  }, [game?.current, game?.phase])

  const money = (value: number) => `$${value.toLocaleString('en-US')}`

  const celebrate = (input: CelebrationInput) => {
    pendingCelebration.current = null
    celebrationId.current += 1
    if (input.kind === 'auction') {
      playGavel()
    } else if (input.kind === 'forced') {
      playAcquire()
    } else {
      playHologram()
    }
    setCelebration({ ...input, id: celebrationId.current })
  }

  useEffect(() => {
    const previous = previousGame.current
    previousGame.current = game

    if (!previous || !game) {
      pendingCelebration.current = null
      return
    }
    if (previous === game) return

    if (previous.pending?.type === 'maintenance' && game.pending?.type !== 'maintenance') {
      playMaintenance()
      if (game.pending?.type !== 'deficit' && game.phase !== 'gameover') {
        const total = previous.pending.fees.reduce((sum, fee) => sum + fee.amount, 0)
        toastId.current += 1
        setToast({
          id: toastId.current,
          kicker: 'ROUND TAX PAID',
          title: '地产维护费已扣除',
          detail: `共 ${money(total)} · 第 ${previous.pending.round} 回合开始`,
          color: '#C9973E',
        })
      }
    }

    if (
      previous.pending?.type === 'auction' &&
      game.pending?.type === 'auction' &&
      game.pending.highBid > previous.pending.highBid
    ) {
      playCoin()
    }

    const events: CelebrationInput[] = []

    if (
      previous.chanceDeck.length > 0 &&
      game.chanceDeck.length === 0
    ) {
      events.push({
        kind: 'chanceEmpty',
        title: '机会牌库耗尽',
        subtitle: '三个机会格已变为命运格',
        detail: '共享机会牌库没有剩余卡牌',
        accent: '#D9A441',
        playerColor: '#2F7A76',
      })
    }

    if (!previous.cooperation && game.cooperation) {
      const members = game.cooperation.memberIds
        .map((id) => game.players[id])
        .filter((player): player is NonNullable<typeof player> => Boolean(player))
      if (members.length === 2) {
        events.push({
          kind: 'cooperation',
          title: '联合阵线成立',
          subtitle: `${members[0].name} + ${members[1].name}`,
          detail: '盟友租金 50% · 联合开发 · 代建 85% · 对外收租 120%',
          accent: '#2F7A76',
          playerColor: members[0].color,
          secondaryColor: members[1].color,
        })
      }
    } else if (previous.cooperation && !game.cooperation) {
      const members = previous.cooperation.memberIds
        .map((id) => game.players[id] ?? previous.players[id])
        .filter((player): player is NonNullable<typeof player> => Boolean(player))
      if (members.length === 2) {
        events.push({
          kind: 'cooperationEnd',
          title: '联合阵线终止',
          subtitle: `${members[0].name} + ${members[1].name}`,
          detail: '合作效果已解除 · 双方恢复独立',
          accent: '#C85F5A',
          playerColor: members[0].color,
          secondaryColor: members[1].color,
        })
      }
    }

    if (events.length === 0) {
      const wasTravel = previous.pending?.type === 'travel'
      const actor = game.players[game.current]
      const actorBefore = actor
        ? previous.players.find((player) => player.id === actor.id)
        : undefined

      if (wasTravel && actor && actorBefore && actor.pos !== actorBefore.pos) {
        const tile = BOARD[actor.pos]
        const info = tile.group ? GROUP_INFO[tile.group] : null
        events.push({
          kind: 'travel',
          title: tile.name,
          subtitle: `${actor.name} 旅游出发`,
          detail: `支付 $${TRAVEL_COST} · 直接抵达`,
          accent: info?.color ?? '#2F7A76',
          playerColor: actor.color,
        })
      }
    }

    if (events.length === 0) {
      const jailed = game.players.find((player) => {
        const before = previous.players.find((entry) => entry.id === player.id)
        return before && !before.inJail && player.inJail && !player.bankrupt
      })
      if (jailed) {
        events.push({
          kind: 'jail',
          title: '入狱',
          subtitle: `${jailed.name} 被送入监狱`,
          detail: '行动暂停 · 等待出狱',
          accent: '#C85F5A',
          playerColor: jailed.color,
        })
      }
    }

    if (events.length === 0) {
      const released = game.players.find((player) => {
        const before = previous.players.find((entry) => entry.id === player.id)
        return before && before.inJail && !player.inJail && !player.bankrupt
      })
      if (released) {
        events.push({
          kind: 'release',
          title: '出狱',
          subtitle: `${released.name} 重返棋盘`,
          detail: '行动恢复',
          accent: '#2F7A76',
          playerColor: released.color,
        })
      }
    }

    if (onlineActive && events.length === 0) {
      const builtTile = BOARD.find(
        (tile) =>
          (game.houses[tile.id] ?? 0) > (previous.houses[tile.id] ?? 0),
      )
      if (builtTile) {
        const ownerId = game.ownership[builtTile.id]
        const owner = ownerId !== null ? game.players[ownerId] : null
        const info = builtTile.group ? GROUP_INFO[builtTile.group] : null
        if (owner) {
          const level = game.houses[builtTile.id] ?? 0
          events.push({
            kind: 'build',
            title: builtTile.name,
            subtitle: `${owner.name} · ${
              level === HOTEL_LEVEL ? '旅馆建造完成' : `${level} 栋房屋建成`
            }`,
            detail: `${info?.name ?? ''} · 建筑已接入城市电网`,
            accent: info?.color ?? owner.color,
            playerColor: owner.color,
          })
        }
      } else {
        const changedTile = BOARD.find(
          (tile) => previous.ownership[tile.id] !== game.ownership[tile.id],
        )
        if (changedTile) {
          const ownerId = game.ownership[changedTile.id]
          const owner = ownerId !== null ? game.players[ownerId] : null
          const pending = previous.pending
          const lastLog = game.log[game.log.length - 1] ?? ''
          const isAuction = pending?.type === 'auction'
          const isBuy = pending?.type === 'buy'
          const isForced = lastLog.includes('强制收购')

          if (owner && (isAuction || isBuy || isForced)) {
            const info = changedTile.group ? GROUP_INFO[changedTile.group] : null
            events.push({
              kind: isAuction ? 'auction' : isForced ? 'forced' : 'buy',
              title: changedTile.name,
              subtitle: isAuction
                ? `${owner.name} 竞拍得到`
                : isForced
                  ? `${owner.name} 强制收购`
                  : `${owner.name} 买下了`,
              detail: `${info?.name ?? ''} · 地产已交割`,
              accent: info?.color ?? owner.color,
              playerColor: owner.color,
            })
          }
        }
      }
    }

    if (events.length > 0) {
      const moved = game.players.some((player) => {
        const before = previous.players.find((entry) => entry.id === player.id)
        return (
          !player.bankrupt &&
          before !== undefined &&
          before.pos !== player.pos
        )
      })
      if (moved) {
        pendingCelebration.current = events[0]
      } else {
        celebrate(events[0])
      }
    }
  }, [game])

  useEffect(() => {
    if (animating) return
    const pending = pendingCelebration.current
    if (!pending) return
    pendingCelebration.current = null
    celebrate(pending)
  }, [animating])

  const dispatch = (action: Action) => {
    if (action.type === 'ROLL') playDice()
    if (action.type === 'BUY') playPurchase()
    if (action.type === 'RESOLVE_CARD') playCardConfirm()
    if (action.type === 'CHOOSE_CARD_PARITY') playDice()
    if (action.type === 'BUILD') playBuild()
    if (action.type === 'AUCTION_PASS') playAuctionPass()
    if (action.type === 'TRADE') playTrade()
    if (action.type === 'START_COOPERATION') playCoalition()
    if (action.type === 'REJECT_COOPERATION') playAuctionPass()
    if (action.type === 'END_COOPERATION') playCoalitionEnd()
    if (
      action.type === 'SELL_HOUSE' ||
      action.type === 'MORTGAGE' ||
      action.type === 'UNMORTGAGE'
    ) {
      playCash()
    }

    if (onlineActive) {
      if (action.type === 'BUILD') setManaging(false)
      if (action.type === 'FORCE_BUY') setAcquiring(false)
      online.sendAction(action)
      return
    }

    if (action.type === 'BUY' && game?.pending?.type === 'buy') {
      const tile = BOARD[game.pending.tileId]
      const actor = game.players[game.current]
      const info = tile.group ? GROUP_INFO[tile.group] : null
      celebrate({
        kind: 'buy',
        title: tile.name,
        subtitle: `${actor.name} 买下了`,
        detail: `${info?.name ?? ''} · ${money(tile.price ?? 0)}`,
        accent: info?.color ?? actor.color,
        playerColor: actor.color,
      })
    }

    if (action.type === 'BUILD' && game) {
      const tile = BOARD[action.tileId]
      const actor = game.players[game.current]
      const ownerId = game.ownership[action.tileId]
      const owner = ownerId !== null ? game.players[ownerId] : null
      const partnerBuild = owner !== null && owner.id !== actor.id
      const info = tile.group ? GROUP_INFO[tile.group] : null
      const newLevel = (game.houses[action.tileId] ?? 0) + 1
      const levelText =
        newLevel === HOTEL_LEVEL
          ? '建起了旅馆'
          : newLevel === 4
            ? '建起了别墅'
            : `建起第 ${newLevel} 栋房屋`
      celebrate({
        kind: 'build',
        title: tile.name,
        subtitle: partnerBuild
          ? `${actor.name} 为 ${owner.name} 代建`
          : `${actor.name} · ${levelText}`,
        detail: `${info?.name ?? ''} · 支付 ${money(
          buildCost(tile, partnerBuild, game.houses[action.tileId] ?? 0),
        )}${partnerBuild ? ' · 联合代建 85%' : ''}`,
        accent: info?.color ?? actor.color,
        playerColor: actor.color,
      })
      setManaging(false)
    }

    if (action.type === 'FORCE_BUY' && game) {
      const tile = BOARD[action.tileId]
      const buyer = game.players[game.current]
      const ownerId = game.ownership[action.tileId]
      const owner = ownerId !== null ? game.players[ownerId] : null
      const info = tile.group ? GROUP_INFO[tile.group] : null
      const multiplier = forcedBuyMultiplier(buyer.forcedBuysUsed)
      const houses = game.houses[action.tileId] ?? 0
      const price = forcedBuyPrice(tile, buyer.forcedBuysUsed, houses)
      const compensation = Math.floor(
        (price * FORCED_BUY_COMPENSATION_PERCENT) / 100,
      )
      celebrate({
        kind: 'forced',
        title: tile.name,
        subtitle: `${buyer.name} 强制收购${owner ? ` · ${owner.name}` : ''}`,
        detail: `${multiplier} 倍当前价值 · 支付 ${money(price)} · 对方补偿 ${money(compensation)}`,
        accent: info?.color ?? buyer.color,
        playerColor: buyer.color,
      })
      setAcquiring(false)
    }

    setGame((prev) => (prev ? reduce(prev, action) : prev))
  }

  const notify = (input: ToastInput) => {
    toastId.current += 1
    setToast({ ...input, id: toastId.current })
  }

  const reset = () => {
    setGame(null)
    setAnimating(false)
    setManaging(false)
    setTrading(false)
    setAcquiring(false)
    setCooperationDialog(null)
    setRulesOpen(false)
    setTravelSelecting(false)
    setTravelTarget(null)
    setToast(null)
    setCelebration(null)
    pendingCelebration.current = null
  }

  const restart = () => {
    if (window.confirm('重新开始？当前这局进度会丢失。')) {
      reset()
    }
  }

  const leaveOnline = () => {
    if (
      onlineInfo?.isHost &&
      game &&
      game.phase !== 'gameover' &&
      !window.confirm('你是房主，退出后当前房间会结束。确定退出？')
    ) {
      return
    }
    online.leaveRoom()
    setEntryMode('online')
    setAnimating(false)
    setManaging(false)
    setTrading(false)
    setAcquiring(false)
    setCooperationDialog(null)
    setTravelSelecting(false)
    setTravelTarget(null)
    setToast(null)
    setCelebration(null)
    pendingCelebration.current = null
  }

  useEffect(() => {
    if (game?.pending?.type !== 'travel') {
      setTravelSelecting(false)
      setTravelTarget(null)
      setTravelUsePass(false)
    }
  }, [game?.pending?.type, game?.current, game?.phase])

  useEffect(() => {
    if (game?.pending?.type !== 'deficit') {
      setDebtReveal(false)
      return
    }
    if (animating) {
      setDebtReveal(false)
      return
    }
    const timer = window.setTimeout(() => setDebtReveal(true), 1600)
    return () => window.clearTimeout(timer)
  }, [game?.pending?.type, animating])

  const beginTravel = (usePass: boolean) => {
    if (!game) return
    const player = game.players[game.current]
    if (!player) return
    const free = game.pending?.type === 'travel' && Boolean(game.pending.free)
    if (
      !free &&
      (usePass ? player.travelPasses <= 0 : player.cash < TRAVEL_COST)
    ) {
      return
    }
    setTravelUsePass(free ? false : usePass)
    setTravelSelecting(true)
    setTravelTarget(null)
  }

  const pickTravel = (tileId: number) => {
    if (!game || !viewerCanControl || game.pending?.type !== 'travel') return
    if (!travelSelecting || BOARD[tileId]?.type === 'jail') return
    setTravelTarget(tileId)
  }

  const cancelTravelSelection = () => {
    setTravelSelecting(false)
    setTravelTarget(null)
    setTravelUsePass(false)
  }

  const confirmTravel = () => {
    if (travelTarget === null) return
    dispatch({
      type: 'TRAVEL',
      tileId: travelTarget,
      usePass: travelUsePass,
    })
  }

  const declineTravel = () => {
    dispatch({ type: 'TRAVEL_DECLINE' })
  }

  if (!game) {
    if (entryMode === 'online') {
      return (
        <>
          <OnlineLobby
            online={online}
            onBack={() => {
              online.leaveRoom()
              setEntryMode('local')
            }}
          />
          <button
            className="rules-launch"
            onClick={() => setRulesOpen(true)}
            aria-label="打开游戏规则"
          >
            <span className="rules-launch-mark">?</span>
            规则
          </button>
          <OrientationHint />
          {rulesOpen && <RulesPanel onClose={() => setRulesOpen(false)} />}
        </>
      )
    }

    return (
      <>
        <Setup
          onStart={(names, colors, options) => {
            setToast(null)
            setAnimating(false)
            setEntryMode('local')
            setGame(createGame(names, colors, options))
          }}
          onOpenOnline={() => setEntryMode('online')}
        />
        <button
          className="rules-launch"
          onClick={() => setRulesOpen(true)}
          aria-label="打开游戏规则"
        >
          <span className="rules-launch-mark">?</span>
          规则
        </button>
        <OrientationHint />
        {rulesOpen && <RulesPanel onClose={() => setRulesOpen(false)} />}
      </>
    )
  }

  return (
    <>
      <div className="app">
        <Board
          state={game}
          onMovingChange={setAnimating}
          travelSelecting={
            viewerCanControl &&
            travelSelecting &&
            game.pending?.type === 'travel'
          }
          travelTargetId={travelTarget}
          onTravelSelect={pickTravel}
        >
          <CenterPanel
            state={game}
            dispatch={dispatch}
            animating={animating}
            onNotify={notify}
            onOpenManage={() => setManaging(true)}
            onOpenTrade={() => setTrading(true)}
            onOpenAcquire={() => setAcquiring(true)}
            online={onlineActive}
            localPlayerId={online.localPlayerId}
            travelSelecting={travelSelecting}
            travelTarget={travelTarget}
            travelUsePass={travelUsePass}
            onBeginTravel={beginTravel}
            onDeclineTravel={declineTravel}
            onConfirmTravel={confirmTravel}
            onClearTravelTarget={() => setTravelTarget(null)}
            onCancelTravel={cancelTravelSelection}
          />
          {celebration && <CenterCelebration key={celebration.id} data={celebration} />}

          <div className="board-dialog-layer">
            {managing && game.phase === 'roll' && (
              <PropertyManager
                state={game}
                player={game.players[game.current]}
                dispatch={dispatch}
                onNotify={notify}
                onClose={() => setManaging(false)}
              />
            )}

            {trading &&
              (game.phase === 'roll' || game.pending?.type === 'deficit') && (
                <TradePanel
                  state={game}
                  player={
                    game.pending?.type === 'deficit'
                      ? game.players[game.pending.debtorId]
                      : game.players[game.current]
                  }
                  dispatch={dispatch}
                  onNotify={notify}
                  onClose={() => setTrading(false)}
                  online={onlineActive}
                  onPropose={(proposal) => online.proposeTrade(proposal)}
                />
              )}

            {acquiring && game.phase === 'roll' && (
              <AcquirePanel
                state={game}
                player={game.players[game.current]}
                dispatch={dispatch}
                onNotify={notify}
                onClose={() => setAcquiring(false)}
              />
            )}

            {game.pending?.type === 'auction' && (
              <AuctionPanel
                state={game}
                pending={game.pending}
                dispatch={dispatch}
                onNotify={notify}
                onCelebrate={celebrate}
                online={onlineActive}
                localPlayerId={online.localPlayerId}
              />
            )}

            {game.pending?.type === 'maintenance' && (
              <MaintenanceDialog state={game} dispatch={dispatch} />
            )}

            {(game.pending?.type === 'cardBlock' ||
              game.pending?.type === 'cardParity' ||
              game.pending?.type === 'cardDuel') && (
              <CardChoiceDialog
                state={game}
                dispatch={dispatch}
                online={onlineActive}
                localPlayerId={online.localPlayerId}
              />
            )}

            {game.pending?.type === 'deficit' &&
              debtReveal &&
              !trading &&
              !online.incomingTrade &&
              !online.incomingCooperation &&
              !online.watchingTrade && (
                <DebtDialog
                  state={game}
                  dispatch={dispatch}
                  online={onlineActive}
                  localPlayerId={online.localPlayerId}
                  onOpenTrade={() => setTrading(true)}
                />
              )}

            {onlineActive &&
              online.watchingTrade &&
              online.localPlayerId !== online.watchingTrade.toId &&
              !online.incomingTrade &&
              !trading && (
                <TradeWatchPanel
                  state={game}
                  offer={online.watchingTrade}
                  localPlayerId={online.localPlayerId}
                />
              )}

            {cooperationDialog &&
              game.phase !== 'gameover' &&
              (cooperationDialog === 'end' || !onlineActive) && (
                <CooperationPanel
                  state={game}
                  mode={cooperationDialog}
                  dispatch={dispatch}
                  onNotify={notify}
                  onClose={() => setCooperationDialog(null)}
                />
              )}

            {onlineActive && online.incomingCooperation && (
              <CooperationPrompt
                state={game}
                offer={online.incomingCooperation}
                onAccept={() => online.respondCooperation(true)}
                onDecline={() => online.respondCooperation(false)}
              />
            )}

            {onlineActive && online.incomingTrade && (
              <TradePrompt
                state={game}
                offer={online.incomingTrade}
                onAccept={() => online.respondTrade(true)}
                onDecline={() => online.respondTrade(false)}
              />
            )}
          </div>
        </Board>

        <SidePanel
          state={game}
          onRestart={restart}
          muted={muted}
          onToggleMute={() => setMuted((value) => !value)}
          onOpenRules={() => setRulesOpen(true)}
          onProposeCooperation={() => {
            if (onlineActive) {
              online.proposeCooperation()
            } else {
              setCooperationDialog('propose')
            }
          }}
          onRequestEndCooperation={() => setCooperationDialog('end')}
          online={onlineInfo}
          onLeaveRoom={leaveOnline}
        />

        {game.phase === 'gameover' && (
          <GameOver
            state={game}
            onRestart={onlineActive ? leaveOnline : reset}
          />
        )}

      </div>

      {game.mode === 'bank' && game.phase === 'bank' && (
        <BankPanel
          state={game}
          dispatch={dispatch}
          canAct={!onlineActive}
        />
      )}

      <OrientationHint />
      {toast && <Toast key={toast.id} toast={toast} />}
      {rulesOpen && <RulesPanel onClose={() => setRulesOpen(false)} />}
      {online.connectionNotice && (
        <div className="online-reconnect-banner" role="status">
          <span className="online-reconnect-spinner" aria-hidden />
          <div>
            <strong>连接中断</strong>
            <span>{online.connectionNotice}</span>
          </div>
        </div>
      )}
    </>
  )
}
