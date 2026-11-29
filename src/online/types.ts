import type { Action, GameState } from '../game/types'

export const ONLINE_PLAYER_COLORS = ['#D95D4E', '#2F7A76', '#C58B2A', '#7A6A9A']
export const MIN_ONLINE_PLAYERS = 2
export const MAX_ONLINE_PLAYERS = 4

export interface LobbyPlayerView {
  seat: number
  name: string
  color: string
  ready: boolean
  connected: boolean
  isHost: boolean
}

export interface LobbyView {
  roomCode: string
  players: LobbyPlayerView[]
  canStart: boolean
  minPlayers: number
  maxPlayers: number
}

export interface CooperationOffer {
  id: string
  initiatorId: number
  partnerId: number
}

export interface TradeOffer {
  id: string
  fromId: number
  toId: number
  offerCash: number
  requestCash: number
  offerTiles: number[]
  requestTiles: number[]
  offerTravelPasses?: number
  requestTravelPasses?: number
  offerJailCards?: number
  requestJailCards?: number
  offerConnectionCards?: number
  requestConnectionCards?: number
}

export interface TradeProposal {
  toId: number
  offerCash: number
  requestCash: number
  offerTiles: number[]
  requestTiles: number[]
  offerTravelPasses?: number
  requestTravelPasses?: number
  offerJailCards?: number
  requestJailCards?: number
  offerConnectionCards?: number
  requestConnectionCards?: number
}

export type OnlinePhase =
  | 'idle'
  | 'creating'
  | 'hosting'
  | 'joining'
  | 'lobby'
  | 'playing'
  | 'error'

export type ClientToHostMessage =
  | { type: 'join'; name: string; token?: string }
  | { type: 'ready'; ready: boolean }
  | { type: 'action'; actionId: string; action: Action }
  | { type: 'coop_propose' }
  | { type: 'coop_respond'; offerId: string; accept: boolean }
  | { type: 'trade_propose'; proposal: TradeProposal }
  | { type: 'trade_respond'; offerId: string; accept: boolean }
  | { type: 'leave' }

export type HostToClientMessage =
  | {
      type: 'joined'
      seat: number
      token: string
      lobby: LobbyView
    }
  | { type: 'lobby'; lobby: LobbyView }
  | { type: 'game_start'; state: GameState; playerId: number }
  | { type: 'state'; state: GameState }
  | { type: 'coop_offer'; offer: CooperationOffer }
  | { type: 'coop_result'; accepted: boolean }
  | { type: 'trade_offer'; offer: TradeOffer }
  | { type: 'trade_watch'; offer: TradeOffer | null }
  | { type: 'trade_result'; accepted: boolean }
  | { type: 'error'; message: string }
  | { type: 'host_left' }
