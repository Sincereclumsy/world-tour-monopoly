import { useRef } from 'react'
import { COOPERATION_TRIGGER_RATIO } from '../game/board'
import type { Action, GameState } from '../game/types'
import type { ToastInput } from './Toast'

interface Props {
  state: GameState
  mode: 'propose' | 'end'
  dispatch: (action: Action) => void
  onNotify: (toast: ToastInput) => void
  onClose: () => void
}

export function CooperationPanel({
  state,
  mode,
  dispatch,
  onNotify,
  onClose,
}: Props) {
  const submitted = useRef(false)
  const invite = state.cooperationInvite
  const cooperation = state.cooperation
  const current = state.players[state.current]

  if (mode === 'propose') {
    if (!invite) return null
    const initiator = state.players[invite.initiatorId]
    const partner = state.players[invite.partnerId]
    const leader = state.players[invite.leaderId]
    if (!initiator || !partner) return null

    const accept = () => {
      if (submitted.current) return
      submitted.current = true
      dispatch({
        type: 'START_COOPERATION',
        initiatorId: initiator.id,
        partnerId: partner.id,
      })
      onNotify({
        kicker: 'COALITION FORMED',
        title: '联合阵线成立',
        detail: `${initiator.name} + ${partner.name} · 共同对抗 ${leader?.name ?? '首富'}`,
        color: partner.color,
      })
      onClose()
    }

    const reject = () => {
      if (submitted.current) return
      submitted.current = true
      dispatch({
        type: 'REJECT_COOPERATION',
        initiatorId: initiator.id,
        partnerId: partner.id,
      })
      onNotify({
        kicker: 'COALITION DECLINED',
        title: '联合邀请被拒绝',
        detail: `${partner.name} 拒绝了 ${initiator.name} 的合作提案`,
        color: '#8f9bb8',
      })
      onClose()
    }

    return (
      <div className="manager-overlay coop-overlay" role="dialog" aria-modal="true" aria-label="联合阵线提案">
        <div className="manager-panel coop-panel">
          <header className="manager-head">
            <div>
              <span className="side-kicker">COALITION PROTOCOL</span>
              <h2>联合阵线提案</h2>
              <p className="manager-sub">
                首富总资产超过第二名的 {COOPERATION_TRIGGER_RATIO} 倍
                {leader ? ` · 当前首富 ${leader.name}` : ''}
              </p>
            </div>
            <button className="btn ghost sm" onClick={onClose}>
              关闭
            </button>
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
                <span>财富榜最后一名</span>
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
                <span>财富榜倒数第二名</span>
              </div>
            </div>

            <p className="coop-request">
              {initiator.name} 向 {partner.name} 发起联合阵线。请 {partner.name} 决定是否接受。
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
                <p>为盟友的城市建造只需支付正常费用的 85%；自己的城市仍为 100%。</p>
              </div>
              <div className="coop-benefit">
                <span>04</span>
                <strong>对外收租 120%</strong>
                <p>双方名下所有地块对联盟外玩家收租提升至原租金的 120%。</p>
              </div>
            </div>

            <div className="coop-note">
              合作没有固定期限。任意一方在自己的回合都可以点击「放弃合作」，确认后合作立即终止，
              另一方会收到提示。
            </div>
          </div>

          <footer className="manager-foot coop-foot">
            <span>需要 {partner.name} 确认</span>
            <div className="coop-foot-actions">
              <button className="btn ghost" onClick={reject}>
                拒绝合作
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

  if (!cooperation || !current) return null
  const partnerId = cooperation.memberIds.find((id) => id !== current.id)
  const partner = partnerId !== undefined ? state.players[partnerId] : null
  if (!partner || !cooperation.memberIds.includes(current.id)) return null

  const confirm = () => {
    if (submitted.current) return
    submitted.current = true
    dispatch({ type: 'END_COOPERATION', playerId: current.id })
    onNotify({
      kicker: 'COALITION TERMINATED',
      title: '联合阵线已终止',
      detail: `${current.name} 单方面退出 · ${partner.name} 已收到通知`,
      color: '#ff5c7a',
    })
    onClose()
  }

  return (
    <div className="manager-overlay coop-overlay" role="dialog" aria-modal="true" aria-label="确认终止联合阵线">
      <div className="manager-panel coop-panel coop-end-panel">
        <header className="manager-head">
          <div>
            <span className="side-kicker">COALITION TERMINATION</span>
            <h2>放弃合作？</h2>
            <p className="manager-sub">此操作会立即生效，无法撤销</p>
          </div>
          <button className="btn ghost sm" onClick={onClose}>
            返回
          </button>
        </header>

        <div className="manager-body">
          <div className="coop-end-visual">
            <span
              className="coop-big-avatar"
              style={{
                background: current.color,
                boxShadow: `0 0 30px ${current.color}66`,
              }}
            >
              {current.name.slice(0, 1)}
            </span>
            <span className="coop-break" aria-hidden>
              <i />
              <b>断</b>
              <i />
            </span>
            <span
              className="coop-big-avatar is-faded"
              style={{ background: partner.color }}
            >
              {partner.name.slice(0, 1)}
            </span>
          </div>

          <p className="coop-request">
            {current.name}，确认终止与 {partner.name} 的联合阵线吗？
          </p>

          <div className="coop-warning">
            <strong>终止后立即恢复：</strong>
            <span>盟友租金恢复原价；联合开发与代建 85% 失效；对外收租 120% 失效。</span>
            <span>{partner.name} 会收到你单方面退出的提示。</span>
          </div>
        </div>

        <footer className="manager-foot coop-foot">
          <span>退出方：{current.name}</span>
          <div className="coop-foot-actions">
            <button className="btn ghost" onClick={onClose}>
              继续合作
            </button>
            <button className="btn primary coop-confirm-end" onClick={confirm}>
              确认终止
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
