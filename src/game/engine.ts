import {
  BANK_DIVIDEND_RATE,
  BANK_GROUP_BONUS,
  BANK_GROUP_DIVIDEND_MULTIPLIER,
  BANK_LAND_TOLL_MIN,
  BANK_LAND_TOLL_RATE,
  BANK_MAX_ROUNDS,
  BANK_STARTING_RESERVE,
  BANK_TYCOON_START_CASH,
  BOARD,
  COOPERATION_RENT_MULTIPLIER,
  COOPERATION_TRIGGER_RATIO,
  FORCED_BUY_COMPENSATION_PERCENT,
  FORCED_BUY_LIMIT,
  GO_POS,
  GO_SALARY,
  GROUP_INFO,
  GROUP_ORDER,
  GROUP_TILES,
  HOTEL_LEVEL,
  HOUSE_RENT_MULTIPLIER,
  INCOME_TAX_PERCENT,
  JAIL_FINE,
  JAIL_POS,
  MONOPOLY_DIVIDEND_PERCENT,
  RENT_IMMUNITY_ROUNDS,
  RENT_MULTIPLIER,
  RENT_REDUCTION,
  START_CASH,
  TRADE_BONUS,
  TRAVEL_COST,
  VAT_CAP,
  VAT_START,
  VAT_STEP,
  buildCost,
  forcedBuyMultiplier,
  forcedBuyPrice,
  houseInvestment,
  propertyCurrentValue,
  maintenanceIntervalFor,
  maintenanceRateFor,
  maxRoundsFor,
  mortgageValue,
  sellHouseValue,
} from './board'
import {
  CHANCE_DECK_INITIAL,
  drawCard,
  drawChanceCard,
  findCard,
  type CardDef,
} from './cards'
import { BANK_POLICY_DECK, bankPolicyById } from './bank'
import type {
  Action,
  Cooperation,
  DebtDividend,
  DeficitResume,
  GameOptions,
  GameState,
  GroupId,
  MaintenanceFee,
  Pending,
  Player,
  TileDef,
} from './types'

const d6 = () => Math.floor(Math.random() * 6) + 1

interface Ctx {
  msgs: string[]
}

export function createGame(
  names: string[],
  colors: string[],
  options: GameOptions = {},
): GameState {
  const mode = options.mode ?? 'classic'
  const bankMode = mode === 'bank'
  const players: Player[] = names.map((name, i) => ({
    id: i,
    name,
    color: colors[i] ?? '#8a6a45',
    cash: bankMode ? BANK_TYCOON_START_CASH : START_CASH,
    pos: GO_POS,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    travelPasses: 0,
    fastForwardCards: 0,
    connectionCards: 0,
    connectionStage: null,
    forceRollTwelve: false,
    bankrupt: false,
    tradeBonusRound: -1,
    forcedBuysUsed: 0,
  }))

  const ownership: Record<number, number | null> = {}
  const houses: Record<number, number> = {}
  const mortgaged: Record<number, boolean> = {}
  for (const tile of BOARD) {
    if (tile.type === 'property') {
      ownership[tile.id] = null
      houses[tile.id] = 0
      mortgaged[tile.id] = false
    }
  }

  const bankLand = BOARD.filter((tile) => tile.type === 'property').map(
    (tile) => tile.id,
  )

  const state: GameState = {
    mode,
    bank: bankMode
      ? {
          reserve: BANK_STARTING_RESERVE,
          land: bankLand,
          offerTileId: null,
          offerPrice: 0,
          rewardedGroups: [],
          lastDividend: 0,
          policyDeck: [...BANK_POLICY_DECK],
          policyCard: null,
          lastPolicy: null,
          buildFrozenRound: null,
          dividendHalfRound: null,
          tollBoostRound: null,
          name: options.bankName?.trim() || '银行',
          color: options.bankColor ?? '#B58A3C',
        }
      : null,
    winnerSide: null,
    players,
    current: 0,
    phase: bankMode ? 'bank' : 'roll',
    dice: null,
    rollSeq: 0,
    doublesCount: 0,
    extraRoll: false,
    ownership,
    houses,
    mortgaged,
    rentShares: {},
    rentImmunities: [],
    chanceDeck: [...CHANCE_DECK_INITIAL],
    blockedTiles: {},
    doubleLossArmed: false,
    doubleGainArmed: false,
    vatAmount: VAT_START,
    direction: 1,
    wealthRanking: [],
    cooperation: null,
    cooperationInvite: null,
    pending: null,
    log: bankMode
      ? [
          `银行危机开始，${options.bankName?.trim() || '银行'} 先挂牌土地。`,
        ]
      : [`游戏开始，${players[0].name} 先手。`],
    winner: null,
    round: 1,
    maxRounds: bankMode ? BANK_MAX_ROUNDS : maxRoundsFor(players.length),
    turnCount: 0,
    endReason: null,
  }

  drawBankPolicy(state)
  refreshWealthRanking(state)
  return state
}

export function netWorth(state: GameState, playerId: number): number {
  const player = state.players[playerId]
  let total = player.cash
  for (const [tileId, ownerId] of Object.entries(state.ownership)) {
    if (ownerId !== playerId) continue
    const id = Number(tileId)
    const tile = BOARD[id]
    total += tile.price ?? 0
    total += houseInvestment(tile, state.houses[id] ?? 0)
  }
  return total
}

function cooperationPartnerOf(state: GameState, playerId: number): number | null {
  if (!state.cooperation) return null
  const index = state.cooperation.memberIds.indexOf(playerId)
  if (index === -1) return null
  return state.cooperation.memberIds[index === 0 ? 1 : 0] ?? null
}

function isCooperationPartner(state: GameState, playerId: number, otherId: number): boolean {
  return cooperationPartnerOf(state, playerId) === otherId
}

/**
 * 一名玩家是否“集齐”该组：
 * 普通情况下需要自己拥有全部城市；联合阵线期间，两人合计拥有即可。
 */
function groupCompleteFor(state: GameState, group: GroupId, playerId: number): boolean {
  const partnerId = cooperationPartnerOf(state, playerId)
  return GROUP_TILES[group].every((id) => {
    const ownerId = state.ownership[id]
    return ownerId === playerId || (partnerId !== null && ownerId === partnerId)
  })
}

function refreshWealthRanking(state: GameState): void {
  const entries = state.players
    .filter((player) => !player.bankrupt)
    .map((player) => ({
      playerId: player.id,
      total: netWorth(state, player.id),
    }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        state.players[b.playerId].cash - state.players[a.playerId].cash ||
        a.playerId - b.playerId,
    )

  state.wealthRanking = entries

  if (state.cooperation) {
    const surpassed = state.cooperation.memberIds
      .map((id) => entries.find((entry) => entry.playerId === id))
      .find(
        (entry) => entry !== undefined && entry.total > state.cooperation!.leaderTotal,
      )
    if (surpassed) {
      const member = state.players[surpassed.playerId]
      const leader =
        state.cooperation.leaderId !== null
          ? state.players[state.cooperation.leaderId]
          : null
      state.cooperation = null
      state.cooperationInvite = null
      addLog(
        state,
        `联合阵线自动解除：${member.name} 的资产已超过成立时的首富${
          leader ? ` ${leader.name}` : ''
        }。`,
      )
      return
    }
  }

  if (state.cooperation || entries.length < 3) {
    state.cooperationInvite = null
    return
  }

  const leader = entries[0]
  const second = entries[1]
  const last = entries[entries.length - 1]
  const partner = entries[entries.length - 2]

  if (
    leader.total > 0 &&
    leader.total > second.total * COOPERATION_TRIGGER_RATIO
  ) {
    state.cooperationInvite = {
      leaderId: leader.playerId,
      initiatorId: last.playerId,
      partnerId: partner.playerId,
      checkedRound: state.round,
    }
  } else {
    state.cooperationInvite = null
  }
}

export function reduce(state: GameState, action: Action): GameState {
  if (state.phase === 'gameover') return state
  const s = structuredClone(state)

  switch (action.type) {
    case 'ROLL':
      return doRoll(s)
    case 'BUY':
      return doBuy(s)
    case 'SKIP':
      return doSkip(s)
    case 'END_TURN':
      return doEndTurn(s)
    case 'PAY_BAIL':
      return doPayBail(s)
    case 'USE_JAIL_CARD':
      return doUseJailCard(s)
    case 'RESOLVE_CARD':
      return doResolveCard(s)
    case 'CHOOSE_BLOCK_TILE':
      return doChooseBlockTile(s, action.tileId)
    case 'CHOOSE_CARD_PARITY':
      return doChooseCardParity(s, action.choice)
    case 'CHOOSE_DUEL_TILE':
      return doChooseDuelTile(s, action.tileId)
    case 'CHOOSE_DUEL_OPPONENT':
      return doChooseDuelOpponent(s, action.opponentId)
    case 'USE_FAST_FORWARD':
      return doUseFastForward(s)
    case 'USE_CONNECTION_CARD':
      return doUseConnectionCard(s)
    case 'SKIP_CONNECTION_TURN':
      return doSkipConnectionTurn(s)
    case 'BUILD':
      return doBuild(s, action.tileId)
    case 'SELL_HOUSE':
      return doSellHouse(s, action.tileId)
    case 'MORTGAGE':
      return doMortgage(s, action.tileId)
    case 'UNMORTGAGE':
      return doUnmortgage(s, action.tileId)
    case 'TRADE':
      return doTrade(s, action)
    case 'BID':
      return doBid(s, action)
    case 'AUCTION_PASS':
      return doPassAuction(s, action)
    case 'FORCE_BUY':
      return doForceBuy(s, action.tileId)
    case 'TRAVEL':
      return doTravel(s, action.tileId, action.usePass)
    case 'TRAVEL_DECLINE':
      return doDeclineTravel(s)
    case 'BANK_OFFER':
      return doBankOffer(s, action.tileId, action.price)
    case 'BANK_SKIP_OFFER':
      return doBankSkipOffer(s)
    case 'BANK_PLAY_POLICY':
      return doPlayBankPolicy(s)
    case 'BANK_SKIP_POLICY':
      return doSkipBankPolicy(s)
    case 'BUY_BANK_OFFER':
      return doBuyBankOffer(s)
    case 'BUY_BANK_LAND':
      return doBuyBankLand(s)
    case 'PAY_BANK_TOLL':
      return doPayBankToll(s)
    case 'CONFIRM_MAINTENANCE':
      return doConfirmMaintenance(s)
    case 'SETTLE_DEFICIT':
      return doSettleDeficit(s)
    case 'DECLARE_BANKRUPTCY':
      return doDeclareBankruptcy(s)
    case 'START_COOPERATION':
      return doStartCooperation(s, action)
    case 'REJECT_COOPERATION':
      return doRejectCooperation(s, action)
    case 'END_COOPERATION':
      return doEndCooperation(s, action)
  }
}

function currentPlayer(s: GameState): Player {
  return s.players[s.current]
}

function addLog(s: GameState, message: string) {
  s.log.push(message)
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80)
}

