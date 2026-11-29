import Peer, { type DataConnection } from 'peerjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createGame, reduce } from '../game/engine'
import type { Action, GameState } from '../game/types'
import {
  MAX_ONLINE_PLAYERS,
  MIN_ONLINE_PLAYERS,
  ONLINE_PLAYER_COLORS,
  type ClientToHostMessage,
  type CooperationOffer,
  type HostToClientMessage,
  type LobbyPlayerView,
  type LobbyView,
  type OnlinePhase,
  type TradeOffer,
  type TradeProposal,
} from './types'

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ROOM_CODE_LENGTH = 6

function randomCode() {
  return Array.from({ length: ROOM_CODE_LENGTH }, () =>
    ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)],
  ).join('')
}

function normalizeCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH)
}

function cleanName(value: string, fallback: string) {
  const name = value.trim().slice(0, 10)
  return name || fallback
}

function randomToken() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function actionId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

interface GuestRecord {
  conn: DataConnection
  seat: number
  token: string
  name: string
  color: string
  ready: boolean
  connected: boolean
  gamePlayerId: number | null
}

interface HostSession {
  peer: Peer
  code: string
  name: string
  game: GameState | null
  guests: GuestRecord[]
  version: number
  seenActions: Set<string>
  pendingCooperation: CooperationOffer | null
  pendingTrade: TradeOffer | null
}

interface GuestSession {
  peer: Peer
  conn: DataConnection | null
  code: string
  name: string
  token?: string
  localPlayerId: number | null
}

export interface OnlineRoom {
  phase: OnlinePhase
  isHost: boolean
  roomCode: string | null
  lobby: LobbyView | null
  localPlayerId: number | null
  localSeat: number | null
  error: string | null
  connectionNotice: string | null
  createRoom: (name: string) => void
  joinRoom: (code: string, name: string) => void
  toggleReady: (ready: boolean) => void
  startGame: () => void
  sendAction: (action: Action) => void
  leaveRoom: () => void
  incomingCooperation: CooperationOffer | null
  proposeCooperation: () => void
  respondCooperation: (accept: boolean) => void
  incomingTrade: TradeOffer | null
  watchingTrade: TradeOffer | null
  proposeTrade: (proposal: TradeProposal) => void
  respondTrade: (accept: boolean) => void
}

