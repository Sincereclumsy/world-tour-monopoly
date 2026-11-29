import { useEffect, useRef, useState } from 'react'
import {
  BOARD,
  GROUP_INFO,
  maintenanceIntervalFor,
  nextMaintenanceRound,
} from '../game/board'
import type { GameState, Player } from '../game/types'

interface Props {
  state: GameState
  onRestart: () => void
  muted: boolean
  onToggleMute: () => void
  onOpenRules: () => void
  onProposeCooperation: () => void
  onRequestEndCooperation: () => void
  online?: {
    roomCode: string
    localPlayerId: number
    isHost: boolean
  } | null
  onLeaveRoom?: () => void
}

const money = (value: number) =>
  value < 0
    ? `-$${Math.abs(value).toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`

function propertiesOf(state: GameState, playerId: number) {
  return BOARD.filter(
    (tile) => tile.type === 'property' && state.ownership[tile.id] === playerId,
  )
}

function wealthOrder(state: GameState): Player[] {
  const positions = new Map(
    state.wealthRanking.map((entry, index) => [entry.playerId, index]),
  )

  return [...state.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1
    return (
      (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
      a.id - b.id
    )
  })
}

function WealthRow({
  player,
  active,
  state,
  rank,
  leader,
  coalitionMember,
  isYou,
}: {
  player: Player
  active: boolean
  state: GameState
  rank: number | null
  leader: boolean
  coalitionMember: boolean
  isYou: boolean
}) {
  const owned = propertiesOf(state, player.id)
  const prevCash = useRef(player.cash)
  const [delta, setDelta] = useState<{ value: number; id: number } | null>(null)

  useEffect(() => {
    const diff = player.cash - prevCash.current
    if (diff !== 0) {
      setDelta({ value: diff, id: Date.now() + Math.random() })
    }
    prevCash.current = player.cash
  }, [player.cash])

  useEffect(() => {
    if (!delta) return
    const timer = window.setTimeout(() => setDelta(null), 1500)
    return () => window.clearTimeout(timer)
  }, [delta])

  return (
    <div
      className={`player-row wealth-row ${active ? 'is-active' : ''} ${
        player.bankrupt ? 'is-out' : ''
      } ${coalitionMember ? 'is-coalition' : ''}`}
      style={
        active
          ? {
              borderColor: player.color,
              boxShadow: `0 3px 0 rgba(94, 76, 51, 0.1), inset 0 0 0 1px rgba(255, 251, 242, 0.9)`,
            }
          : coalitionMember
            ? {
                borderColor: `${player.color}66`,
                background: 'linear-gradient(90deg, rgba(255, 250, 239, 0.96), rgba(248, 239, 222, 0.66))',
              }
            : undefined
      }
    >
      <span
        className={`wealth-rank ${leader ? 'is-top' : ''}`}
        title={player.bankrupt ? '已出局' : '上一轮结算排名'}
      >
        {player.bankrupt ? 'OUT' : String(rank ?? 0).padStart(2, '0')}
      </span>

      <span
        className="avatar"
        style={{ background: player.color, boxShadow: `0 0 14px ${player.color}55` }}
      >
        {player.name.slice(0, 1)}
      </span>

      <div className="player-main">
        <div className="player-top">
          <span className="player-name">{player.name}</span>
          <span className="player-index">P{player.id + 1}</span>
          {isYou && <span className="you-tag">你</span>}
          {leader && !player.bankrupt && <span className="leader-tag">领跑</span>}
          {active && <span className="acting-tag">行动中</span>}
          {coalitionMember && <span className="coop-tag">联合</span>}
          {player.inJail && <span className="jail-tag">狱</span>}
          {player.jailCards > 0 && <span className="card-tag">出狱卡 ×{player.jailCards}</span>}
          {player.connectionCards > 0 && (
            <span className="card-tag">关系户 ×{player.connectionCards}</span>
          )}
          {player.connectionStage === 'skip' && (
            <span className="card-tag">下回合跳过</span>
          )}
          {player.connectionStage === 'travel' && (
            <span className="card-tag">待选目的地</span>
          )}
        </div>
        <div className="player-cash-row">
          <span className="player-cash">{money(player.cash)}</span>
          {delta && (
            <span
              key={delta.id}
              className={`cash-delta ${delta.value > 0 ? 'is-up' : 'is-down'}`}
              aria-hidden
            >
              {delta.value > 0 ? '+' : '-'}
              {money(Math.abs(delta.value))}
            </span>
          )}
        </div>
        <div className="player-meta">
          {player.bankrupt
            ? '已出局'
            : `${owned.length} 处地产 · 位于 ${BOARD[player.pos].name}`}
        </div>
        <div className="prop-strip">
          {owned.map((tile) => {
            const color = tile.group ? GROUP_INFO[tile.group].color : '#8792ad'
            return (
              <span
                key={tile.id}
                className="prop-chip"
                style={{ background: color, boxShadow: `0 0 8px ${color}66` }}
                title={tile.name}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function SidePanel({
  state,
  onRestart,
  muted,
  onToggleMute,
  onOpenRules,
  onProposeCooperation,
  onRequestEndCooperation,
  online = null,
  onLeaveRoom,
}: Props) {
  const isBankMode = state.mode === 'bank'
  const logs = state.log.slice(-8).reverse()
  const ranked = wealthOrder(state)
  const rankOf = new Map(
    ranked
      .filter((player) => !player.bankrupt)
      .map((player, index) => [player.id, index + 1]),
  )
  const hasClearLeader =
    state.wealthRanking.length > 1 &&
    state.wealthRanking[0].total > state.wealthRanking[1].total
  const current = state.players[state.current]
  const taxInterval = maintenanceIntervalFor(state.players.length)
  const nextTax = nextMaintenanceRound(
    state.players.length,
    state.round,
    state.maxRounds,
  )
  const cooperation = state.cooperation
  const invite = state.cooperationInvite
  const coalitionIds = new Set(cooperation?.memberIds ?? [])
  const currentIsMember = Boolean(
    cooperation && current && !current.bankrupt && coalitionIds.has(current.id),
  )
  const canEndCooperation =
    currentIsMember && (!online || online.localPlayerId === current?.id)
  const inviteInitiator = invite ? state.players[invite.initiatorId] : null
  const invitePartner = invite ? state.players[invite.partnerId] : null
  const inviteLeader = invite ? state.players[invite.leaderId] : null
  const members = cooperation
    ? cooperation.memberIds.map((id) => state.players[id]).filter(Boolean)
    : []
  const coalitionLeader =
    cooperation?.leaderId != null ? state.players[cooperation.leaderId] : null
  const maxMemberWorth = cooperation
    ? Math.max(
        0,
        ...cooperation.memberIds.map(
          (id) =>
            state.wealthRanking.find((entry) => entry.playerId === id)?.total ??
            0,
        ),
      )
    : 0
  const coalitionGoal = cooperation?.leaderTotal ?? 0
  const coalitionProgress =
    coalitionGoal > 0
      ? Math.min(100, Math.round((maxMemberWorth / coalitionGoal) * 100))
      : 0
  const canProposeInvite =
    !online ||
    (invite !== null && online.localPlayerId === invite.initiatorId)
  const showCoopInvite = Boolean(invite && !cooperation && canProposeInvite)

  return (
    <aside className="side">
      <div className="side-head">
        <div>
          <span className="side-kicker">
            {isBankMode ? 'BANK CRISIS · TEAM STATUS' : online ? 'ONLINE · WEALTH RANK' : 'WEALTH RANK'}
          </span>
          <h2>{isBankMode ? '银行危机' : '财富榜'}</h2>
          <span className="round-line">
            <b>第 {String(state.round).padStart(2, '0')} 回合</b>
            <span> / {state.maxRounds}</span>
          </span>
          {online && (
            <span className="online-room-line">房间 {online.roomCode}</span>
          )}
          {isBankMode && state.bank && (
            <span className="bank-status-line">
              金库 <b>{money(state.bank.reserve)}</b> · 上轮托管 −
              {money(state.bank.lastDividend)} · 银行地产 {state.bank.land.length} 处
            </span>
          )}
          <span className="tax-schedule-line">
            <i />
            地产税
            {taxInterval === 1 ? '每回合' : `每 ${taxInterval} 回合`} ·
            {nextTax !== null
              ? ` 下次第 ${String(nextTax).padStart(2, '0')} 回合`
              : ' 本局已结束'}
          </span>
          <span className="chance-deck-line">
            机会牌库 {state.chanceDeck.length} 张
            {state.chanceDeck.length === 0 && ' · 已耗尽，机会格转为命运'}
          </span>
          {state.direction < 0 && (
            <span className="direction-line">移动方向：逆时针</span>
          )}
          {(state.doubleLossArmed || state.doubleGainArmed) && (
            <span className="global-effect-line">
              {state.doubleLossArmed && '雪上加霜：下次支出翻倍'}
              {state.doubleLossArmed && state.doubleGainArmed && ' · '}
              {state.doubleGainArmed && '泡沫经济：下次收益翻倍'}
            </span>
          )}
          <span className="wealth-hint">
            {isBankMode ? '团队共享胜利 · 让银行金库归零' : '现金公开 · 地产估值隐藏'}
          </span>
        </div>
        <div className="side-actions">
          <button className="link-btn" onClick={onToggleMute} aria-pressed={!muted}>
            {muted ? '音效：关' : '音效：开'}
          </button>
          {online ? (
            <button className="link-btn" onClick={onLeaveRoom}>
              退出房间
            </button>
          ) : (
            <button className="link-btn" onClick={onRestart}>
              重新开始
            </button>
          )}
          <button className="rule-link" onClick={onOpenRules}>
            规则
          </button>
        </div>
      </div>

      {!isBankMode && cooperation && members.length === 2 ? (
        <div className="coop-active">
          <div className="coop-active-head">
            <span className="coop-live">COALITION ACTIVE</span>
            <span className="coop-round">R{cooperation.startedRound} 成立</span>
          </div>
          <div className="coop-pair">
            {members.map((member, index) => (
              <span className="coop-member" key={member.id}>
                {index > 0 && <i className="coop-link">+</i>}
                <span
                  className="coop-avatar"
                  style={{ background: member.color, boxShadow: `0 0 12px ${member.color}66` }}
                >
                  {member.name.slice(0, 1)}
                </span>
                <strong>{member.name}</strong>
              </span>
            ))}
          </div>
          <p className="coop-benefits-line">
            盟友租金 50% · 联合开发 · 代建 85% · 对外收租 120%
          </p>
          {coalitionLeader && coalitionGoal > 0 && (
            <div className="coop-goal">
              <div className="coop-goal-head">
                <span>自动解除目标</span>
                <b>
                  {money(maxMemberWorth)} / {money(coalitionGoal)}
                </b>
              </div>
              <div className="coop-goal-track">
                <i style={{ width: `${coalitionProgress}%` }} />
              </div>
              <p>
                任一成员资产超过成立时首富 {coalitionLeader.name} 的{' '}
                {money(coalitionGoal)} 后，联合自动解除。
              </p>
            </div>
          )}
          {canEndCooperation && state.phase !== 'gameover' && (
            <button className="btn ghost sm coop-end-btn" onClick={onRequestEndCooperation}>
              放弃合作
            </button>
          )}
        </div>
      ) : !isBankMode && showCoopInvite ? (
        <div className="coop-alert">
          <span className="coop-live">WEALTH GAP DETECTED</span>
          <strong>首富资产超过第二名的 1.25 倍</strong>
          <p>
            {inviteInitiator?.name} 可向 {invitePartner?.name} 发起联合阵线
            {inviteLeader ? `，共同对抗 ${inviteLeader.name}` : ''}。
          </p>
          <button
            className="btn primary sm"
            disabled={state.phase !== 'roll'}
            title={
              state.phase !== 'roll'
                ? '等下一位玩家进入掷骰阶段后可发起'
                : '向倒数第二名发起联合阵线'
            }
            onClick={onProposeCooperation}
          >
            发起合作
          </button>
        </div>
      ) : null}

      <div className="players" aria-label="财富榜排名">
        {ranked.map((player) => {
          const active =
            player.id === current?.id &&
            state.phase !== 'gameover' &&
            state.phase !== 'bank'
          const activeRank = player.bankrupt ? null : (rankOf.get(player.id) ?? null)
          return (
            <WealthRow
              key={player.id}
              player={player}
              active={active}
              state={state}
              rank={activeRank}
              leader={activeRank === 1 && hasClearLeader}
              coalitionMember={coalitionIds.has(player.id)}
              isYou={online?.localPlayerId === player.id}
            />
          )
        })}
      </div>

      <div className="log-panel">
        <div className="log-head">
          <span className="side-kicker">EVENT LOG</span>
          <span className="log-count">{logs.length} EVENTS</span>
        </div>
        <div className="log-list">
          {logs.map((line, index) => (
            <p className="log-line" key={`${state.log.length}-${index}`}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </aside>
  )
}