function endBankGame(s: GameState, winnerSide: 'bank' | 'tycoons') {
  if (s.phase === 'gameover') return
  s.phase = 'gameover'
  s.winnerSide = winnerSide
  s.winner = null
  s.pending = null
  s.endReason = winnerSide === 'tycoons' ? 'bank-collapse' : 'bank-survived'
  addLog(
    s,
    winnerSide === 'tycoons'
      ? '银行金库见底，富翁团队赢得银行危机！'
      : '银行撑过了最后期限，未能清盘的富翁团队失败。',
  )
}

function bankCredit(s: GameState, amount: number, reason: string) {
  if (s.mode !== 'bank' || !s.bank || amount <= 0) return
  s.bank.reserve += amount
  addLog(s, `${s.bank.name}金库 +$${amount}（${reason}）。`)
}

function bankDebit(s: GameState, amount: number, reason: string): boolean {
  if (s.mode !== 'bank' || !s.bank || amount <= 0) return true
  if (s.bank.reserve < amount) {
    s.bank.reserve = 0
    endBankGame(s, 'tycoons')
    return false
  }
  s.bank.reserve -= amount
  addLog(s, `${s.bank.name}金库 -$${amount}（${reason}）。`)
  return true
}

function isBankLand(s: GameState, tileId: number): boolean {
  return s.mode === 'bank' && Boolean(s.bank?.land.includes(tileId))
}

function bankLandToll(s: GameState, tile: TileDef): number {
  const base = Math.max(
    BANK_LAND_TOLL_MIN,
    Math.round((tile.price ?? 0) * BANK_LAND_TOLL_RATE),
  )
  return s.bank?.tollBoostRound === s.round
    ? Math.round(base * 1.5)
    : base
}

function teamGroupComplete(s: GameState, group: GroupId): boolean {
  return GROUP_TILES[group].every((id) => s.ownership[id] !== null)
}

function firstActiveTycoon(s: GameState): number {
  const index = s.players.findIndex((player) => !player.bankrupt)
  return index >= 0 ? index : 0
}

function drawBankPolicy(s: GameState) {
  if (s.mode !== 'bank' || !s.bank || s.bank.policyCard) return
  if (s.bank.policyDeck.length === 0) {
    s.bank.policyDeck = [...BANK_POLICY_DECK]
  }
  const index = Math.floor(Math.random() * s.bank.policyDeck.length)
  const cardId = s.bank.policyDeck[index]
  s.bank.policyDeck = [
    ...s.bank.policyDeck.slice(0, index),
    ...s.bank.policyDeck.slice(index + 1),
  ]
  s.bank.policyCard = cardId
  const card = bankPolicyById(cardId)
  if (card) addLog(s, `${s.bank.name} 抽到政策「${card.name}」。`)
}

function beginTycoonTurn(s: GameState, next: number) {
  s.current = next
  const nextPlayer = s.players[next]
  if (nextPlayer.connectionStage === 'travel') {
    s.pending = {
      type: 'travel',
      tileId: nextPlayer.pos,
      note: '关系户：选择任意一个格子直接抵达。',
      free: true,
    }
    s.phase = 'pending'
    addLog(s, `${nextPlayer.name} 使用「关系户」，可任选一个格子抵达。`)
    return
  }
  s.phase = 'roll'
  addLog(s, `轮到 ${nextPlayer.name}。`)
}

function setAck(s: GameState, text: string) {
  s.pending = { type: 'ack', text }
  s.phase = 'pending'
}

/* ------------------------------- turn flow ------------------------------- */

function doRoll(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (p.connectionStage) return s
  if (p.bankrupt) {
    advance(s)
    return s
  }

  let d1 = d6()
  let d2 = d6()
  if (p.forceRollTwelve) {
    d1 = 6
    d2 = 6
    p.forceRollTwelve = false
    addLog(s, `${p.name} 的「火速前进」生效，掷出 6+6。`)
  }
  s.dice = [d1, d2]
  s.rollSeq += 1

  if (p.inJail) {
    rollInJail(s, p, d1, d2)
    return s
  }

  const isDouble = d1 === d2
  if (isDouble) {
    s.doublesCount += 1
    if (s.doublesCount >= 3) {
      s.doublesCount = 0
      s.extraRoll = false
      sendToJail(s, p)
      addLog(s, `${p.name} 连续三次掷出双数，被送进监狱！`)
      setAck(s, `${p.name} 连续三次掷出双数，直接被送进监狱。`)
      return s
    }
    s.extraRoll = true
    addLog(s, `${p.name} 掷出双数 ${d1} + ${d2}，本次结算后可再掷一次。`)
  } else {
    s.extraRoll = false
    addLog(s, `${p.name} 掷出 ${d1} + ${d2} = ${d1 + d2}。`)
  }

  moveAndResolve(s, p, d1 + d2)
  return s
}

function rollInJail(s: GameState, p: Player, d1: number, d2: number) {
  if (d1 === d2) {
    p.inJail = false
    p.jailTurns = 0
    s.extraRoll = false
    addLog(s, `${p.name} 在监狱掷出双数，成功出狱并前进 ${d1 + d2} 格。`)
    moveAndResolve(s, p, d1 + d2)
    return
  }

  p.jailTurns += 1
  s.extraRoll = false

  if (p.jailTurns >= 3) {
    const paid = pay(s, p, JAIL_FINE, null, '缴纳保释金', {
      kind: 'bail',
      moveSteps: d1 + d2,
    })
    if (!paid) return
    p.inJail = false
    p.jailTurns = 0
    addLog(s, `${p.name} 三次未掷出双数，缴纳 $${JAIL_FINE} 保释金后出狱。`)
    moveAndResolve(s, p, d1 + d2)
    return
  }

  addLog(s, `${p.name} 未掷出双数，继续留在监狱（${p.jailTurns}/3）。`)
  setAck(
    s,
    `${p.name} 未掷出双数，继续留在监狱。还可以再试 ${3 - p.jailTurns} 次，或缴纳 $${JAIL_FINE} 保释金。`,
  )
}

function doPayBail(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (!p.inJail) return s

  const paid = pay(s, p, JAIL_FINE, null, '缴纳保释金', { kind: 'bail' })
  if (!paid) return s
  p.inJail = false
  p.jailTurns = 0
  addLog(s, `${p.name} 缴纳 $${JAIL_FINE} 保释金，走出监狱。`)
  return s
}

function doUseJailCard(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (!p.inJail || p.jailCards <= 0) return s
  p.jailCards -= 1
  p.inJail = false
  p.jailTurns = 0
  addLog(s, `${p.name} 使用「出狱卡」离开了监狱。`)
  return s
}

function doBankOffer(s: GameState, tileId: number, price: number): GameState {
  if (s.phase !== 'bank' || s.mode !== 'bank' || !s.bank) return s
  const tile = BOARD[tileId]
  if (!tile || tile.type !== 'property' || !s.bank.land.includes(tileId)) return s
  const offerPrice = Math.max(1, Math.floor(Number(price) || 0))
  if (!offerPrice) return s

  s.bank.offerTileId = tileId
  s.bank.offerPrice = offerPrice
  addLog(
    s,
    `${s.bank.name}挂牌「${tile.name}」，团队可支付 $${offerPrice} 买下。`,
  )
  beginTycoonTurn(s, firstActiveTycoon(s))
  return s
}

function doBankSkipOffer(s: GameState): GameState {
  if (s.phase !== 'bank' || s.mode !== 'bank' || !s.bank) return s
  s.bank.offerTileId = null
  s.bank.offerPrice = 0
  addLog(s, `${s.bank.name}本轮不挂牌，继续收取银行地产过路费。`)
  beginTycoonTurn(s, firstActiveTycoon(s))
  return s
}

function doPlayBankPolicy(s: GameState): GameState {
  if (s.phase !== 'bank' || s.mode !== 'bank' || !s.bank) return s
  const card = s.bank.policyCard
    ? bankPolicyById(s.bank.policyCard)
    : null
  if (!card) return s

  s.bank.policyCard = null
  s.bank.lastPolicy = card.name

  switch (card.id) {
    case 'propertyTax': {
      let total = 0
      for (const player of s.players) {
        if (player.bankrupt) continue
        let tax = 0
        for (const tile of BOARD) {
          if (
            tile.type !== 'property' ||
            s.ownership[tile.id] !== player.id
          ) {
            continue
          }
          const value =
            (tile.price ?? 0) +
            houseInvestment(tile, s.houses[tile.id] ?? 0)
          tax += Math.max(10, Math.round(value * 0.03))
        }
        const amount = Math.max(0, Math.min(player.cash, tax))
        if (amount <= 0) continue
        player.cash -= amount
        bankCredit(s, amount, `${player.name} 缴纳地产税`)
        total += amount
      }
      addLog(
        s,
        `${s.bank.name} 执行「地产税」，本轮共征收 $${total}。`,
      )
      return s
    }
    case 'freezeBuild':
      s.bank.buildFrozenRound = s.round
      addLog(s, `${s.bank.name} 执行「冻结建设」，本轮富翁不能盖房。`)
      return s
    case 'marketWinter':
      s.bank.dividendHalfRound = s.round
      addLog(s, `${s.bank.name} 执行「市场寒冬」，本轮托管收益减半。`)
      return s
    case 'tollSurge':
      s.bank.tollBoostRound = s.round
      addLog(s, `${s.bank.name} 执行「过路费上涨」，本轮银行地产过路费 +50%。`)
      return s
    case 'audit': {
      const target = [...s.players]
        .filter((player) => !player.bankrupt)
        .sort((a, b) => b.cash - a.cash)[0]
      if (!target) return s
      const amount = Math.max(
        0,
        Math.min(target.cash, Math.max(100, Math.round(target.cash * 0.1))),
      )
      if (amount <= 0) return s
      target.cash -= amount
      bankCredit(s, amount, `${target.name} 接受审计`)
      addLog(
        s,
        `${s.bank.name} 审计 ${target.name}，征收 $${amount}。`,
      )
      return s
    }
  }
  return s
}