export function useOnlineRoom(
  onGameState: (state: GameState | null) => void,
): OnlineRoom {
  const [phase, setPhase] = useState<OnlinePhase>('idle')
  const [isHost, setIsHost] = useState(false)
  const [roomCode, setRoomCode] = useState<string | null>(null)
  const [lobby, setLobby] = useState<LobbyView | null>(null)
  const [localPlayerId, setLocalPlayerId] = useState<number | null>(null)
  const [localSeat, setLocalSeat] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null)
  const [incomingCooperation, setIncomingCooperation] =
    useState<CooperationOffer | null>(null)
  const [incomingTrade, setIncomingTrade] = useState<TradeOffer | null>(null)
  const [watchingTrade, setWatchingTrade] = useState<TradeOffer | null>(null)

  const hostRef = useRef<HostSession | null>(null)
  const guestRef = useRef<GuestSession | null>(null)
  const gameCallbackRef = useRef(onGameState)
  const mountedRef = useRef(true)

  useEffect(() => {
    gameCallbackRef.current = onGameState
  }, [onGameState])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      hostRef.current?.peer.destroy()
      guestRef.current?.peer.destroy()
    }
  }, [])

  const pushLobby = useCallback((next: LobbyView | null) => {
    if (!mountedRef.current) return
    setLobby(next)
  }, [])

  const broadcastLobby = useCallback(() => {
    const session = hostRef.current
    if (!session) return

    const players: LobbyPlayerView[] = [
      {
        seat: 0,
        name: session.name,
        color: ONLINE_PLAYER_COLORS[0],
        ready: true,
        connected: true,
        isHost: true,
      },
      ...session.guests
        .filter((guest) => guest.connected)
        .map((guest) => ({
          seat: guest.seat,
          name: guest.name,
          color: guest.color,
          ready: guest.ready,
          connected: guest.connected,
          isHost: false,
        })),
    ].sort((a, b) => a.seat - b.seat)

    const canStart =
      players.length >= MIN_ONLINE_PLAYERS &&
      players.length <= MAX_ONLINE_PLAYERS &&
      players.every((player) => player.connected && (player.isHost || player.ready))

    const view: LobbyView = {
      roomCode: session.code,
      players,
      canStart,
      minPlayers: MIN_ONLINE_PLAYERS,
      maxPlayers: MAX_ONLINE_PLAYERS,
    }

    pushLobby(view)
    for (const guest of session.guests) {
      if (guest.connected) {
        guest.conn.send({ type: 'lobby', lobby: view } satisfies HostToClientMessage)
      }
    }
  }, [pushLobby])

  const resetSession = useCallback(
    (closeGame = true) => {
      const host = hostRef.current
      const guest = guestRef.current
      hostRef.current = null
      guestRef.current = null

      if (host) {
        for (const entry of host.guests) {
          try {
            entry.conn.close()
          } catch {
            // ignore
          }
        }
        host.peer.destroy()
      }
      if (guest) {
        try {
          guest.conn?.close()
        } catch {
          // ignore
        }
        guest.peer.destroy()
      }

      if (mountedRef.current) {
        setPhase('idle')
        setIsHost(false)
        setRoomCode(null)
        pushLobby(null)
        setLocalPlayerId(null)
        setLocalSeat(null)
        setIncomingCooperation(null)
        setIncomingTrade(null)
        setWatchingTrade(null)
        setConnectionNotice(null)
        setError(null)
      }
      if (closeGame) gameCallbackRef.current(null)
    },
    [pushLobby],
  )

  const publishHostState = useCallback((session: HostSession, next: GameState) => {
    session.game = next
    session.version += 1
    gameCallbackRef.current(next)
    for (const entry of session.guests) {
      if (entry.connected) {
        entry.conn.send({ type: 'state', state: next } satisfies HostToClientMessage)
      }
    }
  }, [])

  const cancelPendingCooperation = useCallback(() => {
    const session = hostRef.current
    const pending = session?.pendingCooperation
    if (!session || !pending) return
    session.pendingCooperation = null
    if (pending.partnerId === 0) {
      setIncomingCooperation(null)
    } else {
      const target = session.guests.find(
        (guest) => guest.gamePlayerId === pending.partnerId,
      )
      if (target?.connected) {
        target.conn.send({
          type: 'coop_result',
          accepted: false,
        } satisfies HostToClientMessage)
      }
    }
  }, [])

  const broadcastTradeWatch = useCallback((offer: TradeOffer | null) => {
    setWatchingTrade(offer)
    const session = hostRef.current
    if (!session) return
    for (const guest of session.guests) {
      if (guest.connected) {
        guest.conn.send({
          type: 'trade_watch',
          offer,
        } satisfies HostToClientMessage)
      }
    }
  }, [])

  const cancelPendingTrade = useCallback(() => {
    const session = hostRef.current
    const pending = session?.pendingTrade
    if (!session || !pending) return
    session.pendingTrade = null
    broadcastTradeWatch(null)
    if (pending.toId === 0) {
      setIncomingTrade(null)
    } else {
      const target = session.guests.find(
        (guest) => guest.gamePlayerId === pending.toId,
      )
      if (target?.connected) {
        target.conn.send({
          type: 'trade_result',
          accepted: false,
        } satisfies HostToClientMessage)
      }
    }
  }, [broadcastTradeWatch])

  const applyHostAction = useCallback(
    (senderId: number, action: Action, id: string) => {
      const session = hostRef.current
      if (!session?.game) return
      if (session.seenActions.has(id)) return

      const game = session.game
      if (game.phase === 'gameover') return
      cancelPendingCooperation()
      cancelPendingTrade()

      let normalized = action

      if (action.type === 'BID' || action.type === 'AUCTION_PASS') {
        if (game.pending?.type !== 'auction') return
        if (game.pending.turnId !== senderId) return
        normalized = { ...action, bidderId: senderId }
      } else if (action.type === 'END_COOPERATION') {
        if (game.current !== senderId || action.playerId !== senderId) return
      } else if (action.type === 'CONFIRM_MAINTENANCE') {
        if (game.pending?.type !== 'maintenance') return
      } else if (
        game.pending?.type === 'deficit' &&
        game.pending.debtorId === senderId &&
        (action.type === 'MORTGAGE' ||
          action.type === 'SELL_HOUSE' ||
          action.type === 'SETTLE_DEFICIT' ||
          action.type === 'DECLARE_BANKRUPTCY')
      ) {
        // 现金不足时，只有债务人可以处置自己的资产或完成支付。
      } else if (game.pending?.type === 'deficit') {
        return
      } else if (action.type === 'START_COOPERATION' || action.type === 'REJECT_COOPERATION') {
        return
      } else if (action.type === 'TRADE') {
        return
      } else if (game.current !== senderId) {
        return
      }

      session.seenActions.add(id)
      if (session.seenActions.size > 300) {
        const oldest = session.seenActions.values().next().value
        if (oldest) session.seenActions.delete(oldest)
      }

      const next = reduce(game, normalized)
      if (next === game) return
      publishHostState(session, next)
    },
    [cancelPendingCooperation, cancelPendingTrade, publishHostState],
  )

  const startHostGame = useCallback(() => {
    const session = hostRef.current
    if (!session || session.game) return

    const active = [
      {
        name: session.name,
        color: ONLINE_PLAYER_COLORS[0],
        seat: 0,
      },
      ...session.guests
        .filter((guest) => guest.connected && guest.ready)
        .map((guest) => ({
          name: guest.name,
          color: guest.color,
          seat: guest.seat,
          guest,
        })),
    ].slice(0, MAX_ONLINE_PLAYERS)

    if (active.length < MIN_ONLINE_PLAYERS) return
    if (
      session.guests.some((guest) => guest.connected && !guest.ready)
    ) {
      return
    }

    const state = createGame(
      active.map((player) => player.name),
      active.map((player) => player.color),
    )
    session.game = state
    session.version = 1
    session.pendingCooperation = null
    session.pendingTrade = null

    setLocalPlayerId(0)
    setLocalSeat(0)
    setIncomingCooperation(null)
    setIncomingTrade(null)
    setWatchingTrade(null)
    setConnectionNotice(null)
    setPhase('playing')
    setError(null)
    gameCallbackRef.current(state)

    active.forEach((player, index) => {
      const guest = 'guest' in player ? player.guest : null
      if (!guest) return
      guest.gamePlayerId = index
      if (guest.connected) {
        guest.conn.send({
          type: 'game_start',
          state,
          playerId: index,
        } satisfies HostToClientMessage)
      }
    })
  }, [])

  const routeCooperationOffer = useCallback((offer: CooperationOffer) => {
    const session = hostRef.current
    if (!session) return
    session.pendingCooperation = offer

    if (offer.partnerId === 0) {
      setIncomingCooperation(offer)
      return
    }

    const target = session.guests.find(
      (guest) => guest.gamePlayerId === offer.partnerId,
    )
    if (target?.connected) {
      target.conn.send({
        type: 'coop_offer',
        offer,
      } satisfies HostToClientMessage)
    }
  }, [])

  const resolveHostCooperation = useCallback(
    (accept: boolean) => {
      const session = hostRef.current
      const pending = session?.pendingCooperation
      if (!session?.game || !pending) {
        setIncomingCooperation(null)
        return
      }

      session.pendingCooperation = null
      setIncomingCooperation(null)

      const game = session.game
      const invite = game.cooperationInvite
      if (
        game.phase !== 'roll' ||
        !invite ||
        invite.initiatorId !== pending.initiatorId ||
        invite.partnerId !== pending.partnerId
      ) {
        if (pending.partnerId !== 0) {
          const target = session.guests.find(
            (guest) => guest.gamePlayerId === pending.partnerId,
          )
          target?.connected &&
            target.conn.send({
              type: 'coop_result',
              accepted: false,
            } satisfies HostToClientMessage)
        }
        return
      }

      const action: Action = accept
        ? {
            type: 'START_COOPERATION',
            initiatorId: pending.initiatorId,
            partnerId: pending.partnerId,
          }
        : {
            type: 'REJECT_COOPERATION',
            initiatorId: pending.initiatorId,
            partnerId: pending.partnerId,
          }

      publishHostState(session, reduce(game, action))
      if (pending.partnerId !== 0) {
        const target = session.guests.find(
          (guest) => guest.gamePlayerId === pending.partnerId,
        )
        if (target?.connected) {
          target.conn.send({
            type: 'coop_result',
            accepted: accept,
          } satisfies HostToClientMessage)
        }
      }
    },
    [publishHostState],
  )

  const routeTradeOffer = useCallback((offer: TradeOffer) => {
    const session = hostRef.current
    if (!session) return
    session.pendingTrade = offer
    broadcastTradeWatch(offer)
    if (offer.toId === 0) {
      setIncomingTrade(offer)
      return
    }
    const target = session.guests.find(
      (guest) => guest.gamePlayerId === offer.toId,
    )
    if (target?.connected) {
      target.conn.send({
        type: 'trade_offer',
        offer,
      } satisfies HostToClientMessage)
    }
  }, [broadcastTradeWatch])

  const resolveHostTrade = useCallback(
    (accept: boolean) => {
      const session = hostRef.current
      const pending = session?.pendingTrade
      if (!session?.game || !pending) {
        setIncomingTrade(null)
        return
      }

      session.pendingTrade = null
      setIncomingTrade(null)
      broadcastTradeWatch(null)

      const game = session.game
      const from = game.players[pending.fromId]
      const to = game.players[pending.toId]
      const fromName = from?.name ?? '玩家'
      const toName = to?.name ?? '玩家'
      const publishTradeLog = (text: string) => {
        const current = session.game
        if (!current) return
        publishHostState(session, {
          ...current,
          log: [...current.log, text].slice(-80),
        })
      }

      const notifyTarget = (accepted: boolean) => {
        if (pending.toId === 0) return
        const target = session.guests.find(
          (guest) => guest.gamePlayerId === pending.toId,
        )
        if (target?.connected) {
          target.conn.send({
            type: 'trade_result',
            accepted,
          } satisfies HostToClientMessage)
        }
      }

      if (!accept) {
        publishTradeLog(`交易未达成：${fromName} 与 ${toName} 的交易被拒绝。`)
        notifyTarget(false)
        return
      }

      const debtTrade =
        game.pending?.type === 'deficit' &&
        game.pending.debtorId === pending.fromId
      if (
        (game.phase !== 'roll' && !debtTrade) ||
        (game.current !== pending.fromId && !debtTrade) ||
        !from ||
        !to ||
        from.bankrupt ||
        to.bankrupt ||
        pending.offerCash > Math.max(0, from.cash) ||
        pending.requestCash > to.cash ||
        (pending.offerTravelPasses ?? 0) > from.travelPasses ||
        (pending.requestTravelPasses ?? 0) > to.travelPasses ||
        (pending.offerJailCards ?? 0) > from.jailCards ||
        (pending.requestJailCards ?? 0) > to.jailCards ||
        (pending.offerConnectionCards ?? 0) > from.connectionCards ||
        (pending.requestConnectionCards ?? 0) > to.connectionCards ||
        pending.offerTiles.some((id) => game.ownership[id] !== from.id) ||
        pending.requestTiles.some((id) => game.ownership[id] !== to.id) ||
        pending.offerTiles.some((id) => pending.requestTiles.includes(id))
      ) {
        publishTradeLog(`交易未达成：${fromName} 与 ${toName} 的资产或现金已变化。`)
        notifyTarget(false)
        return
      }

      const next = reduce(game, {
        type: 'TRADE',
        toId: pending.toId,
        offerCash: pending.offerCash,
        requestCash: pending.requestCash,
        offerTiles: pending.offerTiles,
        requestTiles: pending.requestTiles,
        offerTravelPasses: pending.offerTravelPasses ?? 0,
        requestTravelPasses: pending.requestTravelPasses ?? 0,
        offerJailCards: pending.offerJailCards ?? 0,
        requestJailCards: pending.requestJailCards ?? 0,
        offerConnectionCards: pending.offerConnectionCards ?? 0,
        requestConnectionCards: pending.requestConnectionCards ?? 0,
      })

      const applied =
        next.players[pending.fromId].cash !== game.players[pending.fromId].cash ||
        next.players[pending.toId].cash !== game.players[pending.toId].cash ||
        next.players[pending.fromId].travelPasses !==
          game.players[pending.fromId].travelPasses ||
        next.players[pending.toId].travelPasses !==
          game.players[pending.toId].travelPasses ||
        next.players[pending.fromId].jailCards !==
          game.players[pending.fromId].jailCards ||
        next.players[pending.toId].jailCards !==
          game.players[pending.toId].jailCards ||
        next.players[pending.fromId].connectionCards !==
          game.players[pending.fromId].connectionCards ||
        next.players[pending.toId].connectionCards !==
          game.players[pending.toId].connectionCards ||
        pending.offerTiles.some(
          (id) => next.ownership[id] !== game.ownership[id],
        ) ||
        pending.requestTiles.some(
          (id) => next.ownership[id] !== game.ownership[id],
        )

      if (!applied) {
        publishTradeLog(`交易未达成：${fromName} 与 ${toName} 的交易没有产生变化。`)
        notifyTarget(false)
        return
      }

      publishHostState(session, next)
      notifyTarget(true)
    },
    [broadcastTradeWatch, publishHostState],
  )

  const handleGuestMessage = useCallback(
    (conn: DataConnection, raw: unknown) => {
      const session = hostRef.current
      if (!session) return
      if (!raw || typeof raw !== 'object') return
      const message = raw as ClientToHostMessage
      const guest = session.guests.find((entry) => entry.conn === conn)

      if (message.type === 'join') {
        const name = cleanName(message.name, '旅行者')
        const token = message.token?.trim()

        if (guest) {
          guest.connected = true
          guest.name = name
          guest.conn = conn
          if (session.game && guest.gamePlayerId !== null) {
            conn.send({
              type: 'joined',
              seat: guest.seat,
              token: guest.token,
              lobby: {
                roomCode: session.code,
                players: [],
                canStart: false,
                minPlayers: MIN_ONLINE_PLAYERS,
                maxPlayers: MAX_ONLINE_PLAYERS,
              },
            } satisfies HostToClientMessage)
            conn.send({
              type: 'game_start',
              state: session.game,
              playerId: guest.gamePlayerId,
            } satisfies HostToClientMessage)
          }
          broadcastLobby()
          return
        }

        if (session.game) {
          const reconnect = token
            ? session.guests.find((entry) => entry.token === token)
            : undefined
          if (!reconnect) {
            conn.send({
              type: 'error',
              message: '对局已经开始，只有原玩家可以重连。',
            } satisfies HostToClientMessage)
            return
          }
          reconnect.conn = conn
          reconnect.connected = true
          conn.send({
            type: 'joined',
            seat: reconnect.seat,
            token: reconnect.token,
            lobby: {
              roomCode: session.code,
              players: [],
              canStart: false,
              minPlayers: MIN_ONLINE_PLAYERS,
              maxPlayers: MAX_ONLINE_PLAYERS,
            },
          } satisfies HostToClientMessage)
          if (reconnect.gamePlayerId !== null) {
            conn.send({
              type: 'game_start',
              state: session.game,
              playerId: reconnect.gamePlayerId,
            } satisfies HostToClientMessage)
          }
          return
        }

        if (session.guests.length >= MAX_ONLINE_PLAYERS - 1) {
          conn.send({
            type: 'error',
            message: '房间已满（最多 4 人）。',
          } satisfies HostToClientMessage)
          return
        }

        const usedSeats = new Set(session.guests.map((entry) => entry.seat))
        let seat = 1
        while (usedSeats.has(seat) && seat < MAX_ONLINE_PLAYERS) seat += 1
        if (seat >= MAX_ONLINE_PLAYERS) {
          conn.send({
            type: 'error',
            message: '房间已满（最多 4 人）。',
          } satisfies HostToClientMessage)
          return
        }

        const created: GuestRecord = {
          conn,
          seat,
          token: randomToken(),
          name,
          color: ONLINE_PLAYER_COLORS[seat] ?? ONLINE_PLAYER_COLORS[3],
          ready: false,
          connected: true,
          gamePlayerId: null,
        }
        session.guests.push(created)
        conn.send({
          type: 'joined',
          seat: created.seat,
          token: created.token,
          lobby: {
            roomCode: session.code,
            players: [],
            canStart: false,
            minPlayers: MIN_ONLINE_PLAYERS,
            maxPlayers: MAX_ONLINE_PLAYERS,
          },
        } satisfies HostToClientMessage)
        broadcastLobby()
        return
      }

      if (!guest) return

      if (message.type === 'ready') {
        guest.ready = Boolean(message.ready)
        broadcastLobby()
        return
      }

      if (message.type === 'action') {
        const senderId = guest.gamePlayerId
        if (senderId === null || !session.game) return
        applyHostAction(senderId, message.action, message.actionId)
        return
      }

      if (message.type === 'coop_propose') {
        const senderId = guest.gamePlayerId
        if (senderId === null || !session.game) return
        const invite = session.game.cooperationInvite
        if (
          session.game.phase !== 'roll' ||
          !invite ||
          invite.initiatorId !== senderId
        ) {
          return
        }
        routeCooperationOffer({
          id: actionId(),
          initiatorId: invite.initiatorId,
          partnerId: invite.partnerId,
        })
        return
      }

      if (message.type === 'coop_respond') {
        const senderId = guest.gamePlayerId
        const pending = session.pendingCooperation
        if (
          senderId === null ||
          !pending ||
          pending.partnerId !== senderId ||
          pending.id !== message.offerId
        ) {
          return
        }
        resolveHostCooperation(message.accept)
        return
      }

      if (message.type === 'trade_propose') {
        const senderId = guest.gamePlayerId
        if (senderId === null || !session.game) return
        const reject = () => {
          conn.send({ type: 'trade_watch', offer: null } satisfies HostToClientMessage)
        }
        const game = session.game
        const debtTrade =
          game.pending?.type === 'deficit' &&
          game.pending.debtorId === senderId
        if (!debtTrade && (game.phase !== 'roll' || game.current !== senderId)) {
          reject()
          return
        }
        const target = game.players[message.proposal.toId]
        if (!target || target.bankrupt || target.id === senderId) {
          reject()
          return
        }
        routeTradeOffer({
          id: actionId(),
          fromId: senderId,
          toId: target.id,
          offerCash: Math.max(0, Math.floor(Number(message.proposal.offerCash) || 0)),
          requestCash: Math.max(
            0,
            Math.floor(Number(message.proposal.requestCash) || 0),
          ),
          offerTiles: [...new Set(message.proposal.offerTiles)],
          requestTiles: [...new Set(message.proposal.requestTiles)],
          offerTravelPasses: Math.max(
            0,
            Math.floor(Number(message.proposal.offerTravelPasses) || 0),
          ),
          requestTravelPasses: Math.max(
            0,
            Math.floor(Number(message.proposal.requestTravelPasses) || 0),
          ),
          offerJailCards: Math.max(
            0,
            Math.floor(Number(message.proposal.offerJailCards) || 0),
          ),
          requestJailCards: Math.max(
            0,
            Math.floor(Number(message.proposal.requestJailCards) || 0),
          ),
          offerConnectionCards: Math.max(
            0,
            Math.floor(Number(message.proposal.offerConnectionCards) || 0),
          ),
          requestConnectionCards: Math.max(
            0,
            Math.floor(Number(message.proposal.requestConnectionCards) || 0),
          ),
        })
        return
      }

      if (message.type === 'trade_respond') {
        const senderId = guest.gamePlayerId
        const pending = session.pendingTrade
        if (
          senderId === null ||
          !pending ||
          pending.toId !== senderId ||
          pending.id !== message.offerId
        ) {
          return
        }
        resolveHostTrade(message.accept)
        return
      }

      if (message.type === 'leave') {
        if (session.game) {
          guest.connected = false
        } else {
          session.guests = session.guests.filter((entry) => entry !== guest)
        }
        try {
          guest.conn.close()
        } catch {
          // ignore
        }
        broadcastLobby()
      }
    },
    [
      applyHostAction,
      broadcastLobby,
      resolveHostCooperation,
      resolveHostTrade,
      routeCooperationOffer,
      routeTradeOffer,
    ],
  )

  const createRoom = useCallback(
    (rawName: string) => {
      resetSession(false)
      setConnectionNotice(null)
      setError(null)
      setPhase('creating')
      setIsHost(true)
      setLocalSeat(0)
      setLocalPlayerId(null)
      const code = randomCode()
      setRoomCode(code)
      try {
        window.localStorage.setItem('wtm-last-room', code)
      } catch {
        // ignore
      }
      const name = cleanName(rawName, '房主')

      let peer: Peer
      try {
        peer = new Peer(`wtm-${code}`, { debug: 1 })
      } catch (err) {
        setError(err instanceof Error ? err.message : '无法创建联机房间。')
        setPhase('error')
        return
      }

      const session: HostSession = {
        peer,
        code,
        name,
        game: null,
        guests: [],
        version: 0,
        seenActions: new Set(),
        pendingCooperation: null,
        pendingTrade: null,
      }
      hostRef.current = session

      let signalReconnectTimer: number | null = null
      const tryReconnectSignal = () => {
        if (hostRef.current !== session || session.peer.destroyed) return
        if (!session.peer.disconnected) {
          setConnectionNotice(null)
          return
        }
        setConnectionNotice('联机信令中断，正在尝试重连…')
        try {
          session.peer.reconnect()
        } catch {
          // peer may already be closing; retry below
        }
        if (signalReconnectTimer === null) {
          signalReconnectTimer = window.setTimeout(() => {
            signalReconnectTimer = null
            tryReconnectSignal()
          }, 3000)
        }
      }

      peer.on('open', () => {
        if (hostRef.current !== session) return
        if (signalReconnectTimer !== null) {
          window.clearTimeout(signalReconnectTimer)
          signalReconnectTimer = null
        }
        setConnectionNotice(null)
        if (session.game) return
        setPhase('lobby')
        broadcastLobby()
      })

      peer.on('connection', (conn) => {
        if (hostRef.current !== session) return
        conn.on('data', (data) => handleGuestMessage(conn, data))
        conn.on('close', () => {
          const current = hostRef.current
          if (!current) return
          const guest = current.guests.find((entry) => entry.conn === conn)
          if (!guest) return
          guest.connected = false
          if (!current.game) {
            current.guests = current.guests.filter((entry) => entry !== guest)
          }
          broadcastLobby()
        })
        conn.on('error', () => {
          const current = hostRef.current
          if (!current) return
          const guest = current.guests.find((entry) => entry.conn === conn)
          if (guest) {
            guest.connected = false
            if (!current.game) {
              current.guests = current.guests.filter((entry) => entry !== guest)
            }
            broadcastLobby()
          }
        })
      })

      peer.on('error', (err) => {
        if (hostRef.current !== session) return
        if (
          err.type === 'network' ||
          err.type === 'server-error' ||
          err.type === 'socket-error'
        ) {
          tryReconnectSignal()
          return
        }

        const message =
          err.type === 'unavailable-id'
            ? '房间码冲突了，请重新创建房间。'
            : '联机房间创建失败，请重试。'
        if (signalReconnectTimer !== null) {
          window.clearTimeout(signalReconnectTimer)
          signalReconnectTimer = null
        }
        setConnectionNotice(null)
        if (session.game) {
          for (const guest of session.guests) {
            if (guest.connected) {
              try {
                guest.conn.send({ type: 'host_left' } satisfies HostToClientMessage)
              } catch {
                // ignore
              }
            }
          }
          session.game = null
          gameCallbackRef.current(null)
        }
        setError(message)
        setPhase('error')
        hostRef.current = null
        peer.destroy()
      })

      peer.on('disconnected', () => {
        if (hostRef.current !== session) return
        tryReconnectSignal()
      })
    },
    [applyHostAction, broadcastLobby, handleGuestMessage, resetSession],
  )

  const joinRoom = useCallback(
    (rawCode: string, rawName: string) => {
      const code = normalizeCode(rawCode)
      if (code.length !== ROOM_CODE_LENGTH) {
        setError('请输入 6 位房间码。')
        setPhase('error')
        return
      }

      try {
        window.localStorage.setItem('wtm-last-room', code)
      } catch {
        // ignore
      }
      resetSession(false)
      setConnectionNotice(null)
      setError(null)
      setPhase('joining')
      setIsHost(false)
      setRoomCode(code)
      setLobby(null)
      setLocalPlayerId(null)
      setLocalSeat(null)

      const name = cleanName(rawName, '旅行者')
      const savedToken = window.localStorage.getItem(`wtm-room-${code}-token`) ?? undefined

      let peer: Peer
      try {
        peer = new Peer({ debug: 1 })
      } catch (err) {
        setError(err instanceof Error ? err.message : '无法连接联机房间。')
        setPhase('error')
        return
      }

      const session: GuestSession = {
        peer,
        conn: null,
        code,
        name,
        token: savedToken,
        localPlayerId: null,
      }
      guestRef.current = session

      let reconnectTimer: number | null = null
      let reconnectAttempts = 0
      let closedByHost = false
      let connecting = false

      const clearReconnectTimer = () => {
        if (reconnectTimer !== null) {
          window.clearTimeout(reconnectTimer)
          reconnectTimer = null
        }
      }

      const markConnected = () => {
        reconnectAttempts = 0
        clearReconnectTimer()
        setConnectionNotice(null)
        setError(null)
      }

      const failConnection = (message: string) => {
        if (guestRef.current !== session) return
        closedByHost = true
        clearReconnectTimer()
        setConnectionNotice(null)
        setError(message)
        setPhase('error')
        gameCallbackRef.current(null)
        try {
          peer.destroy()
        } catch {
          // ignore
        }
      }

      const scheduleReconnect = () => {
        if (guestRef.current !== session || closedByHost) return
        connecting = false
        if (reconnectTimer !== null) return
        const exploring = session.localPlayerId === null && !session.token
        const maxAttempts = exploring ? 3 : 5
        if (reconnectAttempts >= maxAttempts) {
          failConnection(
            exploring
              ? '找不到这个房间，或房主已经离开。'
              : '重连失败，房主可能已经离开房间。',
          )
          return
        }
        reconnectAttempts += 1
        setConnectionNotice(
          exploring
            ? `正在寻找房主…（${reconnectAttempts}/${maxAttempts}）`
            : `与房主连接中断，正在重连…（${reconnectAttempts}/${maxAttempts}）`,
        )
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null
          connectGuest()
        }, 1600)
      }

      const connectGuest = () => {
        if (guestRef.current !== session || closedByHost || connecting) return
        if (session.conn?.open) {
          markConnected()
          return
        }
        if (peer.destroyed) {
          failConnection('联机连接已关闭，请重新加入房间。')
          return
        }
        if (peer.disconnected) {
          try {
            peer.reconnect()
          } catch {
            // retry below
          }
          scheduleReconnect()
          return
        }

        connecting = true
        let conn: DataConnection
        try {
          conn = peer.connect(`wtm-${code}`, {
            reliable: true,
            serialization: 'json',
          })
        } catch {
          connecting = false
          scheduleReconnect()
          return
        }

        try {
          session.conn?.close()
        } catch {
          // ignore
        }
        session.conn = conn

        const timer = window.setTimeout(() => {
          if (guestRef.current !== session || session.conn !== conn || conn.open) {
            return
          }
          connecting = false
          try {
            conn.close()
          } catch {
            // ignore
          }
          scheduleReconnect()
        }, 8000)

        conn.on('open', () => {
          if (guestRef.current !== session || session.conn !== conn) return
          window.clearTimeout(timer)
          connecting = false
          conn.send({
            type: 'join',
            name,
            token: session.token,
          } satisfies ClientToHostMessage)
        })

        conn.on('data', (raw) => {
          if (guestRef.current !== session || session.conn !== conn) return
          if (!raw || typeof raw !== 'object') return
          const message = raw as HostToClientMessage

          if (message.type === 'joined') {
            markConnected()
            session.token = message.token
            setRoomCode(code)
            setLocalSeat(message.seat)
            window.localStorage.setItem(`wtm-room-${code}-token`, message.token)
            setPhase(session.localPlayerId !== null ? 'playing' : 'lobby')
            return
          }

          if (message.type === 'lobby') {
            markConnected()
            setLobby(message.lobby)
            if (guestRef.current === session && !session.localPlayerId) {
              setPhase('lobby')
            }
            return
          }

          if (message.type === 'game_start') {
            markConnected()
            session.localPlayerId = message.playerId
            setLocalPlayerId(message.playerId)
            setPhase('playing')
            gameCallbackRef.current(message.state)
            return
          }

          if (message.type === 'state') {
            markConnected()
            gameCallbackRef.current(message.state)
            return
          }

          if (message.type === 'coop_offer') {
            setIncomingCooperation(message.offer)
            return
          }

          if (message.type === 'coop_result') {
            setIncomingCooperation(null)
            return
          }

          if (message.type === 'trade_offer') {
            setIncomingTrade(message.offer)
            return
          }

          if (message.type === 'trade_watch') {
            setWatchingTrade(message.offer)
            return
          }

          if (message.type === 'trade_result') {
            setIncomingTrade(null)
            setWatchingTrade(null)
            return
          }

          if (message.type === 'error') {
            failConnection(message.message)
            return
          }

          if (message.type === 'host_left') {
            failConnection('房主已经离开房间。')
          }
        })

        conn.on('close', () => {
          window.clearTimeout(timer)
          if (guestRef.current !== session || session.conn !== conn || closedByHost) {
            return
          }
          connecting = false
          scheduleReconnect()
        })

        conn.on('error', () => {
          window.clearTimeout(timer)
          if (guestRef.current !== session || session.conn !== conn || closedByHost) {
            return
          }
          connecting = false
          scheduleReconnect()
        })
      }

      peer.on('open', () => {
        if (guestRef.current !== session) return
        connectGuest()
      })

      peer.on('disconnected', () => {
        if (guestRef.current !== session || closedByHost) return
        setConnectionNotice('联机服务连接中断，正在重连…')
        try {
          peer.reconnect()
        } catch {
          // retry below
        }
        scheduleReconnect()
      })

      peer.on('error', (err) => {
        if (guestRef.current !== session || closedByHost) return
        if (
          err.type === 'peer-unavailable' ||
          err.type === 'network' ||
          err.type === 'server-error' ||
          err.type === 'socket-error'
        ) {
          scheduleReconnect()
          return
        }
        failConnection(
          err.type === 'unavailable-id'
            ? '联机连接冲突，请重新加入房间。'
            : '联机连接失败，请重试。',
        )
      })
    },
    [resetSession],
  )

  const toggleReady = useCallback((ready: boolean) => {
    const guest = guestRef.current
    if (guest?.conn?.open) {
      guest.conn.send({ type: 'ready', ready } satisfies ClientToHostMessage)
    }
  }, [])

  const startGame = useCallback(() => {
    if (hostRef.current) startHostGame()
  }, [startHostGame])

  const proposeCooperation = useCallback(() => {
    const host = hostRef.current
    if (host?.game) {
      const invite = host.game.cooperationInvite
      if (
        host.game.phase !== 'roll' ||
        !invite ||
        invite.initiatorId !== 0
      ) {
        return
      }
      routeCooperationOffer({
        id: actionId(),
        initiatorId: invite.initiatorId,
        partnerId: invite.partnerId,
      })
      return
    }

    const guest = guestRef.current
    if (guest?.conn?.open) {
      guest.conn.send({ type: 'coop_propose' } satisfies ClientToHostMessage)
    }
  }, [routeCooperationOffer])

  const respondCooperation = useCallback(
    (accept: boolean) => {
      const host = hostRef.current
      if (host) {
        resolveHostCooperation(accept)
        return
      }

      const guest = guestRef.current
      const offer = incomingCooperation
      if (guest?.conn?.open && offer) {
        guest.conn.send({
          type: 'coop_respond',
          offerId: offer.id,
          accept,
        } satisfies ClientToHostMessage)
        setIncomingCooperation(null)
      }
    },
    [incomingCooperation, resolveHostCooperation],
  )

  const proposeTrade = useCallback(
    (proposal: TradeProposal) => {
      const host = hostRef.current
      if (host?.game) {
        const debtTrade =
          host.game.pending?.type === 'deficit' &&
          host.game.pending.debtorId === 0
        if (!debtTrade && (host.game.phase !== 'roll' || host.game.current !== 0)) {
          return
        }
        const target = host.game.players[proposal.toId]
        if (!target || target.bankrupt || target.id === 0) return
        routeTradeOffer({
          id: actionId(),
          fromId: 0,
          toId: target.id,
          offerCash: Math.max(0, Math.floor(Number(proposal.offerCash) || 0)),
          requestCash: Math.max(
            0,
            Math.floor(Number(proposal.requestCash) || 0),
          ),
          offerTiles: [...new Set(proposal.offerTiles)],
          requestTiles: [...new Set(proposal.requestTiles)],
          offerTravelPasses: Math.max(
            0,
            Math.floor(Number(proposal.offerTravelPasses) || 0),
          ),
          requestTravelPasses: Math.max(
            0,
            Math.floor(Number(proposal.requestTravelPasses) || 0),
          ),
          offerJailCards: Math.max(
            0,
            Math.floor(Number(proposal.offerJailCards) || 0),
          ),
          requestJailCards: Math.max(
            0,
            Math.floor(Number(proposal.requestJailCards) || 0),
          ),
          offerConnectionCards: Math.max(
            0,
            Math.floor(Number(proposal.offerConnectionCards) || 0),
          ),
          requestConnectionCards: Math.max(
            0,
            Math.floor(Number(proposal.requestConnectionCards) || 0),
          ),
        })
        return
      }

      const guest = guestRef.current
      if (guest?.conn?.open) {
        if (guest.localPlayerId !== null) {
          setWatchingTrade({
            id: actionId(),
            fromId: guest.localPlayerId,
            toId: proposal.toId,
            offerCash: Math.max(0, Math.floor(Number(proposal.offerCash) || 0)),
            requestCash: Math.max(
              0,
              Math.floor(Number(proposal.requestCash) || 0),
            ),
            offerTiles: [...new Set(proposal.offerTiles)],
            requestTiles: [...new Set(proposal.requestTiles)],
            offerTravelPasses: Math.max(
              0,
              Math.floor(Number(proposal.offerTravelPasses) || 0),
            ),
            requestTravelPasses: Math.max(
              0,
              Math.floor(Number(proposal.requestTravelPasses) || 0),
            ),
            offerJailCards: Math.max(
              0,
              Math.floor(Number(proposal.offerJailCards) || 0),
            ),
            requestJailCards: Math.max(
              0,
              Math.floor(Number(proposal.requestJailCards) || 0),
            ),
            offerConnectionCards: Math.max(
              0,
              Math.floor(Number(proposal.offerConnectionCards) || 0),
            ),
            requestConnectionCards: Math.max(
              0,
              Math.floor(Number(proposal.requestConnectionCards) || 0),
            ),
          })
        }
        guest.conn.send({
          type: 'trade_propose',
          proposal,
        } satisfies ClientToHostMessage)
      }
    },
    [routeTradeOffer],
  )

  const respondTrade = useCallback(
    (accept: boolean) => {
      const host = hostRef.current
      if (host) {
        resolveHostTrade(accept)
        return
      }

      const guest = guestRef.current
      const offer = incomingTrade
      if (guest?.conn?.open && offer) {
        guest.conn.send({
          type: 'trade_respond',
          offerId: offer.id,
          accept,
        } satisfies ClientToHostMessage)
        setIncomingTrade(null)
        setWatchingTrade(null)
      }
    },
    [incomingTrade, resolveHostTrade],
  )

  const sendAction = useCallback(
    (action: Action) => {
      const host = hostRef.current
      if (host) {
        applyHostAction(0, action, actionId())
        return
      }
      const guest = guestRef.current
      if (guest?.conn?.open) {
        guest.conn.send({
          type: 'action',
          actionId: actionId(),
          action,
        } satisfies ClientToHostMessage)
      }
    },
    [applyHostAction],
  )

  const leaveRoom = useCallback(() => {
    const host = hostRef.current
    if (host) {
      for (const guest of host.guests) {
        if (guest.connected) {
          try {
            guest.conn.send({ type: 'host_left' } satisfies HostToClientMessage)
          } catch {
            // ignore
          }
        }
      }
    }
    const guest = guestRef.current
    if (guest?.conn?.open) {
      try {
        guest.conn.send({ type: 'leave' } satisfies ClientToHostMessage)
      } catch {
        // ignore
      }
    }
    resetSession(true)
  }, [resetSession])

  return {
    phase,
    isHost,
    roomCode,
    lobby,
    localPlayerId,
    localSeat,
    error,
    connectionNotice,
    createRoom,
    joinRoom,
    toggleReady,
    startGame,
    sendAction,
    leaveRoom,
    incomingCooperation,
    proposeCooperation,
    respondCooperation,
    incomingTrade,
    watchingTrade,
    proposeTrade,
    respondTrade,
  }
}
