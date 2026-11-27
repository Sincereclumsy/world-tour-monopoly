import { useEffect, useState } from 'react'

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

interface Props {
  dice: [number, number] | null
  seq: number
}

export function Dice({ dice, seq }: Props) {
  const [faces, setFaces] = useState<[number, number]>(dice ?? [1, 1])
  const [rolling, setRolling] = useState(false)

  useEffect(() => {
    if (!dice || seq === 0) return

    setRolling(true)
    const spin = window.setInterval(() => {
      setFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)])
    }, 70)

    const settle = window.setTimeout(() => {
      window.clearInterval(spin)
      setFaces(dice)
      setRolling(false)
    }, 620)

    return () => {
      window.clearInterval(spin)
      window.clearTimeout(settle)
    }
    // 只在真正掷骰时触发动画
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq])

  return (
    <div
      className={`dice-row ${rolling ? 'is-rolling' : ''} ${dice ? '' : 'is-idle'}`}
      aria-label={dice ? `骰子点数 ${dice[0]} 和 ${dice[1]}` : '尚未掷骰'}
    >
      {faces.map((face, index) => (
        <div className="die" key={index}>
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={PIPS[face].includes(i) ? 'pip is-on' : 'pip'} />
          ))}
        </div>
      ))}
    </div>
  )
}
