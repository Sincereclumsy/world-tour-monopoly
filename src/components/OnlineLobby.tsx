import { useEffect, useState } from 'react'
import type { OnlineRoom } from '../online/useOnlineRoom'

interface Props {
  online: OnlineRoom
  onBack: () => void
}

export function OnlineLobby({ online, onBack }: Props) {
  const [name, setName] = useState(() => {
    try {
      return window.localStorage.getItem('wtm-player-name') ?? ''
    } catch {
      return ''
    }
  })
  const [code, setCode] = useState(() => {
    if (online.roomCode) return online.roomCode
    try {
      return window.localStorage.getItem('wtm-last-room') ?? ''
    } catch {
      return ''
    }
  })
  const [mode, setMode] = useState<'create' | 'join'>(() => {
    try {
      return window.localStorage.getItem('wtm-last-room') ? 'join' : 'create'
    } catch {
      return 'create'
    }
  })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (online.roomCode) setCode(online.roomCode)
  }, [online.roomCode])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const saveName = (value: string) => {
    setName(value)
    try {
      window.localStorage.setItem('wtm-player-name', value)
    } catch {
      // ignore
    }
  }

  const create = () => {
    saveName(name)
    online.createRoom(name)
  }

  const join = () => {
    saveName(name)
    online.joinRoom(code, name)
  }

  const copyCode = async () => {
    if (!online.lobby) return
    try {
      await navigator.clipboard.writeText(online.lobby.roomCode)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const leave = () => {
    online.leaveRoom()
    onBack()
  }

  const lobby = online.lobby
  const inLobby =
    Boolean(lobby) &&
    (online.phase === 'lobby' || online.phase === 'playing')

  if (online.phase === 'creating' || online.phase === 'joining') {
    return (
      <main className="online-screen">
        <section className="online-card online-wait-card">
          <span className="side-kicker">
            {online.phase === 'creating' ? 'CREATING ROOM' : 'CONNECTING'}
          </span>
          <h1 className="online-title">
            {online.phase === 'creating' ? '正在创建房间' : '正在连接房主'}
          </h1>
          <p className="online-sub">
            {online.phase === 'creating'
              ? '正在向联机服务器登记房间码，请稍候。'
              : `正在寻找房间 ${online.roomCode ?? ''}，请让房主保持页面开启。`}
          </p>
          <span className="online-spinner" aria-hidden />
          <button className="btn ghost sm" onClick={leave}>
            取消
          </button>
        </section>
      </main>
    )
  }

  if (inLobby && lobby) {
    const me = lobby.players.find((player) => player.seat === online.localSeat)
    const ready = Boolean(me?.ready)

    return (
      <main className="online-screen">
        <section className="online-card">
          <header className="online-head">
            <div>
              <span className="side-kicker">P2P ROOM LOBBY</span>
              <h1 className="online-title">联机房间</h1>
              <p className="online-sub">
                房主浏览器负责对局同步 · 房主页面需要保持开启
              </p>
            </div>
            <button className="btn ghost sm" onClick={leave}>
              离开
            </button>
          </header>

          <div className="online-code-box">
            <div>
              <span className="online-label">房间码</span>
              <strong className="online-code">{lobby.roomCode}</strong>
            </div>
            <button className="btn primary sm" onClick={copyCode}>
              {copied ? '已复制' : '复制房间码'}
            </button>
          </div>

          <div className="online-players">
            {lobby.players.map((player) => {
              const isMe = player.seat === online.localSeat
              return (
                <div
                  className={`online-player ${player.isHost ? 'is-host' : ''} ${
                    isMe ? 'is-me' : ''
                  }`}
                  key={player.seat}
                >
                  <span
                    className="online-avatar"
                    style={{
                      background: player.color,
                      boxShadow: `0 0 16px ${player.color}55`,
                    }}
                  >
                    {player.name.slice(0, 1)}
                  </span>
                  <div className="online-player-main">
                    <strong>
                      {player.name}
                      {isMe && <i className="online-you">你</i>}
                      {player.isHost && <i className="online-host-tag">房主</i>}
                    </strong>
                    <span>
                      {player.isHost
                        ? '等待其他玩家加入'
                        : player.ready
                          ? '已准备'
                          : '未准备'}
                    </span>
                  </div>
                  <span
                    className={`online-status-dot ${
                      player.ready || player.isHost ? 'is-ready' : ''
                    }`}
                  />
                </div>
              )
            })}
          </div>

          <div className="online-empty-seats">
            {Array.from({ length: Math.max(0, 4 - lobby.players.length) }, (_, index) => (
              <span key={index}>空位</span>
            ))}
          </div>

          <div className="online-lobby-note">
            {online.isHost
              ? '所有已加入玩家准备后，由你开始游戏。'
              : '准备后等待房主开始游戏。'}
          </div>

          <footer className="online-foot">
            <span>
              {lobby.players.length}/{lobby.maxPlayers} 人 ·
              至少 {lobby.minPlayers} 人可开始
            </span>
            {online.isHost ? (
              <button
                className="btn primary"
                disabled={!lobby.canStart}
                onClick={online.startGame}
              >
                开始游戏
              </button>
            ) : (
              <button
                className={`btn ${ready ? 'ghost' : 'primary'}`}
                onClick={() => online.toggleReady(!ready)}
              >
                {ready ? '取消准备' : '准备'}
              </button>
            )}
          </footer>
        </section>
      </main>
    )
  }

  return (
    <main className="online-screen">
      <section className="online-card">
        <header className="online-head">
          <div>
            <span className="side-kicker">P2P MULTIPLAYER</span>
            <h1 className="online-title">和朋友联机</h1>
            <p className="online-sub">
              不需要服务器。一个人当房主，其他人用房间码直接连到房主浏览器。
            </p>
          </div>
          <button className="btn ghost sm" onClick={onBack}>
            返回
          </button>
        </header>

        {online.error && (
          <div className="online-error">
            <strong>联机失败</strong>
            <span>{online.error}</span>
          </div>
        )}

        <div className="online-mode-tabs">
          <button
            className={`online-mode-tab ${mode === 'create' ? 'is-on' : ''}`}
            onClick={() => setMode('create')}
          >
            创建房间
            <span>成为房主</span>
          </button>
          <button
            className={`online-mode-tab ${mode === 'join' ? 'is-on' : ''}`}
            onClick={() => setMode('join')}
          >
            加入房间
            <span>输入房间码</span>
          </button>
        </div>

        <label className="online-field">
          <span>你的名字</span>
          <input
            value={name}
            maxLength={10}
            placeholder="旅行者"
            onChange={(event) => saveName(event.target.value)}
          />
        </label>

        {mode === 'join' && (
          <label className="online-field">
            <span>6 位房间码</span>
            <input
              className="online-code-input"
              value={code}
              maxLength={6}
              placeholder="ABC123"
              onChange={(event) =>
                setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
              }
            />
          </label>
        )}

        <button
          className="btn primary online-submit"
          disabled={
            online.phase === 'error'
              ? false
              : mode === 'join'
                ? code.length !== 6
                : false
          }
          onClick={mode === 'create' ? create : join}
        >
          {mode === 'create' ? '创建联机房间' : '加入联机房间'}
        </button>

        <p className="online-foot-note">
          房主需要保持网页开启。房主关闭或刷新页面后，当前房间会结束。
          部分严格网络环境可能无法建立 P2P 连接。
        </p>
      </section>
    </main>
  )
}