function doSkipBankPolicy(s: GameState): GameState {
  if (s.phase !== 'bank' || s.mode !== 'bank' || !s.bank) return s
  if (!s.bank.policyCard) return s
  s.bank.policyCard = null
  addLog(s, `${s.bank.name} 跳过本轮政策卡。`)
  return s
}

function doBuyBankOffer(s: GameState): GameState {
  if (s.phase !== 'roll' || s.mode !== 'bank' || !s.bank) return s
  const tileId = s.bank.offerTileId
  if (tileId === null) return s
  const tile = BOARD[tileId]
  const p = currentPlayer(s)
  if (!tile || tile.type !== 'property' || !s.bank.land.includes(tileId)) return s
  const price = s.bank.offerPrice
  if (p.cash < price) return s

  p.cash -= price
  bankCredit(s, price, '出售挂牌地产')
  s.bank.land = s.bank.land.filter((id) => id !== tileId)
  s.bank.offerTileId = null
  s.bank.offerPrice = 0
  s.ownership[tileId] = p.id
  s.houses[tileId] = 0
  s.mortgaged[tileId] = false
  addLog(s, `${p.name} 以 $${price} 买下银行挂牌的「${tile.name}」。`)
  return s
}

function doBuyBankLand(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'bankLand') return s
  if (s.mode !== 'bank' || !s.bank) return s
  const pending = s.pending
  const tile = BOARD[pending.tileId]
  const p = currentPlayer(s)
  if (!tile || tile.type !== 'property' || p.cash < pending.price) return s
  if (!s.bank.land.includes(tile.id)) return s

  p.cash -= pending.price
  bankCredit(s, pending.price, '出售银行地产')
  s.bank.land = s.bank.land.filter((id) => id !== tile.id)
  if (s.bank.offerTileId === tile.id) {
    s.bank.offerTileId = null
    s.bank.offerPrice = 0
  }
  s.ownership[tile.id] = p.id
  s.houses[tile.id] = 0
  s.mortgaged[tile.id] = false
  s.pending = null
  addLog(s, `${p.name} 以 $${pending.price} 买下银行地产「${tile.name}」。`)
  endTurnOrContinue(s)
  return s
}

function doPayBankToll(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'bankLand') return s
  if (s.mode !== 'bank' || !s.bank) return s
  const pending = s.pending
  const tile = BOARD[pending.tileId]
  const p = currentPlayer(s)
  const text = `支付${s.bank.name}地租 $${pending.toll}，经过「${tile.name}」。`
  s.pending = null
  const paid = pay(s, p, pending.toll, null, `支付${s.bank.name}地租`, {
    kind: 'ack',
    text,
  })
  if (paid) setAck(s, text)
  return s
}

function doBuy(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'buy') return s
  const p = currentPlayer(s)
  const tile = BOARD[s.pending.tileId]
  if (tile.price == null || p.cash < tile.price) return s

  p.cash -= tile.price
  if (s.mode === 'bank') bankCredit(s, tile.price, '出售地产')
  s.ownership[tile.id] = p.id
  addLog(s, `${p.name} 以 $${tile.price} 买下了「${tile.name}」。`)
  s.pending = null
  endTurnOrContinue(s)
  return s
}

function doSkip(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'buy') return s
  const p = currentPlayer(s)
  const tile = BOARD[s.pending.tileId]
  addLog(s, `${p.name} 放弃购买「${tile.name}」，进入拍卖。`)
  s.pending = null
  startAuction(s, tile)
  return s
}

function doEndTurn(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'ack') return s
  s.pending = null
  endTurnOrContinue(s)
  return s
}

function doTravel(s: GameState, tileId: number, usePass = false): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'travel') return s

  const travelPending = s.pending
  const free = Boolean(travelPending.free)
  const p = currentPlayer(s)
  const tile = BOARD[tileId]
  if (!tile || tile.type === 'jail') return s
  if (!free && (usePass ? p.travelPasses <= 0 : p.cash < TRAVEL_COST)) return s

  let costText = ''
  if (free) {
    p.connectionStage = null
    p.inJail = false
    p.jailTurns = 0
    costText = '使用关系户，'
  } else if (usePass) {
    p.travelPasses -= 1
    costText = '使用免费旅游卡，'
  } else {
    p.cash -= TRAVEL_COST
    if (s.mode === 'bank') bankCredit(s, TRAVEL_COST, '旅游服务费')
    costText = `支付 $${TRAVEL_COST}，`
  }
  s.pending = null
  p.pos = tileId
  const actionText = `${costText}${free ? '' : '旅游'}前往「${tile.name}」。`
  const ctx: Ctx = { msgs: [actionText] }
  addLog(s, `${p.name} ${actionText}`)

  // 直接到达目的地，不额外领取经过起点的工资。
  if (tile.type !== 'travel') {
    resolveTile(s, p, tileId, 0, ctx)
  }

  if ((s.phase as GameState['phase']) === 'gameover') return s
  if (s.pending) return s
  if (p.bankrupt) {
    setAck(s, ctx.msgs.join(' ') || `${p.name} 破产出局。`)
    return s
  }

  setAck(s, ctx.msgs.join(' '))
  return s
}

function doDeclineTravel(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'travel') return s
  const free = Boolean(s.pending.free)
  const p = currentPlayer(s)
  s.pending = null
  if (free) {
    p.connectionStage = null
    p.inJail = false
    p.jailTurns = 0
    addLog(s, `${p.name} 放弃「关系户」的目的地，留在监狱。`)
    setAck(s, `${p.name} 放弃「关系户」的目的地。`)
    return s
  }
  addLog(s, `${p.name} 放弃旅游，留在原地。`)
  setAck(s, `${p.name} 放弃旅游，停在旅游格原地。`)
  return s
}

function doResolveCard(s: GameState): GameState {
  if (s.pending?.type !== 'card') return s

  const p = currentPlayer(s)
  const pendingCard = s.pending
  const card = findCard(pendingCard.kind, pendingCard.cardId)

  s.pending = null
  const ctx: Ctx = { msgs: [] }
  applyCard(s, p, card, 0, ctx)

  if (s.phase === 'gameover') return s
  if (s.pending) return s

  endTurnOrContinue(s)
  return s
}

function doChooseBlockTile(s: GameState, tileId: number): GameState {
  if (s.pending?.type !== 'cardBlock') return s
  const tile = BOARD[tileId]
  if (!tile || tile.type !== 'property') return s

  s.pending = null
  s.blockedTiles[tile.id] = s.round + 2
  addLog(s, `「${tile.name}」被过河拆桥封锁两个回合。`)
  setAck(s, `过河拆桥：封锁「${tile.name}」两个回合，期间无法购买、盖房或收租。`)
  return s
}

function doChooseCardParity(
  s: GameState,
  choice: 'odd' | 'even',
): GameState {
  if (s.pending?.type !== 'cardParity') return s
  const p = currentPlayer(s)
  const d1 = d6()
  const d2 = d6()
  const sum = d1 + d2
  const parity: 'odd' | 'even' = sum % 2 === 0 ? 'even' : 'odd'
  const won = parity === choice
  s.dice = [d1, d2]
  s.rollSeq += 1
  s.pending = null

  const choiceText = choice === 'odd' ? '奇数' : '偶数'
  const resultText = `${p.name} 选择${choiceText}，掷出 ${d1}+${d2}=${sum}（${
    parity === 'odd' ? '奇数' : '偶数'
  }）。`

  if (won) {
    gainCash(s, p, 200, '奇偶运获胜，获得')
    if (s.phase === 'gameover') return s
    setAck(s, `${resultText} 猜对了，获得 $200。`)
  } else {
    const text = `${resultText} 猜错了，支付 $200。`
    const paid = pay(s, p, 200, null, '奇偶运失败', {
      kind: 'ack',
      text,
    })
    if (paid) setAck(s, text)
  }
  return s
}

function doChooseDuelTile(s: GameState, tileId: number): GameState {
  if (s.pending?.type !== 'cardDuel' || s.pending.stage !== 'tile') return s
  const tile = BOARD[tileId]
  if (
    !tile ||
    tile.type !== 'property' ||
    s.ownership[tile.id] !== null ||
    isBankLand(s, tile.id)
  ) {
    return s
  }

  s.pending = { ...s.pending, stage: 'opponent', tileId }
  s.phase = 'pending'
  return s
}

function doChooseDuelOpponent(s: GameState, opponentId: number): GameState {
  if (s.pending?.type !== 'cardDuel' || s.pending.stage !== 'opponent') return s
  const p = currentPlayer(s)
  const opponent = s.players[opponentId]
  const tile =
    s.pending.tileId !== undefined ? BOARD[s.pending.tileId] : undefined
  if (
    !opponent ||
    opponent.bankrupt ||
    opponent.id === p.id ||
    !tile ||
    tile.type !== 'property' ||
    s.ownership[tile.id] !== null ||
    isBankLand(s, tile.id)
  ) {
    return s
  }

  s.pending = {
    type: 'auction',
    tileId: tile.id,
    highBid: 0,
    highBidder: null,
    activeIds: [p.id, opponent.id],
    turnId: p.id,
    step: 50,
    special: true,
  }
  s.phase = 'pending'
  addLog(
    s,
    `${p.name} 与 ${opponent.name} 为「${tile.name}」展开拍卖决斗（每次 +$50）。`,
  )
  return s
}

