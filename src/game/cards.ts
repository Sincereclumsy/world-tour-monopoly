import { GO_POS } from './board'

export type CardEffect =
  | { kind: 'money'; amount: number }
  | { kind: 'moveTo'; pos: number }
  | { kind: 'moveBy'; steps: number }
  | { kind: 'jail' }
  | { kind: 'jailCard' }

export interface CardDef {
  id: string
  text: string
  effect: CardEffect
}

export const CHANCE_CARDS: CardDef[] = [
  { id: 'c1', text: '搭乘头等舱回到起点，领取 $300', effect: { kind: 'moveTo', pos: GO_POS } },
  { id: 'c2', text: '银行支付股息，获得 $50', effect: { kind: 'money', amount: 50 } },
  { id: 'c3', text: '支付道路维修费 $40', effect: { kind: 'money', amount: -40 } },
  { id: 'c4', text: '违章停车，直接入狱', effect: { kind: 'jail' } },
  { id: 'c5', text: '获得一张「出狱卡」', effect: { kind: 'jailCard' } },
  { id: 'c6', text: '乘坐特快列车前进 3 格', effect: { kind: 'moveBy', steps: 3 } },
  { id: 'c7', text: '赢得环球旅行大赛，获得 $100', effect: { kind: 'money', amount: 100 } },
  { id: 'c8', text: '支付医疗费用 $100', effect: { kind: 'money', amount: -100 } },
  { id: 'c9', text: '继承一笔遗产，获得 $150', effect: { kind: 'money', amount: 150 } },
  { id: 'c10', text: '支付旅行保险 $50', effect: { kind: 'money', amount: -50 } },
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

export function drawCard(kind: 'chance' | 'chest'): CardDef {
  const pool = kind === 'chance' ? CHANCE_CARDS : CHEST_CARDS
  return pool[Math.floor(Math.random() * pool.length)]
}

export function findCard(kind: 'chance' | 'chest', id: string): CardDef {
  const pool = kind === 'chance' ? CHANCE_CARDS : CHEST_CARDS
  return pool.find((card) => card.id === id) ?? pool[0]
}
