import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'

mkdirSync('.tmp', { recursive: true })

await build({
  entryPoints: ['src/game/engine.ts'],
  bundle: true,
  format: 'esm',
  outfile: '.tmp/engine.mjs',
  logLevel: 'error',
})
await build({
  entryPoints: ['src/game/board.ts'],
  bundle: true,
  format: 'esm',
  outfile: '.tmp/board.mjs',
  logLevel: 'error',
})

const { createGame, reduce } = await import('../.tmp/engine.mjs')
const { BOARD, GROUP_TILES, TRAVEL_COST, buildCost } = await import('../.tmp/board.mjs')

const COLORS = ['#b23a2e', '#2c5f8a', '#2f6b4f', '#5c3a6e']
const NAMES = ['甲', '乙', '丙', '丁']

function partnerOf(state, playerId) {
  if (!state.cooperation) return null
  const index = state.cooperation.memberIds.indexOf(playerId)
  if (index === -1) return null
  return state.cooperation.memberIds[index === 0 ? 1 : 0] ?? null
}

function buildableTiles(state) {
  const player = state.players[state.current]
  const partnerId = partnerOf(state, player.id)
  const result = []

  for (const tile of BOARD) {
    if (tile.type !== 'property' || !tile.group) continue
    const ownerId = state.ownership[tile.id]
    const partnerOwned = partnerId !== null && ownerId === partnerId
    if (ownerId !== player.id && !partnerOwned) continue

    const tiles = GROUP_TILES[tile.group]
    if (
      !tiles.every(
        (id) => state.ownership[id] === player.id || state.ownership[id] === partnerId,
      )
    ) {
      continue
    }
    if (tiles.some((id) => state.mortgaged[id])) continue
    if ((state.blockedTiles[tile.id] ?? 0) > state.round) continue

    const level = state.houses[tile.id] ?? 0
    if (level >= 5) continue

    const minLevel = Math.min(...tiles.map((id) => state.houses[id] ?? 0))
    if (level > minLevel) continue

    const cost = buildCost(tile, partnerOwned, level)
    if (player.cash < cost + 180) continue

    result.push(tile.id)
  }

  return result
}

let completed = 0
let timedOut = 0
let totalSteps = 0
let maxSteps = 0
let bankruptcies = 0
let invitesSeen = 0
let coalitionsFormed = 0
let coalitionsRejected = 0
let coalitionsEnded = 0
let coalitionBuilds = 0
let gamesWithCoalition = 0
let deficitEvents = 0
let deficitGames = 0
let deficitMortgages = 0
let deficitHouseSales = 0
let declaredBankruptcies = 0
const winners = new Map()
const reasons = new Map()
const byPlayerCount = new Map()

