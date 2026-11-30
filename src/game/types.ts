export type GroupId =
  | 'spain'
  | 'brazil'
  | 'italy'
  | 'japan'
  | 'china'
  | 'france'
  | 'uk'
  | 'germany'
  | 'usa'

export type GameMode = 'classic' | 'bank'

export type TileType =
  | 'go'
  | 'property'
  | 'chance'
  | 'chest'
  | 'bonus'
  | 'tax'
  | 'jail'
  | 'travel'
  | 'gotojail'

export interface TileDef {
  id: number
  type: TileType
  name: string
  en?: string
  group?: GroupId
  price?: number
  rent?: number
  amount?: number
  /** percent = 按现金比例征收；vat = 使用全局递增税额。 */
  taxMode?: 'percent' | 'vat'
  taxPercent?: number
}

export interface Player {
  id: number
  name: string
  color: string
  cash: number
  pos: number
  inJail: boolean
  jailTurns: number
  jailCards: number
  travelPasses: number
  fastForwardCards: number
  connectionCards: number
  connectionStage: 'skip' | 'travel' | null
  forceRollTwelve: boolean
  bankrupt: boolean
  tradeBonusRound: number
  forcedBuysUsed: number
}

export interface RentShare {
  ownerId: number
  beneficiaryId: number
  percent: number
}

export interface RentImmunity {
  playerId: number
  groupId: GroupId
  expiresRound: number
}

export interface Cooperation {
  memberIds: number[]
  startedRound: number
  /** 成立时的财富榜首与总资产，用于判断成员是否已经反超。 */
  leaderId: number | null
  leaderTotal: number
}

export interface CooperationInvite {
  leaderId: number
  initiatorId: number
  partnerId: number
  checkedRound: number
}

export interface WealthEntry {
  playerId: number
  total: number
}

export interface MaintenanceFee {
  playerId: number
  amount: number
  cash: number
  tileCount: number
}

export interface DebtDividend {
  fromId: number
  toId: number
  amount: number
}

export type DeficitResume =
  | { kind: 'ack'; text: string; dividend?: DebtDividend }
  | { kind: 'end-turn' }
  | { kind: 'maintenance'; round: number; fees: MaintenanceFee[]; index: number }
  | { kind: 'bail'; moveSteps?: number }

export interface GameOptions {
  mode?: GameMode
  bankName?: string
  bankColor?: string
}

export interface BankState {
  reserve: number
  land: number[]
  offerTileId: number | null
  offerPrice: number
  rewardedGroups: GroupId[]
  lastDividend: number
  policyDeck: string[]
  policyCard: string | null
  lastPolicy: string | null
  buildFrozenRound: number | null
  dividendHalfRound: number | null
  tollBoostRound: number | null
  name: string
  color: string
}

export type Pending =
  | { type: 'buy'; tileId: number; note: string }
  | {
      type: 'bankLand'
      tileId: number
      price: number
      toll: number
      note: string
    }
  | { type: 'ack'; text: string }
  | {
      type: 'card'
      kind: 'chance' | 'chest'
      cardId: string
      text: string
      note: string
    }
  | {
      type: 'auction'
      tileId: number
      highBid: number
      highBidder: number | null
      activeIds: number[]
      turnId: number
      step: number
      special?: boolean
    }
  | { type: 'travel'; tileId: number; note: string; free?: boolean }
  | { type: 'cardBlock'; cardId: string; text: string; note: string }
  | { type: 'cardParity'; cardId: string; text: string; note: string }
  | {
      type: 'cardDuel'
      cardId: string
      text: string
      note: string
      stage: 'tile' | 'opponent'
      tileId?: number
    }
  | { type: 'maintenance'; round: number; fees: MaintenanceFee[] }
  | {
      type: 'deficit'
      debtorId: number
      amount: number
      creditorId: number | null
      reason: string
      resume: DeficitResume
    }
  | null

export interface GameState {
  mode: GameMode
  bank: BankState | null
  winnerSide: 'bank' | 'tycoons' | null
  players: Player[]
  current: number
  phase: 'bank' | 'roll' | 'pending' | 'gameover'
  dice: [number, number] | null
  rollSeq: number
  doublesCount: number
  extraRoll: boolean
  ownership: Record<number, number | null>
  houses: Record<number, number>
  mortgaged: Record<number, boolean>
  rentShares: Partial<Record<GroupId, RentShare>>
  rentImmunities: RentImmunity[]
  chanceDeck: string[]
  blockedTiles: Record<number, number>
  doubleLossArmed: boolean
  doubleGainArmed: boolean
  /** 增值税当前税额，随每次缴纳上调。 */
  vatAmount: number
  /** 1 = 顺时针；-1 = 逆时针。 */
  direction: 1 | -1
  wealthRanking: WealthEntry[]
  cooperation: Cooperation | null
  cooperationInvite: CooperationInvite | null
  pending: Pending
  log: string[]
  winner: number | null
  round: number
  maxRounds: number
  turnCount: number
  endReason: 'last-standing' | 'rounds' | 'bank-collapse' | 'bank-survived' | null
}

export type Action =
  | { type: 'ROLL' }
  | { type: 'BUY' }
  | { type: 'SKIP' }
  | { type: 'END_TURN' }
  | { type: 'PAY_BAIL' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'RESOLVE_CARD' }
  | { type: 'CHOOSE_BLOCK_TILE'; tileId: number }
  | { type: 'CHOOSE_CARD_PARITY'; choice: 'odd' | 'even' }
  | { type: 'CHOOSE_DUEL_TILE'; tileId: number }
  | { type: 'CHOOSE_DUEL_OPPONENT'; opponentId: number }
  | { type: 'USE_FAST_FORWARD' }
  | { type: 'USE_CONNECTION_CARD' }
  | { type: 'SKIP_CONNECTION_TURN' }
  | { type: 'BUILD'; tileId: number }
  | { type: 'SELL_HOUSE'; tileId: number }
  | { type: 'MORTGAGE'; tileId: number }
  | { type: 'UNMORTGAGE'; tileId: number }
  | {
      type: 'TRADE'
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
  | { type: 'BID'; bidderId?: number; increment?: number }
  | { type: 'AUCTION_PASS'; bidderId?: number }
  | { type: 'FORCE_BUY'; tileId: number }
  | { type: 'TRAVEL'; tileId: number; usePass?: boolean }
  | { type: 'TRAVEL_DECLINE' }
  | { type: 'BANK_OFFER'; tileId: number; price: number }
  | { type: 'BANK_SKIP_OFFER' }
  | { type: 'BANK_PLAY_POLICY' }
  | { type: 'BANK_SKIP_POLICY' }
  | { type: 'BUY_BANK_OFFER' }
  | { type: 'BUY_BANK_LAND' }
  | { type: 'PAY_BANK_TOLL' }
  | { type: 'CONFIRM_MAINTENANCE' }
  | { type: 'SETTLE_DEFICIT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'START_COOPERATION'; initiatorId: number; partnerId: number }
  | { type: 'REJECT_COOPERATION'; initiatorId: number; partnerId: number }
  | { type: 'END_COOPERATION'; playerId: number }
