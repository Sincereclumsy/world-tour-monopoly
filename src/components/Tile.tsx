import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react'
import { GO_SALARY, GROUP_INFO, HOTEL_LEVEL, baseRent } from '../game/board'
import type { Player, TileDef } from '../game/types'
import { Landmark } from './Landmark'
import { VillaIcon } from './VillaIcon'

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner'

interface Props {
  tile: TileDef
  side: TileSide
  style: CSSProperties
  owner: Player | null
  bankOwned?: boolean
  bankColor?: string
  bankToll?: number
  houses: number
  mortgaged: boolean
  blocked?: boolean
  chips: Player[]
  currentId: number
  travelSelecting?: boolean
  travelTarget?: boolean
  onTravelSelect?: (tileId: number) => void
  onInspect?: (tileId: number, rect: DOMRect) => void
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
  bankOwned = false,
  bankColor = '#B58A3C',
  bankToll = 0,
  houses,
  mortgaged,
  blocked = false,
  chips,
  currentId,
  travelSelecting = false,
  travelTarget = false,
  onTravelSelect,
  onInspect,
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

  const canPickTravel = Boolean(
    travelSelecting && tile.type !== 'jail' && onTravelSelect,
  )
  const ownerWash = owner
    ? `linear-gradient(180deg, ${owner.color}14, transparent 62%), `
    : bankOwned
      ? `linear-gradient(180deg, ${bankColor}18, transparent 62%), `
      : ''

  const tileStyle: CSSProperties = {
    ...style,
    ...(group
      ? {
          background: `${ownerWash}radial-gradient(125% 105% at ${tintOrigin}, ${group.color}20, transparent 70%), #fbf5e7`,
        }
      : owner
        ? { background: `${ownerWash}#fbf5e7` }
        : {}),
    ...(owner
      ? {
          boxShadow: `inset 0 0 0 2px ${owner.color}, inset 0 0 0 3px rgba(255, 250, 239, .72)`,
        }
      : {}),
  }

  const inspectable = Boolean(onInspect)

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (canPickTravel) {
      onTravelSelect?.(tile.id)
      return
    }
    onInspect?.(tile.id, event.currentTarget.getBoundingClientRect())
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (canPickTravel) {
      onTravelSelect?.(tile.id)
    } else {
      onInspect?.(tile.id, event.currentTarget.getBoundingClientRect())
    }
  }

  return (
    <div
      className={`tile side-${side} tile-${tile.type} ${owner ? 'is-owned' : ''} ${
        bankOwned ? 'is-bank-owned' : ''
      } ${mortgaged ? 'is-mortgaged' : ''
      } ${blocked ? 'is-blocked' : ''} ${canPickTravel ? 'is-travel-target' : ''} ${
        canPickTravel && travelTarget ? 'is-travel-picked' : ''
      } ${inspectable ? 'is-inspectable' : ''}`}
      style={tileStyle}
      data-tile-id={tile.id}
      title={
        tile.type === 'property' && group
          ? bankOwned
            ? `${group.name} · ${tile.name} · 银行地产 · 过路费 $${bankToll}`
            : `${group.name} · ${tile.name} $${tile.price} · 租金 $${baseRent(tile)}`
          : undefined
      }
      onClick={canPickTravel || inspectable ? handleClick : undefined}
      onKeyDown={canPickTravel || inspectable ? handleKeyDown : undefined}
      role={canPickTravel || inspectable ? 'button' : undefined}
      tabIndex={canPickTravel || inspectable ? 0 : undefined}
    >
      {group && (
        <span className="color-band" style={{ background: group.color }}>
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

        {tile.type === 'bonus' && (
          <>
            <span className={`tile-name ${tile.name.length >= 4 ? 'is-long' : ''}`}>
              {tile.name}
            </span>
            <span className="tile-price is-bonus">+${tile.amount ?? 0}</span>
          </>
        )}

        {tile.type === 'tax' && (
          <>
            <span className="tile-name">{tile.name}</span>
            <span className="tile-price">
              {tile.taxMode === 'percent' ? `${tile.taxPercent ?? 5}%` : `$${tile.amount ?? 0}`}
            </span>
          </>
        )}

        {tile.type === 'go' && (
          <div className="corner-face">
            <span className="corner-en">GO</span>
            <span className="corner-name">起点</span>
            <span className="corner-sub">领取 ${GO_SALARY}</span>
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

        {tile.type === 'travel' && (
          <div className="corner-face">
            <span className="corner-en">TRAVEL</span>
            <span className="corner-name">旅游</span>
            <span className="corner-sub">$70 任选目的地</span>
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
          className={`houses ${houses === HOTEL_LEVEL ? 'is-hotel' : houses === 4 ? 'is-villa' : ''}`}
          title={
            houses === HOTEL_LEVEL
              ? '旅馆'
              : houses === 4
                ? '4 栋房屋 · 别墅'
                : `${houses} 栋房屋`
          }
        >
          {houses === HOTEL_LEVEL ? (
            <i className="hotel" />
          ) : houses === 4 ? (
            <VillaIcon />
          ) : (
            Array.from({ length: houses }, (_, index) => <i className="house" key={index} />)
          )}
        </span>
      )}

      {mortgaged && <span className="mortgage-tag">抵押</span>}
      {blocked && <span className="blocked-tag">封锁</span>}

      {owner && (
        <span
          className="owner-badge"
          style={{ background: owner.color }}
          title={`属于 ${owner.name}`}
        >
          P{owner.id + 1}
        </span>
      )}
      {bankOwned && (
        <span
          className="owner-badge bank-badge"
          style={{ background: bankColor }}
          title={`银行地产 · 过路费 $${bankToll}`}
        >
          银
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
                <svg viewBox="0 0 24 24" className="ship-svg" aria-hidden>
                  <circle className="ship-token-base" cx="12" cy="12" r="9.2" />
                  <path className="ship-body" d="M12 3.2 19 20.2 12 16.2 5 20.2Z" />
                  <path className="ship-cockpit" d="M12 6.3 14.7 15.1 12 13.6 9.3 15.1Z" />
                </svg>
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