for (let gameIndex = 0; gameIndex < 200; gameIndex += 1) {
  const count = 2 + (gameIndex % 3)
  let state = createGame(NAMES.slice(0, count), COLORS.slice(0, count))
  let steps = 0
  let gameHadCoalition = false
  let gameHadDeficit = false
  let wasDeficit = false

  const countStats = byPlayerCount.get(count) ?? {
    games: 0,
    rounds: 0,
    turns: 0,
    steps: 0,
    bankruptcies: 0,
    roundsEnd: 0,
    lastStanding: 0,
    deficitEvents: 0,
    deficitGames: 0,
    deficitMortgages: 0,
    deficitHouseSales: 0,
    declaredBankruptcies: 0,
  }
  byPlayerCount.set(count, countStats)

  while (state.phase !== 'gameover' && steps < 6000) {
    steps += 1

    const isDeficit = state.pending?.type === 'deficit'
    if (isDeficit && !wasDeficit) {
      deficitEvents += 1
      countStats.deficitEvents += 1
      gameHadDeficit = true
    }
    wasDeficit = isDeficit

    if (state.phase === 'roll') {
      const currentPlayer = state.players[state.current]

      if (state.cooperation && partnerOf(state, currentPlayer.id) !== null) {
        if (Math.random() < 0.015) {
          state = reduce(state, {
            type: 'END_COOPERATION',
            playerId: currentPlayer.id,
          })
          coalitionsEnded += 1
          continue
        }
      }

      if (!state.cooperation && state.cooperationInvite) {
        invitesSeen += 1
        const invite = state.cooperationInvite
        if (Math.random() < 0.2) {
          state = reduce(state, {
            type: 'REJECT_COOPERATION',
            initiatorId: invite.initiatorId,
            partnerId: invite.partnerId,
          })
          coalitionsRejected += 1
          continue
        }
        state = reduce(state, {
          type: 'START_COOPERATION',
          initiatorId: invite.initiatorId,
          partnerId: invite.partnerId,
        })
        coalitionsFormed += 1
        gameHadCoalition = true
        continue
      }

      const buildable = buildableTiles(state)
      if (buildable.length > 0 && Math.random() < 0.7) {
        const tileId = buildable[Math.floor(Math.random() * buildable.length)]
        const partnerId = partnerOf(state, currentPlayer.id)
        if (partnerId !== null && state.ownership[tileId] === partnerId) {
          coalitionBuilds += 1
        }
        state = reduce(state, { type: 'BUILD', tileId })
      } else {
        state = reduce(state, { type: 'ROLL' })
      }
    } else if (state.phase === 'pending') {
      if (state.pending?.type === 'buy') {
        const tile = BOARD[state.pending.tileId]
        const player = state.players[state.current]
        const action =
          player.cash >= (tile.price ?? Infinity) && Math.random() < 0.85 ? 'BUY' : 'SKIP'
        state = reduce(state, { type: action })
      } else if (state.pending?.type === 'card') {
        state = reduce(state, { type: 'RESOLVE_CARD' })
      } else if (state.pending?.type === 'travel') {
        const player = state.players[state.current]
        const destinations = BOARD.filter(
          (tile) => tile.type !== 'jail' && tile.id !== player.pos,
        )
        if (
          player.cash >= TRAVEL_COST &&
          destinations.length > 0 &&
          Math.random() < 0.65
        ) {
          const destination =
            destinations[Math.floor(Math.random() * destinations.length)]
          state = reduce(state, { type: 'TRAVEL', tileId: destination.id })
        } else {
          state = reduce(state, { type: 'TRAVEL_DECLINE' })
        }
      } else if (state.pending?.type === 'cardBlock') {
        const properties = BOARD.filter((tile) => tile.type === 'property')
        const target =
          properties[Math.floor(Math.random() * properties.length)]
        if (target) {
          state = reduce(state, { type: 'CHOOSE_BLOCK_TILE', tileId: target.id })
        } else {
          state = reduce(state, { type: 'DECLARE_BANKRUPTCY' })
        }
      } else if (state.pending?.type === 'cardParity') {
        state = reduce(state, {
          type: 'CHOOSE_CARD_PARITY',
          choice: Math.random() < 0.5 ? 'odd' : 'even',
        })
      } else if (state.pending?.type === 'cardDuel') {
        if (state.pending.stage === 'tile') {
          const empty = BOARD.filter(
            (tile) => tile.type === 'property' && state.ownership[tile.id] === null,
          )
          const target = empty[Math.floor(Math.random() * empty.length)]
          if (target) {
            state = reduce(state, { type: 'CHOOSE_DUEL_TILE', tileId: target.id })
          }
        } else {
          const opponents = state.players.filter(
            (player) => !player.bankrupt && player.id !== state.current,
          )
          const opponent = opponents[Math.floor(Math.random() * opponents.length)]
          if (opponent) {
            state = reduce(state, {
              type: 'CHOOSE_DUEL_OPPONENT',
              opponentId: opponent.id,
            })
          }
        }
      } else if (state.pending?.type === 'auction') {
        const auction = state.pending
        const bidder = state.players[auction.turnId]
        const nextBid = auction.highBid + auction.step
        if (bidder && bidder.cash >= nextBid && Math.random() < 0.6) {
          state = reduce(state, { type: 'BID' })
        } else {
          state = reduce(state, { type: 'AUCTION_PASS' })
        }
      } else if (state.pending?.type === 'maintenance') {
        state = reduce(state, { type: 'CONFIRM_MAINTENANCE' })
      } else if (state.pending?.type === 'deficit') {
        const debtor = state.players[state.pending.debtorId]
        if (!debtor) {
          throw new Error(`deficit without debtor at game ${gameIndex}`)
        }

        if (debtor.cash >= 0) {
          state = reduce(state, { type: 'SETTLE_DEFICIT' })
        } else {
          const owned = BOARD.filter(
            (tile) => tile.type === 'property' && state.ownership[tile.id] === debtor.id,
          )
          const mortgageable = owned.find((tile) => {
            if (state.mortgaged[tile.id]) return false
            return !GROUP_TILES[tile.group].some(
              (id) => (state.houses[id] ?? 0) > 0,
            )
          })
          const sellable = owned.find((tile) => {
            const level = state.houses[tile.id] ?? 0
            if (level <= 0) return false
            const maxLevel = Math.max(
              ...GROUP_TILES[tile.group].map((id) => state.houses[id] ?? 0),
            )
            return level >= maxLevel
          })

          if (mortgageable) {
            deficitMortgages += 1
            countStats.deficitMortgages += 1
            state = reduce(state, { type: 'MORTGAGE', tileId: mortgageable.id })
          } else if (sellable) {
            deficitHouseSales += 1
            countStats.deficitHouseSales += 1
            state = reduce(state, { type: 'SELL_HOUSE', tileId: sellable.id })
          } else {
            declaredBankruptcies += 1
            countStats.declaredBankruptcies += 1
            state = reduce(state, { type: 'DECLARE_BANKRUPTCY' })
          }
        }
      } else if (state.pending?.type === 'ack') {
        state = reduce(state, { type: 'END_TURN' })
      } else {
        throw new Error(`bad pending at game ${gameIndex}: ${JSON.stringify(state.pending)}`)
      }
    } else {
      throw new Error(`bad phase at game ${gameIndex}: ${state.phase}`)
    }

    if (state.phase === 'pending' && !state.pending) {
      throw new Error(`pending phase without payload at game ${gameIndex}`)
    }

    if (state.cooperation) {
      if (state.cooperation.memberIds.length !== 2) {
        throw new Error(`coalition must have two members at game ${gameIndex}`)
      }
      for (const memberId of state.cooperation.memberIds) {
        const member = state.players[memberId]
        if (!member || member.bankrupt) {
          throw new Error(`invalid coalition member ${memberId} at game ${gameIndex}`)
        }
      }
    }

    if (state.cooperationInvite) {
      if (state.cooperation) {
        throw new Error(`coalition and invite coexist at game ${gameIndex}`)
      }
      if (state.players.filter((player) => !player.bankrupt).length < 3) {
        throw new Error(`coalition invite with fewer than 3 active players at game ${gameIndex}`)
      }
      for (const memberId of [
        state.cooperationInvite.initiatorId,
        state.cooperationInvite.partnerId,
        state.cooperationInvite.leaderId,
      ]) {
        const member = state.players[memberId]
        if (!member || member.bankrupt) {
          throw new Error(`invalid coalition invite member ${memberId} at game ${gameIndex}`)
        }
      }
    }

    for (const player of state.players) {
      const pendingDebt =
        state.pending?.type === 'deficit' &&
        state.pending.debtorId === player.id
      if (player.cash < 0 && !pendingDebt) {
        throw new Error(`negative cash for ${player.name}: ${player.cash}`)
      }
      if (!Number.isInteger(player.pos) || player.pos < 0 || player.pos >= BOARD.length) {
        throw new Error(`invalid position for ${player.name}: ${player.pos}`)
      }
    }

    for (const [tileId, ownerId] of Object.entries(state.ownership)) {
      const id = Number(tileId)
      const tile = BOARD[id]
      if (ownerId !== null) {
        if (tile.type !== 'property') {
          throw new Error(`non-property ${tileId} has an owner`)
        }
        if (!state.players[ownerId] || state.players[ownerId].bankrupt) {
          throw new Error(`property ${tileId} owned by missing/bankrupt player ${ownerId}`)
        }
      }

      const houses = state.houses[id] ?? 0
      if (houses < 0 || houses > 5) {
        throw new Error(`invalid houses ${houses} on tile ${tileId}`)
      }
      if (houses > 0 && ownerId === null) {
        throw new Error(`unowned tile ${tileId} has houses`)
      }
      if (state.mortgaged[id] && houses > 0) {
        throw new Error(`mortgaged tile ${tileId} has houses`)
      }
      if (state.mortgaged[id] && ownerId === null) {
        throw new Error(`unowned tile ${tileId} is mortgaged`)
      }
    }
  }

  if (state.phase === 'gameover') {
    completed += 1
    const winner = state.players.find((p) => p.id === state.winner)
    if (!winner) throw new Error('game over without winner')
    winners.set(winner.name, (winners.get(winner.name) ?? 0) + 1)
    reasons.set(state.endReason, (reasons.get(state.endReason) ?? 0) + 1)
    bankruptcies += state.players.filter((p) => p.bankrupt).length
  } else {
    timedOut += 1
    console.log(`timeout game ${gameIndex}, steps=${steps}, phase=${state.phase}`)
  }

  countStats.games += 1
  countStats.rounds += state.round
  countStats.turns += state.turnCount
  countStats.steps += steps
  countStats.bankruptcies += state.players.filter((p) => p.bankrupt).length
  if (state.endReason === 'rounds') countStats.roundsEnd += 1
  else countStats.lastStanding += 1

  if (gameHadCoalition) gamesWithCoalition += 1
  if (gameHadDeficit) {
    deficitGames += 1
    countStats.deficitGames += 1
  }
  totalSteps += steps
  maxSteps = Math.max(maxSteps, steps)
}

