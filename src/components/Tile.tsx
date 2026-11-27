import type { CSSProperties } from 'react'
import { GROUP_INFO, HOTEL_LEVEL } from '../game/board'
import type { Player, TileDef } from '../game/types'
import { Landmark } from './Landmark'

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner'

interface Props {
  tile: TileDef
  side: TileSide
  style: CSSProperties
  owner: Player | null
  houses: number
  mortgaged: boolean
  chips: Player[]
  currentId: number
}

const SIDE_ROTATION: Record<TileSide, number> = {
  bottom: -90,
  left: 0,
  top: 90,
  right: 180,
  corner: 0,
}

const CORNER_ROTATION: Record<number, number> = {
  0: -90,
  10: 0,
  20: 90,
  30: 180,
}

export function Tile({
  tile,
  side,
  style,
  owner,
  houses,
  mortgaged,
  chips,
  currentId,
}: Props) {
  const group = tile.group ? GROUP_INFO[tile.group] : null
  const shipRotation =
    side === 'corner' ? (CORNER_ROTATION[tile.id] ?? 0) : SIDE_ROTATION[side]
  const tintOrigin =
    side === 'bottom'
      ? '50% 0%'
      : side === 'top'
        ? '50% 100%'
        : side === 'left'
          ? '100% 50%'
          : side === 'right'
            ? '0% 50%'
            : '50% 50%'

  const ownerWash = owner
    ? `linear-gradient(180deg, ${owner.color}18, ${owner.color}06), `
    : ''

  const tileStyle: CSSProperties = {
    ...style,
    ...(group
      ? {
          background: `${ownerWash}radial-gradient(140% 110% at ${tintOrigin}, ${group.color}29, transparent 62%), linear-gradient(180deg, rgba(255,255,255,.03), rgba(255,255,255,.012))`,
        }
      : {}),
    ...(owner
      ? {
          boxShadow: `inset 0 0 0 2px ${owner.color}, inset 0 0 26px ${owner.color}40`,
        }
      : {}),
  }

  return (
    <div
      className={`tile side-${side} tile-${tile.type} ${owner ? 'is-owned' : ''} ${mortgaged ? 'is-mortgaged' : ''}`}
      style={tileStyle}
      data-tile-id={tile.id}
      title={
        tile.type === 'property' && group
          ? `${group.name} · ${tile.name} $${tile.price} · 租金 $${tile.rent}`
          : undefined
      }
    >
      {group && (
        <span
          className="color-band"
          style={{ background: group.color, boxShadow: `0 0 14px ${group.color}66` }}
        >
          <span className="band-label">{group.name}</span>
        </span>
      )}

      {tile.type === 'property' && group && (
        <div className="tile-landmark" style={{ color: group.color }}>
          <Landmark id={tile.id} />
        </div>
      )}

      <div className="tile-body">
        {tile.type === 'property' && (
          <>
            <span className={`tile-name ${tile.name.length > 4 ? 'is-long' : ''}`}>
              {tile.name}
            </span>
            <span className="tile-price">${tile.price}</span>
          </>
        )}

        {tile.type === 'chance' && (
          <div className="tile-special">
            <span className="special-glyph">?</span>
            <span className="special-label">机会</span>
          </div>
        )}

        {tile.type === 'chest' && (
          <div className="tile-special">
            <span className="special-glyph special-glyph-round">★</span>
            <span className="special-label">命运</span>
          </div>
        )}

        {tile.type === 'tax' && (
          <>
            <span className="tile-name">{tile.name}</span>
            <span className="tile-price">${tile.amount}</span>
          </>
        )}

        {tile.type === 'go' && (
          <div className="corner-face">
            <span className="corner-en">GO</span>
            <span className="corner-name">起点</span>
            <span className="corner-sub">领取 $200</span>
          </div>
        )}

        {tile.type === 'jail' && (
          <div className="corner-face">
            <span className="jail-bars" aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="corner-name">监狱</span>
            <span className="corner-sub">探监</span>
          </div>
        )}

        {tile.type === 'freeparking' && (
          <div className="corner-face">
            <span className="corner-en">FREE</span>
            <span className="corner-name">免费停车</span>
            <span className="corner-sub">歇一歇</span>
          </div>
        )}

        {tile.type === 'gotojail' && (
          <div className="corner-face">
            <span className="corner-en">ALERT</span>
            <span className="corner-name">入狱</span>
            <span className="corner-sub">前往监狱</span>
          </div>
        )}
      </div>

      {tile.type === 'property' && houses > 0 && (
        <span
          className={`houses ${houses === HOTEL_LEVEL ? 'is-hotel' : ''}`}
          title={
            houses === HOTEL_LEVEL ? '旅馆' : `${houses} 栋房屋`
          }
        >
          {houses === HOTEL_LEVEL ? (
            <i className="hotel" />
          ) : (
            Array.from({ length: houses }, (_, index) => <i className="house" key={index} />)
          )}
        </span>
      )}

      {mortgaged && <span className="mortgage-tag">抵押</span>}

      {owner && (
        <span
          className="owner-badge"
          style={{ background: owner.color, boxShadow: `0 0 12px ${owner.color}aa` }}
          title={`属于 ${owner.name}`}
        >
          P{owner.id + 1}
        </span>
      )}

      {chips.length > 0 && (
        <div className="chips">
          {chips.map((player) => (
            <span
              key={player.id}
              className={`ship ${player.id === currentId ? 'is-current' : ''}`}
              style={{ color: player.color }}
              title={player.name}
            >
              <span
                className="ship-rot"
                style={{ transform: `rotate(${shipRotation}deg)` }}
              >
                <svg viewBox="0 0 24 26" className="ship-svg" aria-hidden>
                  <path className="ship-fin" d="M4.8 19.4 L10.2 15.6 L10.2 19.4 Z" />
                  <path className="ship-fin" d="M19.2 19.4 L13.8 15.6 L13.8 19.4 Z" />
                  <path className="ship-body" d="M12 1.6 L17.6 18.6 L12 15.4 L6.4 18.6 Z" />
                  <path className="ship-cockpit" d="M12 5.4 L14 11.9 L12 10.4 L10 11.9 Z" />
                  <path className="ship-flame" d="M10.9 19.4 L12 24.6 L13.1 19.4 Z" />
                </svg>
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