function doUseFastForward(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (p.fastForwardCards <= 0) return s

  p.fastForwardCards -= 1
  p.forceRollTwelve = true
  addLog(s, `${p.name} 使用了「火速前进」，下一次掷骰必定为 6+6。`)
  return s
}

function doUseConnectionCard(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (p.connectionCards <= 0 || p.connectionStage || p.inJail) return s

  p.connectionCards -= 1
  p.pos = JAIL_POS
  p.inJail = true
  p.jailTurns = 0
  p.connectionStage = 'skip'
  s.extraRoll = false
  s.doublesCount = 0
  addLog(
    s,
    `${p.name} 使用「关系户」直接进入监狱，下一回合只能跳过，再下一回合可任选目的地。`,
  )
  advance(s)
  return s
}

function doSkipConnectionTurn(s: GameState): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  if (p.connectionStage !== 'skip') return s
  p.connectionStage = 'travel'
  addLog(s, `${p.name} 使用「关系户」跳过本回合；下一回合可任选一个格子抵达。`)
  advance(s)
  return s
}

/* ------------------------------ property mgmt ---------------------------- */

function isTileBlocked(s: GameState, tileId: number): boolean {
  return (s.blockedTiles[tileId] ?? 0) > s.round
}

function doBuild(s: GameState, tileId: number): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  const tile = BOARD[tileId]
  if (tile.type !== 'property' || !tile.group) return s
  if (isTileBlocked(s, tile.id)) return s
  if (s.bank?.buildFrozenRound === s.round) return s

  const ownerId = s.ownership[tile.id]
  if (s.mode === 'bank') {
    if (ownerId !== p.id) return s
    if (!teamGroupComplete(s, tile.group)) return s
  } else {
    const partnerId = cooperationPartnerOf(s, p.id)
    if (ownerId !== p.id && (partnerId === null || ownerId !== partnerId)) return s
    if (!groupCompleteFor(s, tile.group, p.id)) return s
  }

  const tiles = GROUP_TILES[tile.group]
  if (tiles.some((id) => s.mortgaged[id])) return s

  const houses = s.houses[tile.id] ?? 0
  if (houses >= HOTEL_LEVEL) return s

  const minHouses = Math.min(...tiles.map((id) => s.houses[id] ?? 0))
  if (houses > minHouses) return s

  const partnerOwned = ownerId !== p.id
  const cost = buildCost(tile, partnerOwned, houses)
  if (p.cash < cost) return s

  p.cash -= cost
  if (s.mode === 'bank') bankCredit(s, cost, '建筑服务费')
  s.houses[tile.id] = houses + 1
  const levelText =
    houses + 1 === HOTEL_LEVEL
      ? '建起了旅馆'
      : `建了第 ${houses + 1} 栋房屋`
  addLog(
    s,
    partnerOwned
      ? `${p.name} 在盟友 ${s.players[ownerId].name} 的「${tile.name}」${levelText}（联合代建，支付 85% 费用 $${cost}）。`
      : `${p.name} 在「${tile.name}」${levelText}。`,
  )
  return s
}

function doSellHouse(s: GameState, tileId: number): GameState {
  const debt = s.pending?.type === 'deficit' ? s.pending : null
  if (s.phase !== 'roll' && !debt) return s
  const p = debt ? s.players[debt.debtorId] : currentPlayer(s)
  const tile = BOARD[tileId]
  if (tile.type !== 'property' || !tile.group) return s
  if (s.ownership[tile.id] !== p.id) return s

  const houses = s.houses[tile.id] ?? 0
  if (houses <= 0) return s

  const maxHouses = Math.max(...GROUP_TILES[tile.group].map((id) => s.houses[id] ?? 0))
  if (houses < maxHouses) return s

  const value = sellHouseValue(tile, houses)
  if (s.mode === 'bank' && !bankDebit(s, value, `${p.name} 卖出建筑`)) return s
  p.cash += value
  s.houses[tile.id] = houses - 1
  addLog(s, `${p.name} 卖掉了「${tile.name}」的一处建筑，获得 $${value}。`)
  return s
}

function doMortgage(s: GameState, tileId: number): GameState {
  const debt = s.pending?.type === 'deficit' ? s.pending : null
  if (s.phase !== 'roll' && !debt) return s
  const p = debt ? s.players[debt.debtorId] : currentPlayer(s)
  const tile = BOARD[tileId]
  if (tile.type !== 'property' || !tile.group) return s
  if (s.ownership[tile.id] !== p.id || s.mortgaged[tile.id]) return s
  if (GROUP_TILES[tile.group].some((id) => (s.houses[id] ?? 0) > 0)) return s

  const value = mortgageValue(tile)
  if (s.mode === 'bank' && !bankDebit(s, value, `${p.name} 抵押地产`)) return s
  p.cash += value
  s.mortgaged[tile.id] = true
  addLog(s, `${p.name} 抵押了「${tile.name}」，获得 $${value}。`)
  return s
}

function doUnmortgage(s: GameState, tileId: number): GameState {
  if (s.phase !== 'roll') return s
  const p = currentPlayer(s)
  const tile = BOARD[tileId]
  if (tile.type !== 'property' || !tile.group) return s
  if (s.ownership[tile.id] !== p.id || !s.mortgaged[tile.id]) return s

  const cost = Math.ceil(mortgageValue(tile) * 1.1)
  if (p.cash < cost) return s

  p.cash -= cost
  if (s.mode === 'bank') bankCredit(s, cost, `${p.name} 赎回地产`)
  s.mortgaged[tile.id] = false
  addLog(s, `${p.name} 赎回了「${tile.name}」，支付 $${cost}。`)
  return s
}

/* --------------------------------- trade --------------------------------- */

function doTrade(s: GameState, action: Extract<Action, { type: 'TRADE' }>): GameState {
  const debt = s.pending?.type === 'deficit' ? s.pending : null
  if (s.phase !== 'roll' && !debt) return s
  const from = debt ? s.players[debt.debtorId] : currentPlayer(s)
  const to = s.players[action.toId]
  if (!to || to.id === from.id || to.bankrupt || from.bankrupt) return s

  const offerCash = Math.max(0, Math.floor(Number(action.offerCash) || 0))
  const requestCash = Math.max(0, Math.floor(Number(action.requestCash) || 0))
  const offerTravelPasses = Math.max(
    0,
    Math.floor(Number(action.offerTravelPasses) || 0),
  )
  const requestTravelPasses = Math.max(
    0,
    Math.floor(Number(action.requestTravelPasses) || 0),
  )
  const offerJailCards = Math.max(0, Math.floor(Number(action.offerJailCards) || 0))
  const requestJailCards = Math.max(0, Math.floor(Number(action.requestJailCards) || 0))
  const offerConnectionCards = Math.max(
    0,
    Math.floor(Number(action.offerConnectionCards) || 0),
  )
  const requestConnectionCards = Math.max(
    0,
    Math.floor(Number(action.requestConnectionCards) || 0),
  )
  if (offerCash > Math.max(0, from.cash) || requestCash > to.cash) return s
  if (offerTravelPasses > from.travelPasses || requestTravelPasses > to.travelPasses) {
    return s
  }
  if (offerJailCards > from.jailCards || requestJailCards > to.jailCards) return s
  if (
    offerConnectionCards > from.connectionCards ||
    requestConnectionCards > to.connectionCards
  ) {
    return s
  }

  const offerTiles = [...new Set(action.offerTiles)]
  const requestTiles = [...new Set(action.requestTiles)]
  if (offerTiles.some((id) => requestTiles.includes(id))) return s
  if (
    offerTiles.length === 0 &&
    requestTiles.length === 0 &&
    offerCash === 0 &&
    requestCash === 0 &&
    offerTravelPasses === 0 &&
    requestTravelPasses === 0 &&
    offerJailCards === 0 &&
    requestJailCards === 0 &&
    offerConnectionCards === 0 &&
    requestConnectionCards === 0
  ) {
    return s
  }

  const hasBuildings = (tileId: number) => {
    const tile = BOARD[tileId]
    if (tile.type !== 'property' || !tile.group) return true
    return GROUP_TILES[tile.group].some((id) => (s.houses[id] ?? 0) > 0)
  }

  for (const id of offerTiles) {
    if (s.ownership[id] !== from.id || hasBuildings(id)) return s
  }
  for (const id of requestTiles) {
    if (s.ownership[id] !== to.id || hasBuildings(id)) return s
  }

  from.cash -= offerCash
  to.cash += offerCash
  to.cash -= requestCash
  from.cash += requestCash

  from.travelPasses -= offerTravelPasses
  to.travelPasses += offerTravelPasses
  to.travelPasses -= requestTravelPasses
  from.travelPasses += requestTravelPasses
  from.jailCards -= offerJailCards
  to.jailCards += offerJailCards
  to.jailCards -= requestJailCards
  from.jailCards += requestJailCards
  from.connectionCards -= offerConnectionCards
  to.connectionCards += offerConnectionCards
  to.connectionCards -= requestConnectionCards
  from.connectionCards += requestConnectionCards

  for (const id of offerTiles) s.ownership[id] = to.id
  for (const id of requestTiles) s.ownership[id] = from.id

  const offeredNames = offerTiles.map((id) => BOARD[id].name).join('、')
  const requestedNames = requestTiles.map((id) => BOARD[id].name).join('、')
  const parts: string[] = []
  if (offeredNames) parts.push(`${from.name} 给出 ${offeredNames}`)
  if (offerCash > 0) parts.push(`$${offerCash}`)
  if (offerTravelPasses > 0) parts.push(`免费旅游卡×${offerTravelPasses}`)
  if (offerJailCards > 0) parts.push(`出狱卡×${offerJailCards}`)
  if (offerConnectionCards > 0) parts.push(`关系户×${offerConnectionCards}`)
  const received: string[] = []
  if (requestedNames) received.push(requestedNames)
  if (requestCash > 0) received.push(`$${requestCash}`)
  if (requestTravelPasses > 0) received.push(`免费旅游卡×${requestTravelPasses}`)
  if (requestJailCards > 0) received.push(`出狱卡×${requestJailCards}`)
  if (requestConnectionCards > 0) received.push(`关系户×${requestConnectionCards}`)
  addLog(
    s,
    `${from.name} 与 ${to.name} 达成交易：${parts.join(' + ') || '无'} ⇄ ${received.join(' + ') || '无'}。`,
  )

  if (s.mode !== 'bank') {
    grantMonopolyClauses(s, from, to, offerTiles, requestTiles)

    const bonusRecipients: string[] = []
    if (from.tradeBonusRound !== s.round) {
      from.cash += TRADE_BONUS
      from.tradeBonusRound = s.round
      bonusRecipients.push(from.name)
    }
    if (to.tradeBonusRound !== s.round) {
      to.cash += TRADE_BONUS
      to.tradeBonusRound = s.round
      bonusRecipients.push(to.name)
    }
    if (bonusRecipients.length > 0) {
      addLog(s, `交易促进补贴：${bonusRecipients.join('、')} 各获得 $${TRADE_BONUS}。`)
    }
  }

  return s
}

