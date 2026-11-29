import { GO_POS } from './board'

export type CardEffect =
  | { kind: 'money'; amount: number }
  | { kind: 'moveTo'; pos: number }
  | { kind: 'moveBy'; steps: number }
  | { kind: 'jail' }
  | { kind: 'jailCard' }
  | { kind: 'travelPass' }
  | { kind: 'blockTile' }
  | { kind: 'parity' }
  | { kind: 'doubleLoss' }
  | { kind: 'auctionDuel' }
  | { kind: 'fastForward' }
  | { kind: 'retreatAll'; steps: number }
  | { kind: 'doubleGain' }
  | { kind: 'connectionCard' }
  | { kind: 'reverseDirection' }

export interface CardDef {
  id: string
  text: string
  effect: CardEffect
}

export const CHANCE_CARDS: CardDef[] = [
  {
    id: 'tFreeTravel',
    text: '免费旅游卡：保留到旅游格使用，免除 $70 旅游费；可作为交易筹码',
    effect: { kind: 'travelPass' },
  },
  {
    id: 'tVip',
    text: '贵宾通行证：获得一张「出狱卡」；可作为交易筹码',
    effect: { kind: 'jailCard' },
  },
  {
    id: 'tBlock',
    text: '过河拆桥：选择一座城市，封锁两个回合；期间无法购买、盖房或收租',
    effect: { kind: 'blockTile' },
  },
  {
    id: 'tParity',
    text: '奇偶运：选择奇数或偶数，掷两颗骰子猜奇偶；猜对获得 $200，猜错失去 $200',
    effect: { kind: 'parity' },
  },
  {
    id: 'tSnowball',
    text: '雪上加霜：任何玩家下一次资金减少翻倍（集体交地产税除外），随后解除',
    effect: { kind: 'doubleLoss' },
  },
  {
    id: 'tDuel',
    text: '拍卖决斗：选择一座空城和另一名玩家，进行只能 +$50 的特殊拍卖；没有空城则作废',
    effect: { kind: 'auctionDuel' },
  },
  {
    id: 'tFast',
    text: '火速前进：保留，使用后下一次掷骰子必定掷出两个 6',
    effect: { kind: 'fastForward' },
  },
  {
    id: 'tRetreat',
    text: '退退退：其他所有玩家后退 3 格，仅移动，不结算落点',
    effect: { kind: 'retreatAll', steps: 3 },
  },
  {
    id: 'tBubble',
    text: '泡沫经济：任何玩家下一次获得收益时收益翻倍，随后解除',
    effect: { kind: 'doubleGain' },
  },
  {
    id: 'tConnection',
    text: '关系户：保留，使用后直接进入监狱；下一回合只能跳过，再下一回合可任选一个格子抵达；可作为交易筹码',
    effect: { kind: 'connectionCard' },
  },
  {
    id: 'tDizzy',
    text: '晕头转向：所有玩家改为逆时针移动',
    effect: { kind: 'reverseDirection' },
  },
]

/** 机会牌库初始内容；同名牌用重复 id 表示。 */
export const CHANCE_DECK_INITIAL: string[] = [
  'tFreeTravel',
  'tFreeTravel',
  'tVip',
  'tBlock',
  'tParity',
  'tSnowball',
  'tDuel',
  'tFast',
  'tFast',
  'tRetreat',
  'tRetreat',
  'tBubble',
  'tConnection',
  'tDizzy',
]

export const CHEST_CARDS: CardDef[] = [
  { id: 'f1', text: '回到起点，领取 $300', effect: { kind: 'moveTo', pos: GO_POS } },
  { id: 'f2', text: '出售股票获利 $50', effect: { kind: 'money', amount: 50 } },
  { id: 'f3', text: '支付住院费 $100', effect: { kind: 'money', amount: -100 } },
  { id: 'f4', text: '税务稽查，直接入狱', effect: { kind: 'jail' } },
  { id: 'f5', text: '获得一张「出狱卡」', effect: { kind: 'jailCard' } },
  { id: 'f6', text: '银行结算错误，获得 $200', effect: { kind: 'money', amount: 200 } },
  { id: 'f7', text: '支付保险费 $50', effect: { kind: 'money', amount: -50 } },
  { id: 'f8', text: '收取银行存款利息 $25', effect: { kind: 'money', amount: 25 } },
  { id: 'f9', text: '慈善捐款 $30', effect: { kind: 'money', amount: -30 } },
  { id: 'f10', text: '中了彩票，获得 $100', effect: { kind: 'money', amount: 100 } },
]

/** 机会卡从共享牌库中随机抽取并移除；命运卡仍按原规则随机抽取。 */
export function drawChanceCard(deck: string[]): {
  card: CardDef
  deck: string[]
} | null {
  if (deck.length === 0) return null
  const index = Math.floor(Math.random() * deck.length)
  const cardId = deck[index]
  return {
    card: CHANCE_CARDS.find((card) => card.id === cardId) ?? CHANCE_CARDS[0],
    deck: [...deck.slice(0, index), ...deck.slice(index + 1)],
  }
}

export function drawCard(kind: 'chance' | 'chest'): CardDef {
  const pool = kind === 'chance' ? CHANCE_CARDS : CHEST_CARDS
  return pool[Math.floor(Math.random() * pool.length)]
}

export function findCard(kind: 'chance' | 'chest', id: string): CardDef {
  const pool = kind === 'chance' ? CHANCE_CARDS : CHEST_CARDS
  return pool.find((card) => card.id === id) ?? pool[0]
}
