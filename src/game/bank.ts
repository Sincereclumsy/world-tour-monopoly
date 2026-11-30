export type BankPolicyId =
  | 'propertyTax'
  | 'freezeBuild'
  | 'marketWinter'
  | 'tollSurge'
  | 'audit'

export interface BankPolicyCard {
  id: BankPolicyId
  name: string
  en: string
  text: string
}

export const BANK_POLICIES: BankPolicyCard[] = [
  {
    id: 'propertyTax',
    name: '地产税',
    en: 'PROPERTY LEVY',
    text: '所有富翁按当前地产价值的 3% 缴税（每处至少 $10，最多不超过其现金）。',
  },
  {
    id: 'freezeBuild',
    name: '冻结建设',
    en: 'BUILD FREEZE',
    text: '本轮所有富翁不能建造房屋或旅馆。',
  },
  {
    id: 'marketWinter',
    name: '市场寒冬',
    en: 'MARKET WINTER',
    text: '本轮银行支付的托管收益减半。',
  },
  {
    id: 'tollSurge',
    name: '过路费上涨',
    en: 'TOLL SURGE',
    text: '本轮银行地产过路费提高 50%。',
  },
  {
    id: 'audit',
    name: '审计',
    en: 'AUDIT',
    text: '现金最多的富翁缴纳其现金的 10%（至少 $100，最多不超过其现金）。',
  },
]

export const BANK_POLICY_DECK: BankPolicyId[] = [
  'propertyTax',
  'propertyTax',
  'freezeBuild',
  'freezeBuild',
  'marketWinter',
  'marketWinter',
  'tollSurge',
  'tollSurge',
  'audit',
  'audit',
]

export function bankPolicyById(id: string): BankPolicyCard | null {
  return BANK_POLICIES.find((card) => card.id === id) ?? null
}