function grantMonopolyClauses(
  s: GameState,
  from: Player,
  to: Player,
  offerTiles: number[],
  requestTiles: number[],
) {
  const groups = new Set<GroupId>()
  for (const id of [...offerTiles, ...requestTiles]) {
    const group = BOARD[id].group
    if (group) groups.add(group)
  }

  const grant = (group: GroupId, owner: Player, beneficiary: Player) => {
    if (owner.bankrupt || beneficiary.bankrupt) return

    s.rentShares[group] = {
      ownerId: owner.id,
      beneficiaryId: beneficiary.id,
      percent: MONOPOLY_DIVIDEND_PERCENT,
    }
    s.rentImmunities = s.rentImmunities.filter(
      (entry) => !(entry.playerId === beneficiary.id && entry.groupId === group),
    )
    s.rentImmunities.push({
      playerId: beneficiary.id,
      groupId: group,
      expiresRound: s.round + RENT_IMMUNITY_ROUNDS,
    })
    addLog(
      s,
      `${owner.name} 集齐${GROUP_INFO[group].name}，${beneficiary.name} 保留 ${MONOPOLY_DIVIDEND_PERCENT}% 租金分红并获得 ${RENT_IMMUNITY_ROUNDS} 轮免租。`,
    )
  }

  for (const group of groups) {
    const tiles = GROUP_TILES[group]
    const fromReceived = requestTiles.some((id) => BOARD[id].group === group)
    const toReceived = offerTiles.some((id) => BOARD[id].group === group)

    if (fromReceived && tiles.every((id) => s.ownership[id] === from.id)) {
      grant(group, from, to)
    }
    if (toReceived && tiles.every((id) => s.ownership[id] === to.id)) {
      grant(group, to, from)
    }
  }
}

function doForceBuy(s: GameState, tileId: number): GameState {
  if (s.phase !== 'roll' || s.mode === 'bank') return s

  const buyer = currentPlayer(s)
  if (buyer.forcedBuysUsed >= FORCED_BUY_LIMIT) return s

  const tile = BOARD[tileId]
  if (tile.type !== 'property' || !tile.group) return s
  if (isTileBlocked(s, tile.id)) return s

  const ownerId = s.ownership[tileId]
  if (ownerId == null || ownerId === buyer.id) return s

  const owner = s.players[ownerId]
  if (!owner || owner.bankrupt) return s

  const multiplier = forcedBuyMultiplier(buyer.forcedBuysUsed)
  const houses = s.houses[tileId] ?? 0
  const currentValue = propertyCurrentValue(tile, houses)
  const price = forcedBuyPrice(tile, buyer.forcedBuysUsed, houses)
  if (buyer.cash < price) return s

  const compensation = Math.floor((price * FORCED_BUY_COMPENSATION_PERCENT) / 100)
  const bankCut = price - compensation

  buyer.cash -= price
  owner.cash += compensation
  buyer.forcedBuysUsed += 1
  s.ownership[tileId] = buyer.id
  addLog(
    s,
    `${buyer.name} 以 $${price}（当前价值 $${currentValue} 的 ${multiplier} 倍）强制收购了 ${owner.name} 的「${tile.name}」；${owner.name} 获得 $${compensation} 补偿，银行收取 $${bankCut}。`,
  )
  return s
}

/* ------------------------------ cooperation ------------------------------ */

function doStartCooperation(
  s: GameState,
  action: Extract<Action, { type: 'START_COOPERATION' }>,
): GameState {
  if (s.mode === 'bank' || s.phase !== 'roll' || s.cooperation) return s

  const invite = s.cooperationInvite
  if (!invite) return s
  if (
    invite.initiatorId !== action.initiatorId ||
    invite.partnerId !== action.partnerId
  ) {
    return s
  }

  const initiator = s.players[action.initiatorId]
  const partner = s.players[action.partnerId]
  if (!initiator || !partner || initiator.bankrupt || partner.bankrupt) return s
  if (s.players.filter((player) => !player.bankrupt).length < 3) return s

  const leader = s.wealthRanking[0]
  const cooperation: Cooperation = {
    memberIds: [initiator.id, partner.id],
    startedRound: s.round,
    leaderId: leader?.playerId ?? null,
    leaderTotal: leader?.total ?? 0,
  }
  s.cooperation = cooperation
  s.cooperationInvite = null
  addLog(
    s,
    `${initiator.name} 与 ${partner.name} 成立联合阵线：盟友租金 50%、联合开发、代建 85%、对外收租 120%。`,
  )
  return s
}

function doRejectCooperation(
  s: GameState,
  action: Extract<Action, { type: 'REJECT_COOPERATION' }>,
): GameState {
  const invite = s.cooperationInvite
  if (!invite) return s
  if (
    invite.initiatorId !== action.initiatorId ||
    invite.partnerId !== action.partnerId
  ) {
    return s
  }

  const initiator = s.players[invite.initiatorId]
  const partner = s.players[invite.partnerId]
  if (!initiator || !partner) return s

  s.cooperationInvite = null
  addLog(s, `${partner.name} 拒绝了 ${initiator.name} 的联合邀请。`)
  return s
}

function doEndCooperation(
  s: GameState,
  action: Extract<Action, { type: 'END_COOPERATION' }>,
): GameState {
  if (!s.cooperation) return s
  if (s.current !== action.playerId) return s
  if (!s.cooperation.memberIds.includes(action.playerId)) return s

  const leaver = s.players[action.playerId]
  const otherId = s.cooperation.memberIds.find((id) => id !== action.playerId)
  const other = otherId !== undefined ? s.players[otherId] : null
  if (!leaver) return s

  s.cooperation = null
  s.cooperationInvite = null
  addLog(
    s,
    `${leaver.name} 单方面终止了联合阵线${other ? `，${other.name} 已收到通知` : ''}。`,
  )
  return s
}

/* -------------------------------- auction -------------------------------- */

function nextActiveId(s: GameState, fromId: number, allowed: number[]): number {
  const count = s.players.length
  for (let offset = 1; offset <= count; offset += 1) {
    const id = (fromId + offset) % count
    if (allowed.includes(id)) return id
  }
  return fromId
}

function startAuction(s: GameState, tile: TileDef) {
  const participants = s.players.filter((p) => !p.bankrupt).map((p) => p.id)
  if (participants.length < 2) {
    endTurnOrContinue(s)
    return
  }

  const step = Math.max(10, Math.round(((tile.price ?? 0) * 0.1) / 10) * 10)
  s.pending = {
    type: 'auction',
    tileId: tile.id,
    highBid: 0,
    highBidder: null,
    activeIds: participants,
    turnId: nextActiveId(s, s.players[s.current].id, participants),
    step,
  }
  s.phase = 'pending'
  addLog(s, `「${tile.name}」进入拍卖。`)
}

function advanceAuctionTurn(s: GameState, a: Extract<Pending, { type: 'auction' }>) {
  const candidates = a.activeIds.filter((id) => id !== a.highBidder)
  if (candidates.length === 0) {
    finishAuction(s)
    return
  }
  a.turnId = nextActiveId(s, a.turnId, candidates)
}

function doBid(
  s: GameState,
  action: Extract<Action, { type: 'BID' }>,
): GameState {
  const a = s.pending
  if (!a || a.type !== 'auction') return s
  if (action.bidderId !== undefined && action.bidderId !== a.turnId) return s

  const bidder = s.players[a.turnId]
  if (!bidder || bidder.bankrupt) return s

  const increment = a.special
    ? 50
    : Math.floor(Number(action.increment ?? a.step) || 0)
  if (increment <= 0) return s

  const nextBid = a.highBid + increment
  if (bidder.cash < nextBid) return s

  a.highBid = nextBid
  a.highBidder = bidder.id
  addLog(s, `${bidder.name} 出价 $${nextBid}。`)
  advanceAuctionTurn(s, a)
  return s
}

function doPassAuction(
  s: GameState,
  action: Extract<Action, { type: 'AUCTION_PASS' }>,
): GameState {
  const a = s.pending
  if (!a || a.type !== 'auction') return s
  if (action.bidderId !== undefined && action.bidderId !== a.turnId) return s

  const player = s.players[a.turnId]
  if (!player) return s

  a.activeIds = a.activeIds.filter((id) => id !== a.turnId)
  addLog(s, `${player.name} 放弃竞拍。`)

  if (a.activeIds.length === 0) {
    finishAuction(s)
    return s
  }

  const challengers = a.activeIds.filter((id) => id !== a.highBidder)
  if (a.highBidder !== null && challengers.length === 0) {
    finishAuction(s)
    return s
  }

  if (challengers.length === 0) {
    finishAuction(s)
    return s
  }

  a.turnId = nextActiveId(s, a.turnId, challengers)
  return s
}

