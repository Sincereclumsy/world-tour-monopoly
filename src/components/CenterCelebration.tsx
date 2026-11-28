import type { CSSProperties } from 'react'

export type CelebrationKind =
  | 'buy'
  | 'forced'
  | 'build'
  | 'cooperation'
  | 'cooperationEnd'
  | 'jail'
  | 'release'
  | 'auction'
  | 'travel'
  | 'chanceEmpty'
  | 'cash'

export interface CelebrationInput {
  kind: CelebrationKind
  title: string
  subtitle: string
  detail: string
  accent: string
  playerColor: string
  secondaryColor?: string
}

export interface CelebrationData extends CelebrationInput {
  id: number
}

const META: Record<CelebrationKind, { kicker: string; foot: string }> = {
  buy: { kicker: 'PROPERTY ACQUIRED', foot: '都市已并入你的版图' },
  forced: { kicker: 'FORCED ACQUISITION', foot: '强制交割完成' },
  build: { kicker: 'CONSTRUCTION COMPLETE', foot: '建筑已接入城市电网' },
  cooperation: { kicker: 'COALITION FORMED', foot: '联合阵线已接入' },
  cooperationEnd: { kicker: 'COALITION DISSOLVED', foot: '合作效果已解除' },
  jail: { kicker: 'SECURITY LOCKDOWN', foot: '行动已暂停' },
  release: { kicker: 'SECURITY RELEASED', foot: '行动已恢复' },
  auction: { kicker: 'AUCTION COMPLETE', foot: '竞拍地产已交割' },
  travel: { kicker: 'TRAVEL DEPARTURE', foot: '下一站，出发' },
  chanceEmpty: { kicker: 'CHANCE DECK EMPTY', foot: '机会格已全部转为命运格' },
  cash: { kicker: 'CASH OUT', foot: '资金已从账户扣除' },
}

