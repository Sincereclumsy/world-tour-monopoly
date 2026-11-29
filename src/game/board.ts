import type { GroupId, TileDef } from './types'

export const START_CASH = 3000
export const GO_SALARY = 300
export const JAIL_FINE = 50
export const TRAVEL_COST = 70
export const GO_POS = 0
export const JAIL_POS = 10
/** 人数越多，每轮行动越多，因此缩短回合上限来保持单局时长接近。 */
export const MAX_ROUNDS_BY_PLAYERS: Record<number, number> = {
  2: 36,
  3: 30,
  4: 25,
}
export const MAX_ROUNDS = MAX_ROUNDS_BY_PLAYERS[2]

export function maxRoundsFor(playerCount: number): number {
  return MAX_ROUNDS_BY_PLAYERS[playerCount] ?? MAX_ROUNDS
}
export const HOTEL_LEVEL = 5
export const HOUSE_RENT_MULTIPLIER = [1, 3, 5, 8, 11, 15]
/** 第 1–5 栋建筑依次按基础建房费的 1 / 1.5 / 2 / 2.5 / 3 倍计价。 */
export const HOUSE_COST_MULTIPLIER = [1, 1.5, 2, 2.5, 3]
export const MONOPOLY_DIVIDEND_PERCENT = 20
export const RENT_IMMUNITY_ROUNDS = 2
export const RENT_REDUCTION = 5
/** 所有档位租金统一提高 5%。 */
export const RENT_MULTIPLIER = 1.05
export const MAINTENANCE_RATE = 0.04
/** 未集齐城市越多，维护费率越高：1–2 处 4%，3–4 处 5%，5 处以上 6%。 */
export const MAINTENANCE_RATE_TIERS = [
  { minCount: 1, rate: 0.04 },
  { minCount: 3, rate: 0.05 },
  { minCount: 5, rate: 0.06 },
] as const
/** 2 人每 3 回合、3 人每 2 回合、4 人每回合缴纳地产维护费。 */
export const MAINTENANCE_INTERVAL_BY_PLAYERS: Record<number, number> = {
  2: 3,
  3: 2,
  4: 1,
}
export function maintenanceIntervalFor(playerCount: number): number {
  return MAINTENANCE_INTERVAL_BY_PLAYERS[playerCount] ?? 1
}

export function maintenanceRateFor(tileCount: number): number {
  let rate = MAINTENANCE_RATE
  for (const tier of MAINTENANCE_RATE_TIERS) {
    if (tileCount >= tier.minCount) rate = tier.rate
  }
  return rate
}

/** 当前回合之后的下一次地产税回合；没有则返回 null。 */
export function nextMaintenanceRound(
  playerCount: number,
  currentRound: number,
  maxRounds: number,
): number | null {
  const interval = maintenanceIntervalFor(playerCount)
  for (let round = currentRound + 1; round <= maxRounds; round += 1) {
    if ((round - 1) % interval === 0) return round
  }
  return null
}
export const TRADE_BONUS = 100
/** 银行危机模式：银行金库、富翁起始资金、回合上限与托管收益。 */
export const BANK_STARTING_RESERVE = 7500
export const BANK_TYCOON_START_CASH = 2500
export const BANK_MAX_ROUNDS = 18
export const BANK_DIVIDEND_RATE = 0.09
export const BANK_GROUP_BONUS = 500
export const BANK_GROUP_DIVIDEND_MULTIPLIER = 1.5
export const BANK_LAND_TOLL_RATE = 0.1
export const BANK_LAND_TOLL_MIN = 10
export const BANK_COLOR = '#B58A3C'
/** 所得税按玩家当前现金的比例征收。 */
export const INCOME_TAX_PERCENT = 5
/** 增值税起步金额、每次被缴纳后的涨幅与封顶。 */
export const VAT_START = 30
export const VAT_STEP = 30
export const VAT_CAP = 300
export const FORCED_BUY_MULTIPLIERS = [6, 9, 12]
export const FORCED_BUY_LIMIT = FORCED_BUY_MULTIPLIERS.length
export const FORCED_BUY_COMPENSATION_PERCENT = 30

/** 首富总资产超过第二名身家的多少倍后，开放联合阵线。 */
export const COOPERATION_TRIGGER_RATIO = 1.25

/** 联合阵线成立后，成员代盟友建造的折扣。 */
export const COOPERATION_BUILD_DISCOUNT = 0.85

