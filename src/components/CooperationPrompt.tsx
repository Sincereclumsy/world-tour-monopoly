import { useRef } from 'react'
import type { GameState } from '../game/types'
import type { CooperationOffer } from '../online/types'

interface Props {
  state: GameState
  offer: CooperationOffer
  onAccept: () => void
  onDecline: () => void
}

export function CooperationPrompt({
  state,
  offer,
  onAccept,
  onDecline,
}: Props) {
  const submitted = useRef(false)
  const initiator = state.players[offer.initiatorId]
  const partner = state.players[offer.partnerId]
  if (!initiator || !partner) return null

  const accept = () => {
    if (submitted.current) return
    submitted.current = true
    onAccept()
  }

  const decline = () => {
    if (submitted.current) return
    submitted.current = true
    onDecline()
  }

  return (
    <div
      className="manager-overlay coop-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="联合阵线邀请"
    >
      <div className="manager-panel coop-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">COALITION INVITATION</span>
            <h2>联合阵线邀请</h2>
            <p className="manager-sub">
              {initiator.name} 向你发起合作 · 需要你的确认
            </p>
          </div>
        </header>

        <div className="manager-body">
          <div className="coop-stage">
            <div className="coop-side">
              <span
                className="coop-big-avatar"
                style={{
                  background: initiator.color,
                  boxShadow: `0 0 30px ${initiator.color}66`,
                }}
              >
                {initiator.name.slice(0, 1)}
              </span>
              <strong>{initiator.name}</strong>
              <span>发起人</span>
            </div>
            <div className="coop-merge" aria-hidden>
              <i />
              <b>联合</b>
              <i />
            </div>
            <div className="coop-side">
              <span
                className="coop-big-avatar"
                style={{
                  background: partner.color,
                  boxShadow: `0 0 30px ${partner.color}66`,
                }}
              >
                {partner.name.slice(0, 1)}
              </span>
              <strong>{partner.name}</strong>
              <span>你</span>
            </div>
          </div>

          <p className="coop-request">
            {initiator.name} 希望和你组成联合阵线。接受后合作会立即生效。
          </p>

          <div className="coop-benefit-grid">
            <div className="coop-benefit">
              <span>01</span>
              <strong>盟友租金 50%</strong>
              <p>双方经过对方的城市只支付原租金的 50%。</p>
            </div>
            <div className="coop-benefit">
              <span>02</span>
              <strong>联合开发</strong>
              <p>两人合计拥有某国全部城市时，视为双方都集齐，可各自建造。</p>
            </div>
            <div className="coop-benefit">
              <span>03</span>
              <strong>代建 85%</strong>
              <p>为盟友的城市建造只需支付正常费用的 85%。</p>
            </div>
            <div className="coop-benefit">
              <span>04</span>
              <strong>对外收租 120%</strong>
              <p>双方名下地块对联盟外玩家收租提升至 120%。</p>
            </div>
          </div>

          <div className="coop-note">
            合作没有固定期限。任意一方在自己的回合都可以退出，退出后立即生效。
          </div>
        </div>

        <footer className="manager-foot coop-foot">
          <span>请 {partner.name} 做出决定</span>
          <div className="coop-foot-actions">
            <button className="btn ghost" onClick={decline}>
              拒绝
            </button>
            <button className="btn primary" onClick={accept}>
              同意合作
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