function finishAuction(s: GameState) {
  const a = s.pending
  if (!a || a.type !== 'auction') return

  const tile = BOARD[a.tileId]
  if (a.highBidder !== null && a.highBid > 0) {
    const winner = s.players[a.highBidder]
    if (winner && !winner.bankrupt && winner.cash >= a.highBid) {
      winner.cash -= a.highBid
      if (s.mode === 'bank') bankCredit(s, a.highBid, '拍卖成交')
      s.ownership[a.tileId] = winner.id
      s.houses[a.tileId] = 0
      s.mortgaged[a.tileId] = false
      addLog(s, `${winner.name} 以 $${a.highBid} 拍得「${tile.name}」。`)
    } else {
      addLog(s, `「${tile.name}」拍卖失败。`)
    }
  } else {
    addLog(s, `「${tile.name}」无人出价，流拍。`)
  }

  s.pending = null
  endTurnOrContinue(s)
}

function endTurnOrContinue(s: GameState) {
  if (s.phase === 'gameover') return
  const p = currentPlayer(s)

  if (s.extraRoll && !p.bankrupt && !p.inJail) {
    s.extraRoll = false
    s.phase = 'roll'
    addLog(s, `${p.name} 掷出双数，可以再掷一次。`)
    return
  }

  advance(s)
}

function doConfirmMaintenance(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'maintenance') return s

  const pending = s.pending
  s.pending = null
  s.rentImmunities = s.rentImmunities.filter((entry) => entry.expiresRound > s.round)
  chargeMaintenanceFees(s, pending.round, pending.fees, 0)
  return s
}

function chargeMaintenanceFees(
  s: GameState,
  round: number,
  fees: MaintenanceFee[],
  startIndex: number,
) {
  for (let i = startIndex; i < fees.length; i += 1) {
    const fee = fees[i]
    const player = s.players[fee.playerId]
    if (!player || player.bankrupt) continue

    const paid = pay(s, player, fee.amount, null, '缴纳地产维护费', {
      kind: 'maintenance',
      round,
      fees,
      index: i + 1,
    })
    if (!paid) return
  }

  refreshWealthRanking(s)
  finishAdvance(s)
}

function settleBankRound(s: GameState) {
  if (s.mode !== 'bank' || !s.bank || s.phase === 'gameover') return
  const bank = s.bank

  for (const group of GROUP_ORDER) {
    if (!teamGroupComplete(s, group)) continue
    if (bank.rewardedGroups.includes(group)) continue
    bank.rewardedGroups.push(group)
    if (
      !bankDebit(
        s,
        BANK_GROUP_BONUS,
        `团队集齐 ${GROUP_INFO[group].name} 奖励`,
      )
    ) {
      return
    }
    const alive = s.players.filter((p) => !p.bankrupt)
    if (alive.length > 0) {
      const share = Math.floor(BANK_GROUP_BONUS / alive.length)
      let remainder = BANK_GROUP_BONUS - share * alive.length
      for (const member of alive) {
        const bonus = share + (remainder > 0 ? 1 : 0)
        if (remainder > 0) remainder -= 1
        member.cash += bonus
      }
    }
    addLog(
      s,
      `团队集齐「${GROUP_INFO[group].name}」，银行额外支付 $${BANK_GROUP_BONUS}。`,
    )
  }

  let totalDividend = 0
  const winter = bank.dividendHalfRound === s.round
  for (const player of s.players) {
    if (player.bankrupt) continue
    let dividend = 0
    for (const tile of BOARD) {
      if (tile.type !== 'property' || s.ownership[tile.id] !== player.id) continue
      if (s.mortgaged[tile.id]) continue
      let value = (tile.price ?? 0) + houseInvestment(tile, s.houses[tile.id] ?? 0)
      if (tile.group && teamGroupComplete(s, tile.group)) {
        value *= BANK_GROUP_DIVIDEND_MULTIPLIER
      }
      dividend += Math.round(value * BANK_DIVIDEND_RATE)
    }
    if (winter) dividend = Math.round(dividend * 0.5)
    if (dividend <= 0) continue
    if (!bankDebit(s, dividend, `${player.name} 地产托管收益`)) return
    player.cash += dividend
    totalDividend += dividend
    addLog(s, `${player.name} 获得银行托管收益 $${dividend}。`)
  }

  bank.lastDividend = totalDividend
  if (totalDividend > 0) {
    addLog(
      s,
      `本轮团队从银行获得托管收益 $${totalDividend}${winter ? '（市场寒冬减半）' : ''}。`,
    )
  }
}

function advance(s: GameState) {
  s.extraRoll = false
  s.doublesCount = 0
  s.pending = null

  const previousRound = s.round
  s.turnCount += 1

  if (
    s.mode === 'bank' &&
    s.players.length > 0 &&
    s.turnCount % s.players.length === 0
  ) {
    settleBankRound(s)
    if (s.phase === 'gameover') return
  }

  s.round = Math.min(s.maxRounds, Math.floor(s.turnCount / s.players.length) + 1)

  if (s.round !== previousRound) {
    const interval = maintenanceIntervalFor(s.players.length)
    if ((s.round - 1) % interval === 0) {
      const fees = collectMaintenanceFees(s)
      if (fees.length > 0) {
        s.pending = { type: 'maintenance', round: s.round, fees }
        s.phase = 'pending'
        return
      }
    }
    refreshWealthRanking(s)
  }

  finishAdvance(s)
}

function finishAdvance(s: GameState) {
  if (s.phase === 'gameover') return

  if (s.turnCount >= s.maxRounds * s.players.length) {
    if (s.mode === 'bank') {
      endBankGame(s, 'bank')
    } else {
      endByAssets(s)
    }
    return
  }

  if (
    s.mode === 'bank' &&
    s.players.length > 0 &&
    s.turnCount % s.players.length === 0
  ) {
    if (s.bank) {
      s.bank.offerTileId = null
      s.bank.offerPrice = 0
    }
    s.current = 0
    s.phase = 'bank'
    drawBankPolicy(s)
    addLog(s, `第 ${s.round} 回合银行阶段：挂牌土地并开始新一轮。`)
    return
  }

  const count = s.players.length
  let next = s.current
  for (let i = 0; i < count; i += 1) {
    next = (next + 1) % count
    if (!s.players[next].bankrupt) break
  }

  beginTycoonTurn(s, next)
}

function collectMaintenanceFees(s: GameState): MaintenanceFee[] {
  const fees: MaintenanceFee[] = []

  for (const player of s.players) {
    if (player.bankrupt) continue
    const { amount, tileCount } = maintenanceFor(s, player)
    if (amount <= 0) continue
    fees.push({ playerId: player.id, amount, cash: player.cash, tileCount })
  }

  return fees
}

function maintenanceFor(
  s: GameState,
  player: Player,
): { amount: number; tileCount: number } {
  const tiles: TileDef[] = []

  for (const tile of BOARD) {
    if (tile.type !== 'property' || s.ownership[tile.id] !== player.id) continue
    if (
      tile.group &&
      (s.mode === 'bank'
        ? teamGroupComplete(s, tile.group)
        : groupCompleteFor(s, tile.group, player.id))
    ) {
      continue
    }
    tiles.push(tile)
  }

  const rate = maintenanceRateFor(tiles.length)
  let amount = 0
  for (const tile of tiles) {
    amount += Math.max(1, Math.round((tile.price ?? 0) * rate))
  }

  return { amount, tileCount: tiles.length }
}

function endByAssets(s: GameState) {
  const standings = s.players
    .filter((player) => !player.bankrupt)
    .map((player) => ({ id: player.id, worth: netWorth(s, player.id), cash: player.cash }))
    .sort((a, b) => b.worth - a.worth || b.cash - a.cash || a.id - b.id)

  const winnerId = standings[0]?.id ?? null
  s.phase = 'gameover'
  s.winner = winnerId
  s.pending = null
  s.round = s.maxRounds
  s.endReason = 'rounds'

  if (winnerId !== null) {
    addLog(
      s,
      `${s.maxRounds} 轮结束，按总资产结算：${s.players[winnerId].name} 获得胜利！`,
    )
  } else {
    addLog(s, `${s.maxRounds} 轮结束，游戏结束。`)
  }
}

/* ------------------------------ tile landing ----------------------------- */

function moveAndResolve(s: GameState, p: Player, steps: number) {
  const old = p.pos
  const signedSteps = steps * s.direction
  const target =
    (old + signedSteps + BOARD.length) % BOARD.length
  const passedGo =
    s.direction > 0
      ? old + steps >= BOARD.length
      : old > 0 && old - steps <= 0

  p.pos = target

  const ctx: Ctx = { msgs: [] }
  if (passedGo) {
    gainCash(s, p, GO_SALARY, '经过起点，领取')
    ctx.msgs.push(
      `${s.direction < 0 ? '逆时针' : ''}经过起点，领取 $${GO_SALARY}。`,
    )
  }

  resolveTile(s, p, target, 0, ctx)

  if (s.phase === 'gameover' || s.pending) return
  if (p.bankrupt) {
    setAck(s, `${p.name} 破产出局。`)
    return
  }

  setAck(s, ctx.msgs.join(' ') || `${p.name} 停在了「${BOARD[target].name}」。`)
}

