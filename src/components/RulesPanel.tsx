import { useEffect, useState, type ReactNode } from 'react'
import {
  BANK_DIVIDEND_RATE,
  BANK_GROUP_BONUS,
  BANK_GROUP_DIVIDEND_MULTIPLIER,
  BANK_MAX_ROUNDS,
  BANK_STARTING_RESERVE,
  BANK_TYCOON_START_CASH,
  INCOME_TAX_PERCENT,
  VAT_CAP,
  VAT_START,
  VAT_STEP,
} from '../game/board'

type ChapterId =
  | 'start'
  | 'property'
  | 'trade'
  | 'wealth'
  | 'cooperation'
  | 'bank'
  | 'end'

interface Chapter {
  id: ChapterId
  label: string
  kicker: string
  title: string
  lead: string
}

const CHAPTERS: Chapter[] = [
  {
    id: 'start',
    label: '基础',
    kicker: '01 / FIRST STEPS',
    title: '开始旅行',
    lead: '2–4 名玩家同屏轮流行动。买下世界名城，向路过的对手收取租金，最终成为资产最高的人。',
  },
  {
    id: 'property',
    label: '地产',
    kicker: '02 / PROPERTY',
    title: '地产与建造',
    lead: '同国城市集齐后，城市会变成真正的现金机器。房屋、抵押与维护费都需要提前规划。',
  },
  {
    id: 'trade',
    label: '交易',
    kicker: '03 / DEALS',
    title: '交易与冲突',
    lead: '交易、拍卖和强制收购，是在别人垄断之前改变地图版图的三种方式。',
  },
  {
    id: 'wealth',
    label: '财富榜',
    kicker: '04 / WEALTH RANK',
    title: '财富榜',
    lead: '右栏每轮结算一次总资产排名。现金公开，地产估值隐藏。',
  },
  {
    id: 'cooperation',
    label: '联合',
    kicker: '05 / COALITION',
    title: '联合阵线',
    lead: '当首富把所有人甩在身后，榜尾两名可以临时结盟，用合作开发追上差距。',
  },
  {
    id: 'bank',
    label: '银行危机',
    kicker: '06 / BANK CRISIS',
    title: '银行危机',
    lead: '1 名银行对抗 3 名富翁。取消富翁间收租，团队靠地产托管收益抽干银行金库。',
  },
  {
    id: 'end',
    label: '结算',
    kicker: '07 / FINAL CALL',
    title: '胜负与操作',
    lead: '达到本局回合上限（2 人 36 轮 / 3 人 30 轮 / 4 人 25 轮）或只剩最后一名玩家时，游戏结算。',
  },
]

function Section({
  no,
  title,
  children,
}: {
  no: string
  title: string
  children: ReactNode
}) {
  return (
    <section className="rules-section">
      <div className="rules-section-head">
        <span className="rules-no">{no}</span>
        <h3>{title}</h3>
      </div>
      {children}
    </section>
  )
}