/** 联合阵线成员名下地产对外收租的倍率。 */
export const COOPERATION_RENT_MULTIPLIER = 1.2

/** 展示用基础租金：所有档位先提高 5%，再统一减 5。 */
export function baseRent(tile: TileDef): number {
  return Math.max(
    0,
    Math.round((tile.rent ?? 0) * RENT_MULTIPLIER) - RENT_REDUCTION,
  )
}

/** 第 1 栋房屋的基础造价（地价的 50%）。 */
export function baseHouseCost(tile: TileDef): number {
  return Math.round((tile.price ?? 0) * 0.5)
}

/** 第 level 栋建筑（1–5，5 为旅馆）的建造费。 */
export function houseCostAt(tile: TileDef, level: number): number {
  const index = Math.min(Math.max(level, 1), HOUSE_COST_MULTIPLIER.length) - 1
  return Math.round(baseHouseCost(tile) * HOUSE_COST_MULTIPLIER[index])
}

/** 当前已建 houses 栋建筑的累计投入，用于资产估值和交易预览。 */
export function houseInvestment(tile: TileDef, houses: number): number {
  let total = 0
  for (let level = 1; level <= Math.min(houses, HOTEL_LEVEL); level += 1) {
    total += houseCostAt(tile, level)
  }
  return total
}

/** 卖出当前最高一栋建筑返还的现金（建造费的一半）。 */
export function sellHouseValue(tile: TileDef, houses: number): number {
  if (houses <= 0) return 0
  return Math.floor(houseCostAt(tile, houses) / 2)
}

/** 从 houses 栋升级到下一栋的费用：自己的城市原价，盟友城市打 85 折。 */
export function buildCost(
  tile: TileDef,
  partnerOwned: boolean,
  houses = 0,
): number {
  const base = houseCostAt(tile, houses + 1)
  return partnerOwned ? Math.round(base * COOPERATION_BUILD_DISCOUNT) : base
}

export function mortgageValue(tile: TileDef): number {
  return Math.floor((tile.price ?? 0) / 2)
}

export function forcedBuyMultiplier(used: number): number {
  return FORCED_BUY_MULTIPLIERS[
    Math.min(Math.max(used, 0), FORCED_BUY_LIMIT - 1)
  ]
}

/** 地产当前价值：地价 + 已投入建筑，不含抵押扣减。 */
export function propertyCurrentValue(tile: TileDef, houses = 0): number {
  return (tile.price ?? 0) + houseInvestment(tile, houses)
}

export function forcedBuyPrice(
  tile: TileDef,
  used: number,
  houses = 0,
): number {
  return propertyCurrentValue(tile, houses) * forcedBuyMultiplier(used)
}

export const GROUP_INFO: Record<GroupId, { name: string; en: string; color: string }> = {
  spain: { name: '西班牙', en: 'SPAIN', color: '#D89073' },
  brazil: { name: '巴西', en: 'BRAZIL', color: '#E7C36B' },
  italy: { name: '意大利', en: 'ITALY', color: '#D98B97' },
  japan: { name: '日本', en: 'JAPAN', color: '#DC7D64' },
  china: { name: '中国', en: 'CHINA', color: '#C58CA3' },
  france: { name: '法国', en: 'FRANCE', color: '#8BAFD3' },
  uk: { name: '英国', en: 'UNITED KINGDOM', color: '#7EAE9E' },
  germany: { name: '德国', en: 'GERMANY', color: '#A8B77E' },
  usa: { name: '美国', en: 'UNITED STATES', color: '#8196B8' },
}

export const GROUP_ORDER: GroupId[] = [
  'spain',
  'brazil',
  'italy',
  'japan',
  'china',
  'france',
  'uk',
  'germany',
  'usa',
]