function resolveTile(s: GameState, p: Player, tileId: number, depth: number, ctx: Ctx) {
  if (s.phase === 'gameover') return
  const tile = BOARD[tileId]

  switch (tile.type) {
    case 'go':
      ctx.msgs.push('停在起点。')
      return

    case 'jail':
      ctx.msgs.push('只是路过监狱，探望一下，安全无事。')
      return

    case 'travel': {
      const note = ctx.msgs.join(' ')
      s.pending = { type: 'travel', tileId: tile.id, note }
      s.phase = 'pending'
      return
    }

    case 'gotojail':
      sendToJail(s, p)
      addLog(s, `${p.name} 踩到「入狱」，被送进监狱！`)
      ctx.msgs.push('被直接送进监狱。')
      return

    case 'bonus': {
      const amount = tile.amount ?? 0
      gainCash(s, p, amount, `领取${tile.name}`)
      if ((s.phase as GameState['phase']) === 'gameover') return
      ctx.msgs.push(`领取${tile.name} $${amount}。`)
      return
    }

    case 'tax': {
      const isVat = tile.taxMode === 'vat'
      const percent = tile.taxPercent ?? INCOME_TAX_PERCENT
      const amount = isVat
        ? (s.vatAmount ?? VAT_START)
        : tile.taxMode === 'percent'
          ? Math.max(0, Math.round((p.cash * percent) / 100))
          : (tile.amount ?? 0)
      const nextVat = isVat ? Math.min(VAT_CAP, amount + VAT_STEP) : null
      const taxText = isVat
        ? nextVat !== null && nextVat > amount
          ? `缴纳${tile.name} $${amount}。${tile.name}上调至 $${nextVat}。`
          : `缴纳${tile.name} $${amount}。${tile.name}已达到 $${VAT_CAP} 上限。`
        : tile.taxMode === 'percent'
          ? `缴纳${tile.name} $${amount}（当前现金的 ${percent}%）。`
          : `缴纳${tile.name} $${amount}。`
      const fullText = [...ctx.msgs, taxText].filter(Boolean).join(' ')
      const paid = pay(s, p, amount, null, `缴纳${tile.name}`, {
        kind: 'ack',
        text: fullText,
      })
      if (isVat && nextVat !== null && nextVat > amount) {
        s.vatAmount = nextVat
        addLog(s, `${tile.name}上调至 $${nextVat}。`)
      }
      if (paid) ctx.msgs.push(taxText)
      return
    }

    case 'chance':
    case 'chest': {
      if (depth >= 3) {
        ctx.msgs.push('连续抽卡，今天的运气实在特别。')
        return
      }
      const isChanceTile = tile.type === 'chance' && s.chanceDeck.length > 0
      const drawn = isChanceTile
        ? drawChanceCard(s.chanceDeck)
        : { card: drawCard('chest'), deck: s.chanceDeck }
      if (!drawn) return
      s.chanceDeck = drawn.deck
      const card = drawn.card
      const cardKind = isChanceTile ? 'chance' : 'chest'
      addLog(
        s,
        `${p.name} 抽到${cardKind === 'chance' ? '机会' : '命运'}「${card.text}」。`,
      )
      s.pending = {
        type: 'card',
        kind: cardKind,
        cardId: card.id,
        text: card.text,
        note: ctx.msgs.join(' '),
      }
      s.phase = 'pending'
      return
    }

    case 'property': {
      const ownerId = s.ownership[tile.id]

      if (isTileBlocked(s, tile.id)) {
        ctx.msgs.push(`「${tile.name}」正在封锁中，无法购买、盖房或收租。`)
        return
      }

      if (s.mode === 'bank' && isBankLand(s, tile.id) && s.bank) {
        const offerActive = s.bank.offerTileId === tile.id
        const price = offerActive ? s.bank.offerPrice : (tile.price ?? 0)
        const toll = bankLandToll(s, tile)
        s.pending = {
          type: 'bankLand',
          tileId: tile.id,
          price,
          toll,
          note: offerActive
            ? `这是本轮银行挂牌地产，团队可按挂牌价 $${price} 买下。`
            : `这是银行地产，可按标价 $${price} 买下。`,
        }
        s.phase = 'pending'
        return
      }

      if (ownerId != null && !s.players[ownerId].bankrupt) {
        if (ownerId === p.id) {
          ctx.msgs.push(`「${tile.name}」是你自己的地产，安心休息。`)
          return
        }

        if (s.mode === 'bank') {
          ctx.msgs.push(
            `「${tile.name}」属于队友 ${s.players[ownerId].name}，银行危机模式免收队内租金。`,
          )
          return
        }

        if (s.mortgaged[tile.id]) {
          ctx.msgs.push(`「${tile.name}」已抵押，本轮无需支付租金。`)
          return
        }

        const immunity = tile.group
          ? s.rentImmunities.find(
              (entry) =>
                entry.playerId === p.id &&
                entry.groupId === tile.group &&
                s.round < entry.expiresRound,
            )
          : undefined
        if (immunity && tile.group) {
          ctx.msgs.push(
            `垄断协议生效：你在「${GROUP_INFO[tile.group].name}」享受免租，无需支付租金。`,
          )
          return
        }

        const allyDiscount = isCooperationPartner(s, p.id, ownerId)
        let rent = rentFor(s, tile, ownerId, p.id)
        if (allyDiscount) rent = Math.round(rent * 0.5)
        const level = s.houses[tile.id] ?? 0
        const coalitionBoost =
          s.cooperation?.memberIds.includes(ownerId) === true &&
          !s.cooperation.memberIds.includes(p.id)
        const notes: string[] = []
        if (level === HOTEL_LEVEL) notes.push('旅馆，高额租金')
        else if (level > 0) notes.push(`${level} 栋房屋`)
        else if (groupCompleteFor(s, tile.group!, ownerId)) {
          notes.push('集齐同国城市，租金翻倍')
        }
        if (allyDiscount) notes.push('盟友租金 50%')
        if (coalitionBoost) notes.push('联合阵线，租金 120%')
        const note = notes.length > 0 ? `（${notes.join(' · ')}）` : ''
        const rentText = `「${tile.name}」属于 ${s.players[ownerId].name}，支付租金 $${rent}${note}。`

        const share = tile.group ? s.rentShares[tile.group] : undefined
        const groupComplete =
          tile.group != null && groupCompleteFor(s, tile.group, ownerId)
        let dividend: DebtDividend | undefined
        if (
          share &&
          tile.group &&
          groupComplete &&
          share.ownerId === ownerId &&
          share.beneficiaryId !== ownerId
        ) {
          const beneficiary = s.players[share.beneficiaryId]
          if (beneficiary && !beneficiary.bankrupt) {
            const amount = Math.floor((rent * share.percent) / 100)
            if (amount > 0) {
              dividend = {
                fromId: ownerId,
                toId: beneficiary.id,
                amount,
              }
            }
          }
        }

        const dividendText = dividend
          ? `其中 $${dividend.amount} 为垄断分红，支付给 ${s.players[dividend.toId].name}。`
          : ''
        const fullText = [...ctx.msgs, rentText, dividendText].filter(Boolean).join(' ')
        const paid = pay(s, p, rent, ownerId, `向 ${s.players[ownerId].name} 支付租金`, {
          kind: 'ack',
          text: fullText,
          dividend,
        })
        if (paid) {
          ctx.msgs.push(rentText)
          if (dividend) {
            applyDividend(s, dividend)
            ctx.msgs.push(dividendText)
          }
        }
        return
      }

      if (ownerId != null) s.ownership[tile.id] = null

      const note = ctx.msgs.join(' ')
      s.pending = { type: 'buy', tileId: tile.id, note }
      s.phase = 'pending'
      return
    }
  }
}

function rentFor(
  s: GameState,
  tile: TileDef,
  ownerId: number,
  payerId: number,
): number {
  if (s.mortgaged[tile.id]) return 0

  const level = s.houses[tile.id] ?? 0
  let rent = tile.rent ?? 0

  if (level > 0) {
    rent *= HOUSE_RENT_MULTIPLIER[level] ?? 1
  } else if (tile.group && groupCompleteFor(s, tile.group, ownerId)) {
    rent *= 2
  }

  // 所有档位先统一提高 5%，再按规则减 $5。
  rent = Math.max(0, Math.round(rent * RENT_MULTIPLIER) - RENT_REDUCTION)

  if (
    s.cooperation?.memberIds.includes(ownerId) &&
    !s.cooperation.memberIds.includes(payerId)
  ) {
    rent = Math.round(rent * COOPERATION_RENT_MULTIPLIER)
  }

  return rent
}

function applyCard(s: GameState, p: Player, card: CardDef, depth: number, ctx: Ctx) {
  const effect = card.effect

  switch (effect.kind) {
    case 'money': {
      if (effect.amount >= 0) {
        gainCash(s, p, effect.amount, '获得')
      } else {
        pay(s, p, -effect.amount, null, '支付卡牌费用', { kind: 'end-turn' })
      }
      return
    }

    case 'jailCard': {
      p.jailCards += 1
      addLog(s, `${p.name} 获得一张「出狱卡」。`)
      return
    }

    case 'travelPass': {
      p.travelPasses += 1
      addLog(s, `${p.name} 获得一张「免费旅游卡」。`)
      return
    }

    case 'blockTile': {
      s.pending = {
        type: 'cardBlock',
        cardId: card.id,
        text: card.text,
        note: ctx.msgs.join(' '),
      }
      s.phase = 'pending'
      return
    }

    case 'parity': {
      s.pending = {
        type: 'cardParity',
        cardId: card.id,
        text: card.text,
        note: ctx.msgs.join(' '),
      }
      s.phase = 'pending'
      return
    }

    case 'doubleLoss': {
      s.doubleLossArmed = true
      addLog(s, `${p.name} 触发「雪上加霜」：下一次现金支出翻倍。`)
      return
    }

    case 'auctionDuel': {
      const emptyTiles = BOARD.filter(
        (tile) =>
          tile.type === 'property' &&
          s.ownership[tile.id] === null &&
          !isBankLand(s, tile.id),
      )
      if (emptyTiles.length === 0) {
        addLog(s, `没有空的城市格，「拍卖决斗」作废。`)
        setAck(s, '场上没有空的城市格，「拍卖决斗」作废。')
        return
      }
      s.pending = {
        type: 'cardDuel',
        cardId: card.id,
        text: card.text,
        note: ctx.msgs.join(' '),
        stage: 'tile',
      }
      s.phase = 'pending'
      return
    }

    case 'fastForward': {
      p.fastForwardCards += 1
      addLog(s, `${p.name} 获得一张「火速前进」。`)
      return
    }

    case 'retreatAll': {
      for (const other of s.players) {
        if (other.bankrupt || other.id === p.id) continue
        other.pos =
          (other.pos - effect.steps + BOARD.length) % BOARD.length
        addLog(s, `${other.name} 被「退退退」后退 ${effect.steps} 格。`)
      }
      return
    }

    case 'doubleGain': {
      s.doubleGainArmed = true
      addLog(s, `${p.name} 触发「泡沫经济」：下一次收益翻倍。`)
      return
    }

    case 'connectionCard': {
      p.connectionCards += 1
      addLog(s, `${p.name} 获得一张「关系户」，可以保留或作为交易筹码。`)
      return
    }

    case 'reverseDirection': {
      s.direction = -1
      addLog(s, `${p.name} 触发「晕头转向」：所有玩家改为逆时针移动。`)
      ctx.msgs.push('所有玩家改为逆时针移动。')
      return
    }

    case 'jail': {
      sendToJail(s, p)
      ctx.msgs.push('被送进监狱。')
      return
    }

    case 'moveTo': {
      const old = p.pos
      p.pos = effect.pos
      if (effect.pos === GO_POS && old !== GO_POS) {
        gainCash(s, p, GO_SALARY, '回到起点，领取')
        ctx.msgs.push(`回到起点，领取 $${GO_SALARY}。`)
      }
      resolveTile(s, p, effect.pos, depth + 1, ctx)
      return
    }

    case 'moveBy': {
      const old = p.pos
      const signedSteps = effect.steps * s.direction
      const target = (old + signedSteps + BOARD.length) % BOARD.length
      const passedGo =
        s.direction > 0
          ? old + effect.steps >= BOARD.length
          : old > 0 && old - effect.steps <= 0
      p.pos = target
      if (passedGo) {
        gainCash(s, p, GO_SALARY, '经过起点，领取')
        ctx.msgs.push(
          `${s.direction < 0 ? '逆时针' : ''}经过起点，领取 $${GO_SALARY}。`,
        )
      }
      resolveTile(s, p, target, depth + 1, ctx)
      return
    }
  }
}