function CelebrationArt({ kind }: { kind: CelebrationKind }) {
  if (kind === 'buy' || kind === 'forced') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <polygon className="celebration-hex" points="60,4 110,32 110,88 60,116 10,88 10,32" />
        <path className="celebration-city" d="M32 88V60h12v28M52 88V42h16v46M76 88V66h12v22" />
        <line className="celebration-line" x1="20" y1="94" x2="100" y2="94" />
        <circle className="celebration-node" cx="60" cy="27" r="3" />
      </svg>
    )
  }

  if (kind === 'build') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <path className="celebration-roof" d="M24 62 60 32l36 30" />
        <rect className="celebration-house" x="36" y="62" width="48" height="32" />
        <rect className="celebration-door" x="54" y="74" width="12" height="20" />
        <line className="celebration-line" x1="18" y1="94" x2="102" y2="94" />
        <line className="celebration-beam" x1="60" y1="32" x2="60" y2="94" />
      </svg>
    )
  }

  if (kind === 'cooperation' || kind === 'cooperationEnd') {
    const broken = kind === 'cooperationEnd'
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <path className="celebration-hex celebration-hex-a" d="M34 34l20 11v30L34 86 14 75V45z" />
        <path className="celebration-hex celebration-hex-b" d="M86 34l20 11v30L86 86 66 75V45z" />
        {broken ? (
          <path className="celebration-break" d="M54 54l6 6-6 6 6 6" />
        ) : (
          <>
            <line className="celebration-link" x1="54" y1="60" x2="66" y2="60" />
            <circle className="celebration-node" cx="54" cy="60" r="3.2" />
            <circle className="celebration-node node-b" cx="66" cy="60" r="3.2" />
            <path className="celebration-arc" d="M40 88q20 12 40 0" />
          </>
        )}
      </svg>
    )
  }

  if (kind === 'jail') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <rect className="celebration-cell" x="29" y="26" width="62" height="68" rx="7" />
        <path className="celebration-bars" d="M43 36v48M56 36v48M69 36v48M82 36v48" />
        <path className="celebration-lock" d="M50 58V48a10 10 0 0 1 20 0v10M46 58h28v23H46z" />
        <circle className="celebration-node" cx="60" cy="20" r="2.6" />
      </svg>
    )
  }

  if (kind === 'release') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <path className="celebration-release-door" d="M34 94V26h36v68" />
        <path className="celebration-release-arrow" d="M58 60h31m-9-9 9 9-9 9" />
        <path className="celebration-line" d="M20 96h84" />
        <circle className="celebration-node" cx="37" cy="60" r="2.8" />
      </svg>
    )
  }

  if (kind === 'auction') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <path className="celebration-gavel" d="M36 66 66 36l15 15-30 30z" />
        <path className="celebration-gavel-head" d="M67 24 92 49l-7 7-25-25z" />
        <line className="celebration-line" x1="34" y1="92" x2="86" y2="92" />
        <path className="celebration-auction-spark" d="M42 40 30 28m48 48 12 12" />
        <circle className="celebration-node" cx="70" cy="86" r="2.6" />
      </svg>
    )
  }

  if (kind === 'chanceEmpty') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <rect className="celebration-cell" x="24" y="38" width="30" height="42" rx="4" transform="rotate(-12 39 59)" />
        <rect className="celebration-cell" x="45" y="32" width="30" height="42" rx="4" />
        <rect className="celebration-cell" x="66" y="38" width="30" height="42" rx="4" transform="rotate(12 81 59)" />
        <path className="celebration-line" d="M20 94h80" />
        <circle className="celebration-node" cx="60" cy="20" r="3" />
      </svg>
    )
  }

  if (kind === 'travel') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle className="celebration-travel-sun" cx="76" cy="38" r="18" />
        <path
          className="celebration-travel-route"
          d="M14 92c24-18 34 2 48-24S82 35 106 30"
        />
        <path className="celebration-travel-plane" d="M79 31l27 11-25 7 6-9z" />
        <path className="celebration-travel-fold" d="M84 40l13 2" />
        <circle className="celebration-node" cx="14" cy="92" r="3" />
        <circle className="celebration-node node-b" cx="106" cy="30" r="3" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 120 120" aria-hidden>
      <circle className="celebration-coin" cx="60" cy="48" r="27" />
      <path className="celebration-coin-line" d="M48 48h24" />
      <path className="celebration-coin-arrow" d="M60 67v25m-9-9 9 9 9-9" />
      <circle className="celebration-node" cx="60" cy="16" r="2.6" />
    </svg>
  )
}

export function CenterCelebration({ data }: { data: CelebrationData }) {
  const meta = META[data.kind]

  return (
    <div
      className={`center-celebration is-${data.kind}`}
      role="status"
      aria-live="polite"
      style={
        {
          '--accent': data.accent,
          '--player': data.playerColor,
          '--player2': data.secondaryColor ?? data.playerColor,
          background: `radial-gradient(circle at 50% 38%, ${data.accent}20, transparent 64%), linear-gradient(155deg, #fffaf0, #f1e2c7)`,
        } as CSSProperties
      }
    >
      <span className="celebration-grid" aria-hidden />
      <span className="celebration-ring" aria-hidden />
      <span className="celebration-scan" aria-hidden />
      <span className="celebration-stamp" aria-hidden>
        <span>WORLD TOUR</span>
        <b>AIR MAIL</b>
      </span>

      <div className="celebration-art">
        <CelebrationArt kind={data.kind} />
      </div>

      <span className="celebration-kicker">{meta.kicker}</span>
      <h2 className="celebration-title">{data.title}</h2>
      <p className="celebration-sub">{data.subtitle}</p>
      <span className="celebration-detail">{data.detail}</span>

      <div className="celebration-progress">
        <i />
      </div>
      <span className="celebration-foot">{meta.foot}</span>
    </div>
  )
}