console.log({
  games: 200,
  completed,
  timedOut,
  avgSteps: Math.round(totalSteps / 200),
  maxSteps,
  avgBankruptcies: (bankruptcies / 200).toFixed(2),
  reasons: Object.fromEntries(reasons),
  byPlayerCount: Object.fromEntries(
    [...byPlayerCount.entries()]
      .sort(([a], [b]) => a - b)
      .map(([players, stats]) => [
        players,
        {
          games: stats.games,
          avgRounds: (stats.rounds / stats.games).toFixed(1),
          avgTurns: (stats.turns / stats.games).toFixed(1),
          avgSteps: Math.round(stats.steps / stats.games),
          avgBankruptcies: (stats.bankruptcies / stats.games).toFixed(2),
          roundsEnd: stats.roundsEnd,
          lastStanding: stats.lastStanding,
          deficitGames: stats.deficitGames,
          deficitEvents: stats.deficitEvents,
          deficitMortgages: stats.deficitMortgages,
          deficitHouseSales: stats.deficitHouseSales,
          declaredBankruptcies: stats.declaredBankruptcies,
        },
      ]),
  ),
  deficitSummary: {
    gamesWithDeficit: deficitGames,
    deficitEvents,
    deficitMortgages,
    deficitHouseSales,
    declaredBankruptcies,
  },
  cooperation: {
    invitesSeen,
    formed: coalitionsFormed,
    rejected: coalitionsRejected,
    ended: coalitionsEnded,
    coalitionBuilds,
    gamesWithCoalition,
  },
  winners: Object.fromEntries(winners),
})