/* ------------------------------- money flow ------------------------------ */

function gainCash(
  s: GameState,
  player: Player,
  amount: number,
  reason: string,
): number {
  if (amount <= 0) return 0
  let received = amount
  if (s.doubleGainArmed) {
    received *= 2
    s.doubleGainArmed = false
    addLog(s, `泡沫经济生效：${player.name} 的收益翻倍。`)
  }
  if (s.mode === 'bank' && !bankDebit(s, received, `${reason} ${player.name}`)) {
    return 0
  }
  player.cash += received
  addLog(s, `${player.name} ${reason} $${received}。`)
  return received
}

function pay(
  s: GameState,
  from: Player,
  amount: number,
  toId: number | null,
  reason: string,
  resume: DeficitResume,
): boolean {
  if (amount <= 0) return true

  if (s.doubleLossArmed && reason !== '缴纳地产维护费') {
    amount *= 2
    s.doubleLossArmed = false
    if (resume.kind === 'ack') {
      resume = {
        ...resume,
        text: `${resume.text} 雪上加霜生效，本次支出翻倍。`,
      }
    }
    addLog(s, `雪上加霜生效：${from.name} 的本次支出翻倍。`)
  }

  if (s.mode === 'bank' && s.bank && toId === null) {
    bankCredit(s, amount, `${from.name} ${reason}`)
  }

  if (from.cash < amount) {
    const shortfall = amount - from.cash
    // 先把应付金额从现金中扣除，负数代表需要玩家自行填补的缺口。
    from.cash -= amount
    s.pending = {
      type: 'deficit',
      debtorId: from.id,
      amount,
      creditorId: toId,
      reason,
      resume,
    }
    s.phase = 'pending'
    addLog(
      s,
      `${from.name} 现金不足，需要补足 $${shortfall} 才能${reason} $${amount}。`,
    )
    return false
  }

  from.cash -= amount
  if (toId !== null) {
    const to = s.players[toId]
    let received = amount
    if (s.doubleGainArmed) {
      received *= 2
      s.doubleGainArmed = false
      addLog(s, `泡沫经济生效：${to.name} 的收益翻倍。`)
    }
    to.cash += received
  }
  addLog(
    s,
    `${from.name} ${reason} $${amount}${toId !== null ? `，付给 ${s.players[toId].name}` : ''}。`,
  )
  return true
}

function applyDividend(s: GameState, dividend: DebtDividend) {
  const from = s.players[dividend.fromId]
  const to = s.players[dividend.toId]
  if (!from || !to || from.bankrupt || to.bankrupt || dividend.amount <= 0) return

  from.cash -= dividend.amount
  to.cash += dividend.amount
  addLog(
    s,
    `${from.name} 将 ${dividend.amount} 垄断分红支付给 ${to.name}。`,
  )
}

function doSettleDeficit(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'deficit') return s

  const debt = s.pending
  const debtor = s.players[debt.debtorId]
  if (!debtor || debtor.bankrupt || debtor.cash < 0) return s

  const creditor =
    debt.creditorId !== null ? s.players[debt.creditorId] : null
  if (creditor && !creditor.bankrupt) {
    let received = debt.amount
    if (s.doubleGainArmed) {
      received *= 2
      s.doubleGainArmed = false
      addLog(s, `泡沫经济生效：${creditor.name} 的收益翻倍。`)
    }
    creditor.cash += received
  }

  addLog(
    s,
    `${debtor.name} ${debt.reason} $${debt.amount}${
      creditor && !creditor.bankrupt ? `，付给 ${creditor.name}` : ''
    }。`,
  )
  s.pending = null
  resumeAfterDeficit(s, debt.resume, debt.debtorId)
  return s
}

function doDeclareBankruptcy(s: GameState): GameState {
  if (s.phase !== 'pending' || s.pending?.type !== 'deficit') return s

  const debt = s.pending
  const debtor = s.players[debt.debtorId]
  if (!debtor || debtor.bankrupt) return s

  // 撤销尚未交付的托管金额，再把玩家剩余现金和地产交给债权人。
  debtor.cash += debt.amount
  const creditor =
    debt.creditorId !== null ? s.players[debt.creditorId] : null
  if (creditor && !creditor.bankrupt) {
    creditor.cash += Math.max(0, debtor.cash)
  }
  debtor.cash = 0
  s.pending = null
  addLog(s, `${debtor.name} 无法支付 $${debt.amount}，宣告破产出局。`)
  bankruptPlayer(s, debtor, debt.creditorId)
  if ((s.phase as GameState['phase']) === 'gameover') return s

  resumeAfterBankruptcy(s, debt.resume, debt.debtorId)
  return s
}

function resumeAfterDeficit(
  s: GameState,
  resume: DeficitResume,
  debtorId: number,
) {
  switch (resume.kind) {
    case 'ack': {
      if (resume.dividend) applyDividend(s, resume.dividend)
      setAck(s, resume.text)
      return
    }
    case 'end-turn': {
      endTurnOrContinue(s)
      return
    }
    case 'maintenance': {
      chargeMaintenanceFees(s, resume.round, resume.fees, resume.index)
      return
    }
    case 'bail': {
      const p = s.players[debtorId]
      if (p) {
        p.inJail = false
        p.jailTurns = 0
        addLog(s, `${p.name} 缴纳 $${JAIL_FINE} 保释金，走出监狱。`)
      }
      s.phase = 'roll'
      if (p && resume.moveSteps !== undefined) {
        moveAndResolve(s, p, resume.moveSteps)
      }
      return
    }
  }
}

function resumeAfterBankruptcy(
  s: GameState,
  resume: DeficitResume,
  debtorId: number,
) {
  switch (resume.kind) {
    case 'ack':
    case 'bail': {
      setAck(s, `${s.players[debtorId].name} 破产出局。`)
      return
    }
    case 'end-turn': {
      endTurnOrContinue(s)
      return
    }
    case 'maintenance': {
      chargeMaintenanceFees(s, resume.round, resume.fees, resume.index)
      return
    }
  }
}

function bankruptPlayer(s: GameState, p: Player, creditorId: number | null) {
  p.bankrupt = true
  p.inJail = false
  p.jailTurns = 0

  if (s.cooperation?.memberIds.includes(p.id)) {
    const otherId = s.cooperation.memberIds.find((id) => id !== p.id)
    s.cooperation = null
    s.cooperationInvite = null
    const other = otherId !== undefined ? s.players[otherId] : null
    if (other) {
      addLog(s, `${p.name} 破产出局，联合阵线自动终止，${other.name} 恢复独立收租。`)
    }
  } else if (
    s.cooperationInvite &&
    [
      s.cooperationInvite.leaderId,
      s.cooperationInvite.initiatorId,
      s.cooperationInvite.partnerId,
    ].includes(p.id)
  ) {
    s.cooperationInvite = null
  }

  if (s.mode === 'bank' && s.bank) {
    if (p.cash > 0) bankCredit(s, p.cash, `${p.name} 破产清算`)
    p.cash = 0
    for (const key of Object.keys(s.ownership)) {
      const id = Number(key)
      if (s.ownership[id] !== p.id) continue
      s.ownership[id] = null
      s.houses[id] = 0
      s.mortgaged[id] = false
      if (!s.bank.land.includes(id)) s.bank.land.push(id)
    }
    s.bank.land.sort((a, b) => a - b)
    const alive = s.players.filter((player) => !player.bankrupt)
    if (alive.length === 0) {
      endBankGame(s, 'bank')
    } else {
      addLog(
        s,
        `${p.name} 破产出局，其地产被银行收回；还有 ${alive.length} 位富翁继续抵抗。`,
      )
    }
    return
  }

  const toCreditor =
    creditorId !== null && !s.players[creditorId].bankrupt ? creditorId : null

  for (const key of Object.keys(s.ownership)) {
    const id = Number(key)
    if (s.ownership[id] !== p.id) continue

    if (toCreditor !== null) {
      s.ownership[id] = toCreditor
    } else {
      s.ownership[id] = null
      s.houses[id] = 0
      s.mortgaged[id] = false
    }
  }

  const alive = s.players.filter((player) => !player.bankrupt)
  if (alive.length <= 1) {
    s.phase = 'gameover'
    s.winner = alive[0]?.id ?? null
    s.pending = null
    s.endReason = 'last-standing'
    addLog(s, alive[0] ? `${alive[0].name} 成为最后的赢家！` : '游戏结束。')
  }
}

function sendToJail(s: GameState, p: Player) {
  p.pos = JAIL_POS
  p.inJail = true
  p.jailTurns = 0
  s.extraRoll = false
  s.doublesCount = 0
}