export const BOARD: TileDef[] = [
  { id: 0, type: 'go', name: '起点' },
  { id: 1, type: 'property', name: '马德里', en: 'MADRID', group: 'spain', price: 60, rent: 6 },
  { id: 2, type: 'bonus', name: '旅游津贴', en: 'TRAVEL GRANT', amount: 60 },
  { id: 3, type: 'property', name: '巴塞罗那', en: 'BARCELONA', group: 'spain', price: 60, rent: 6 },
  { id: 4, type: 'chance', name: '机会' },
  { id: 5, type: 'property', name: '里约热内卢', en: 'RIO DE JANEIRO', group: 'brazil', price: 100, rent: 10 },
  {
    id: 6,
    type: 'tax',
    name: '所得税',
    taxMode: 'percent',
    taxPercent: INCOME_TAX_PERCENT,
  },
  { id: 7, type: 'property', name: '圣保罗', en: 'SÃO PAULO', group: 'brazil', price: 100, rent: 10 },
  { id: 8, type: 'property', name: '巴西利亚', en: 'BRASÍLIA', group: 'brazil', price: 120, rent: 12 },
  { id: 9, type: 'property', name: '罗马', en: 'ROME', group: 'italy', price: 140, rent: 14 },
  { id: 10, type: 'jail', name: '监狱' },
  { id: 11, type: 'property', name: '米兰', en: 'MILAN', group: 'italy', price: 140, rent: 14 },
  { id: 12, type: 'chance', name: '机会' },
  { id: 13, type: 'property', name: '威尼斯', en: 'VENICE', group: 'italy', price: 160, rent: 16 },
  { id: 14, type: 'property', name: '大阪', en: 'OSAKA', group: 'japan', price: 180, rent: 18 },
  { id: 15, type: 'chest', name: '命运' },
  { id: 16, type: 'property', name: '京都', en: 'KYOTO', group: 'japan', price: 180, rent: 18 },
  { id: 17, type: 'property', name: '东京', en: 'TOKYO', group: 'japan', price: 200, rent: 20 },
  { id: 18, type: 'property', name: '深圳', en: 'SHENZHEN', group: 'china', price: 260, rent: 52 },
  { id: 19, type: 'property', name: '北京', en: 'BEIJING', group: 'china', price: 280, rent: 56 },
  { id: 20, type: 'travel', name: '旅游' },
  { id: 21, type: 'property', name: '上海', en: 'SHANGHAI', group: 'china', price: 300, rent: 60 },
  { id: 22, type: 'property', name: '香港', en: 'HONG KONG', group: 'china', price: 320, rent: 64 },
  { id: 23, type: 'chance', name: '机会' },
  { id: 24, type: 'property', name: '巴黎', en: 'PARIS', group: 'france', price: 260, rent: 26 },
  { id: 25, type: 'property', name: '里昂', en: 'LYON', group: 'france', price: 260, rent: 26 },
  { id: 26, type: 'chest', name: '命运' },
  { id: 27, type: 'property', name: '马赛', en: 'MARSEILLE', group: 'france', price: 280, rent: 28 },
  { id: 28, type: 'property', name: '伦敦', en: 'LONDON', group: 'uk', price: 300, rent: 30 },
  { id: 29, type: 'property', name: '曼彻斯特', en: 'MANCHESTER', group: 'uk', price: 300, rent: 30 },
  { id: 30, type: 'gotojail', name: '入狱' },
  { id: 31, type: 'property', name: '爱丁堡', en: 'EDINBURGH', group: 'uk', price: 320, rent: 32 },
  { id: 32, type: 'property', name: '柏林', en: 'BERLIN', group: 'germany', price: 340, rent: 34 },
  { id: 33, type: 'chest', name: '命运' },
  { id: 34, type: 'property', name: '慕尼黑', en: 'MUNICH', group: 'germany', price: 340, rent: 34 },
  { id: 35, type: 'property', name: '法兰克福', en: 'FRANKFURT', group: 'germany', price: 360, rent: 36 },
  { id: 36, type: 'property', name: '纽约', en: 'NEW YORK', group: 'usa', price: 380, rent: 38 },
  { id: 37, type: 'property', name: '芝加哥', en: 'CHICAGO', group: 'usa', price: 400, rent: 40 },
  {
    id: 38,
    type: 'tax',
    name: '增值税',
    taxMode: 'vat',
    amount: VAT_START,
  },
  { id: 39, type: 'property', name: '洛杉矶', en: 'LOS ANGELES', group: 'usa', price: 420, rent: 42 },
]

// 基础租金统一按地价的 20% 计算，保证无盖房阶段也有足够的破产压力。
for (const tile of BOARD) {
  if (tile.type === 'property') tile.rent = Math.round((tile.price ?? 0) * 0.2)
}

const grouped: Record<GroupId, number[]> = {
  spain: [],
  brazil: [],
  italy: [],
  japan: [],
  china: [],
  france: [],
  uk: [],
  germany: [],
  usa: [],
}

for (const tile of BOARD) {
  if (tile.type === 'property' && tile.group) grouped[tile.group].push(tile.id)
}

export const GROUP_TILES = grouped