function Points({ items }: { items: ReactNode[] }) {
  return (
    <ul className="rules-points">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

function StartChapter() {
  return (
    <>
      <div className="rules-stat-row">
        <span className="rules-stat"><b>2–4</b> 玩家</span>
        <span className="rules-stat"><b>$3,000</b> 起始资金</span>
        <span className="rules-stat"><b>36/30/25</b> 回合上限</span>
        <span className="rules-stat"><b>$300</b> 经过起点</span>
      </div>
      <Section no="01" title="一回合怎么进行">
        <Points
          items={[
            '掷骰前可以建房、卖房、抵押、与其他玩家交易、发起强制收购。',
            '掷骰后会依次移动、结算格子、支付租金或处理卡牌；购买无主城市或进入拍卖。',
            '所有玩家完成一次行动后记为 1 回合，财富榜在此时刷新。',
            '掷出双数可以再掷一次；连续三次双数直接入狱。',
          ]}
        />
      </Section>
      <Section no="02" title="起点、卡牌与监狱">
        <Points
          items={[
            '经过或停在起点领取 $300。',
            '机会卡与命运卡先展示卡面，点击「确定」后才真正结算移动、资金与后续地产。',
            '3 个机会格共享 14 张机会牌库，抽到即移出；右栏显示剩余张数，牌库耗尽后机会格全部变为命运格。',
            '关系户：保留后使用，直接进入监狱；下一回合只能跳过，再下一回合可任选一个格子抵达；可作为交易筹码。',
            '晕头转向：所有玩家改为逆时针移动，之后掷骰会沿棋盘反方向前进。',
            '监狱可以通过掷出双数、支付 $50 保释金或使用出狱卡离开；连续三次未掷出双数会强制保释。',
          ]}
        />
      </Section>
      <Section no="03" title="旅游格">
        <Points
          items={[
            '停在左上角的「旅游」格时，可以支付 $70，任选一个除监狱外的格子直接到达。',
            '马德里左侧的「津贴」格：停在该格领取 $60，不抽卡；银行危机模式中由银行支付。',
            '到达目的地后会立刻结算对应格子的效果：买地、租金、机会 / 命运、旅游津贴、税务，甚至「入狱」格。',
            '直接到达不会领取经过起点的 $300；也可以放弃旅游，继续留在旅游格原地。',
          ]}
        />
      </Section>
      <Section no="04" title="税务格">
        <Points
          items={[
            `所得税：停在所得税格时，缴纳当前现金的 ${INCOME_TAX_PERCENT}%（四舍五入）；现金越多，缴税越多。所得税格已与左侧机会格互换位置（第 6 格），机会格现在位于第 4 格。`,
            `增值税：起步 $${VAT_START}；每有一名玩家缴纳一次，下一次税额上调 $${VAT_STEP}，最高 $${VAT_CAP}。棋盘上的增值税格会实时显示当前税额。`,
            '当前玩家先按现有税额缴纳，缴纳之后再上调；达到上限后不再增加。',
            '缴税后现金不足会进入负现金补足流程，需要先抵押地产、卖房或交易补回现金，才能继续行动。',
          ]}
        />
      </Section>
      <Section no="05" title="游戏目标">
        <Points
          items={[
            '达到本局回合上限时按「现金 + 地产 + 建筑价值」排名，资产最高者获胜；2 人 36 轮、3 人 30 轮、4 人 25 轮。',
            '如果其他玩家全部破产，最后生还者立即获胜。',
            '最终结算会公开所有人的资产；对局中的财富榜则隐藏地产估值。',
          ]}
        />
      </Section>
    </>
  )
}

function PropertyChapter() {
  return (
    <>
      <Section no="01" title="买地与收租">
        <Points
          items={[
            '踩到无主城市可以按标价购买；放弃购买会进入公开拍卖。',
            '中国是唯一的 4 城国家：深圳 $260、北京 $280、上海 $300、香港 $320；集齐难度更高，但垄断后租金回报也更高。',
            '踩到别人的城市需要支付租金；抵押中的城市不收租。',
            '每一档租金（基础、垄断翻倍、房屋、旅馆）先统一提高 5%，再减少 $5。',
            '集齐同一国家的全部城市后，该组租金翻倍，翻倍后同样先提高 5% 再减 $5。',
          ]}
        />
      </Section>
      <Section no="02" title="房屋与旅馆">
        <Points
          items={[
            '集齐同国城市后，掷骰前可以在自己的城市上建造，最多 4 栋房屋 + 1 座旅馆；第 4 栋在棋盘上显示为一栋别墅。',
            '同组房屋必须均衡建造：不能在一座城市上明显领先其他同组城市。',
            '建房成本随栋数递增：第 1–5 栋分别为基础建房费（地价 50%）的 1 / 1.5 / 2 / 2.5 / 3 倍。',
            '卖出建筑返还该栋建造费的一半；建筑越多租金越高，旅馆拥有最高租金。',
          ]}
        />
      </Section>
      <Section no="03" title="抵押与维护费">
        <Points
          items={[
            '同组没有建筑时可以抵押，获得 50% 地价；赎回需要支付 110%。',
            '维护费按人数定时征收：2 人每 3 回合、3 人每 2 回合、4 人每回合。征收前弹出账单，确认后才扣款；未集齐国家的城市按持有数量阶梯缴纳：1–2 处 4%、3–4 处 5%、5 处以上 6%（每处至少 $1），已集齐的国家免征。',
            '现金不足时不会自动卖房或抵押：游戏暂停，由玩家自行抵押地产、卖出建筑或与其他玩家交易，把现金补回 0 以上后才能继续；无力或不愿支付时可以宣告破产，剩余现金和地产移交给债权方。',
          ]}
        />
      </Section>
    </>
  )
}

function TradeChapter() {
  return (
    <>
      <Section no="01" title="玩家交易">
        <Points
          items={[
            '掷骰前可以与任一玩家交换城市和现金，支持还价。',
            '同组有建筑的城市需要先清空建筑才能交易；抵押状态随地产转移。',
            '每位玩家每轮第一次达成交易，可从银行获得 $100 补贴。',
          ]}
        />
      </Section>
      <Section no="02" title="垄断分红">
        <Points
          items={[
            '交易直接帮对方集齐国家时，卖方保留该组 20% 的未来租金。',
            '同时卖方获得 2 轮免租：这段时间经过该组城市不需要支付租金。',
          ]}
        />
      </Section>
      <Section no="03" title="强制收购">
        <Points
          items={[
            '每人每局限用 3 次，价格依次为地产当前价值的 6 / 9 / 12 倍，对方不能拒绝。',
            '当前价值 = 地价 + 已投入建筑；房子越多，强制收购价格越高。',
            '支付金额的 30% 补偿给原主，70% 收归银行。',
            '建筑和抵押会随地产转移，但不会触发垄断分红或免租。',
          ]}
        />
      </Section>
      <Section no="04" title="公开拍卖">
        <Points
          items={[
            '放弃购买无主城市时进入拍卖，所有未破产玩家轮流报价。',
            '可以按 +$5 / +$20 / +$50 / +$100 加价，也可以放弃。',
            '每次报价后有 8 秒决策时间，超时自动放弃；最高出价者成交，全部放弃则流拍。',
          ]}
        />
      </Section>
    </>
  )
}

function WealthChapter() {
  return (
    <>
      <Section no="01" title="财富榜怎么算">
        <Points
          items={[
            '排名依据是玩家的「现金 + 地产估值」之和；地产估值包括地价与建筑价值。',
            '榜上只显示现金、地产数量和状态，地产估值与总资产不显示。',
            '每轮所有玩家完成行动后刷新名次；现金会实时变化，名次按最近一次结算展示。',
          ]}
        />
      </Section>
      <Section no="02" title="联合阵线触发">
        <Points
          items={[
            '当首富总资产超过第二名的 1.25 倍，且场上至少还有 3 名玩家时，最后一名可以向倒数第二名发起合作。',
            '邀请由财富榜最后一名发起，倒数第二名可以同意或拒绝。',
            '拒绝后本次邀请消失，下一轮结算时重新判断是否再次出现。',
            '发起合作需要处于掷骰阶段；联合阵线成立后会立即生效。',
          ]}
        />
      </Section>
    </>
  )
}

function CooperationChapter() {
  return (
    <>
      <div className="rules-coop-grid">
        <div className="rules-coop-card">
          <span>01</span>
          <strong>盟友租金 50%</strong>
          <p>两人经过对方地产只支付原租金的 50%。</p>
        </div>
        <div className="rules-coop-card">
          <span>02</span>
          <strong>联合开发</strong>
          <p>两人合计拥有某国全部城市时，视为双方都集齐，可以各自建造。</p>
        </div>
        <div className="rules-coop-card">
          <span>03</span>
          <strong>代建 85%</strong>
          <p>为盟友城市建造只支付正常费用的 85%；自己的城市仍为 100%。</p>
        </div>
        <div className="rules-coop-card">
          <span>04</span>
          <strong>对外收租 120%</strong>
          <p>双方名下所有地块对联盟外玩家收租提升至原租金的 120%。</p>
        </div>
      </div>
      <Section no="01" title="合作的结束">
        <Points
          items={[
            '合作没有固定期限，双方会一直保持联盟，直到有人主动退出或成员破产。',
            '当任一成员的总资产超过联合成立时的财富榜首，联合阵线自动解除。',
            '轮到任一合作成员时，右栏会出现「放弃合作」按钮；点击并二次确认后立即终止。',
            '一方退出后，另一方会收到提示；盟友租金恢复原价，联合开发、代建折扣和 120% 收租立即失效。',
            '合作成员破产时，联合阵线自动终止。',
          ]}
        />
      </Section>
      <Section no="02" title="地图上的变化">
        <Points
          items={[
            '合作期间资产管理面板会显示盟友城市，并标注「盟友城市」和代建价格。',
            '联合阵线结束后，未集齐国家的城市会重新缴纳维护费。',
            '联合阵线不改变最终胜负规则：结束时仍然各自计算个人总资产。',
          ]}
        />
      </Section>
    </>
  )
}

function EndChapter() {
  return (
    <>
      <Section no="01" title="两种结束方式">
        <Points
          items={[
            '达到本局回合上限（2 人 36 轮、3 人 30 轮、4 人 25 轮）：所有存活玩家按「现金 + 地产 + 建筑价值」排名，最高者获胜。',
            '最后生还：其他玩家全部破产时，剩下的玩家立即获胜。',
            '最终结算会显示完整资产；对局过程中的财富榜隐藏地产估值。',
          ]}
        />
      </Section>
      <Section no="02" title="操作提示">
        <Points
          items={[
            '放置骰子后棋子才会移动，移动期间操作按钮会锁定。',
            '点击棋盘上的格子会弹出 2 秒信息卡，显示购地价、当前租金和地产归属。',
            '机会 / 命运卡必须点击「确定」后才会结算；资金和移动效果不会提前发生。',
            '中央全息动画用于购地、建造、拍卖成交、联合阵线成立 / 终止、入狱和出狱。',
            '右栏可以关闭音效；规则手册不影响对局状态。',
          ]}
        />
      </Section>
    </>
  )
}

function BankChapter() {
  return (
    <>
      <div className="rules-stat-row">
        <span className="rules-stat"><b>4</b> 人固定</span>
        <span className="rules-stat"><b>1</b> 银行 + 3 富翁</span>
        <span className="rules-stat"><b>{BANK_MAX_ROUNDS}</b> 回合</span>
        <span className="rules-stat"><b>${BANK_STARTING_RESERVE.toLocaleString('en-US')}</b> 银行金库</span>
      </div>
      <Section no="01" title="合作目标">
        <Points
          items={[
            `银行金库初始 $${BANK_STARTING_RESERVE.toLocaleString('en-US')}，三位富翁各 $${BANK_TYCOON_START_CASH.toLocaleString('en-US')}；三人共享胜利。`,
            '银行让三位富翁全部破产即获胜；富翁团队把银行金库降到 $0 即获胜。',
            `${BANK_MAX_ROUNDS} 回合结束银行仍有余额，则银行获胜；富翁破产后退出，不能继续赢。`,
          ]}
        />
      </Section>
      <Section no="02" title="队内免租与银行地产">
        <Points
          items={[
            '银行危机模式取消富翁之间的租金；踩到队友城市不付钱，地产价值改由银行托管收益体现。',
            '所有未售出城市归银行所有。踩到银行地产时，支付地价 10% 的过路费（最低 $10），或按标价/挂牌价买下。',
            '每回合银行阶段，银行可选择一块银行地产挂牌，价格由银行决定；团队可以买下，也可以放弃。',
            '如果没人买，土地继续归银行，团队下次踩到仍需付过路费。',
          ]}
        />
      </Section>
      <Section no="03" title="托管收益">
        <Points
          items={[
            `每回合结束，银行按团队地产当前价值的 ${Math.round(BANK_DIVIDEND_RATE * 100)}% 支付托管收益；地产越多、建筑越多，银行失血越快。`,
            `团队任意组合集齐一个国家时，该组地产的托管收益 ×${BANK_GROUP_DIVIDEND_MULTIPLIER}，并一次性支付 $${BANK_GROUP_BONUS}。`,
            '建房、抵押、卖房、赎回、起点工资、卡牌奖励和税费都会直接影响银行金库；抵押中的地产不产生托管收益。',
            '富翁破产时，其地产被银行收回并重新进入银行地产库；三位富翁全部破产时银行获胜。',
          ]}
        />
      </Section>
      <Section no="04" title="银行地产过路费">
        <Points
          items={[
            '银行地产不能建房或抵押，也没有普通租金；只按过路费或买地价结算。',
            '银行每回合最多挂牌一块地产；推荐挂牌价为标价的 50%–100%。定价太高可能无人购买，定价太低会加快团队积累托管收益。',
            '买卖银行地产的现金进入银行金库；银行金库是银行的生命值，公开显示。',
            '本模式禁用强制收购、联合阵线和交易补贴；富翁之间仍可正常交易城市、现金和卡牌。',
          ]}
        />
      </Section>
      <Section no="05" title="银行政策卡">
        <Points
          items={[
            '每个银行阶段抽 1 张政策卡；银行可以选择打出或跳过，未打出的卡会保留到之后的银行阶段。',
            '地产税：所有富翁按当前地产价值的 3% 缴税，每处至少 $10，最多不超过其现金。',
            '冻结建设：本轮所有富翁不能建造房屋或旅馆。',
            '市场寒冬：本轮银行支付的托管收益减半。',
            '过路费上涨：本轮银行地产过路费 +50%。',
            '审计：现金最多的富翁缴纳其现金的 10%，至少 $100，最多不超过其现金。',
            '政策卡只在银行阶段生效；打出的政策会显示在银行面板和事件日志中。',
          ]}
        />
      </Section>
    </>
  )
}

function ChapterContent({ id }: { id: ChapterId }) {
  switch (id) {
    case 'start':
      return <StartChapter />
    case 'property':
      return <PropertyChapter />
    case 'trade':
      return <TradeChapter />
    case 'wealth':
      return <WealthChapter />
    case 'cooperation':
      return <CooperationChapter />
    case 'bank':
      return <BankChapter />
    case 'end':
      return <EndChapter />
  }
}

export function RulesPanel({ onClose }: { onClose: () => void }) {
  const [chapterId, setChapterId] = useState<ChapterId>('start')
  const chapter = CHAPTERS.find((item) => item.id === chapterId) ?? CHAPTERS[0]

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="rules-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="游戏规则手册"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="rules-panel">
        <header className="rules-head">
          <div>
            <span className="side-kicker">WORLD TOUR // FIELD MANUAL</span>
            <h2>旅行者规则手册</h2>
            <p>2–4 人同屏热座 · 2/3/4 人分别为 36/30/25 回合 · 联合阵线版本</p>
          </div>
          <button className="btn ghost sm" onClick={onClose}>
            关闭
          </button>
        </header>

        <div className="rules-tabs" role="tablist" aria-label="规则章节">
          {CHAPTERS.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={item.id === chapter.id}
              className={`rules-tab ${item.id === chapter.id ? 'is-on' : ''}`}
              onClick={() => setChapterId(item.id)}
            >
              <span>{item.label}</span>
              <i>{item.kicker.split(' / ')[0]}</i>
            </button>
          ))}
        </div>

        <div className="rules-body">
          <div className="rules-chapter-intro">
            <span className="side-kicker">{chapter.kicker}</span>
            <h3>{chapter.title}</h3>
            <p>{chapter.lead}</p>
          </div>
          <ChapterContent id={chapter.id} />
        </div>

        <footer className="rules-foot">
          <span>规则不会改变当前对局状态 · ESC 或点击背景关闭</span>
          <button className="btn primary sm" onClick={onClose}>
            返回游戏
          </button>
        </footer>
      </div>
    </div>
  )
}
