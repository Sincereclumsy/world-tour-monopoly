let audioContext: AudioContext | null = null
let muted = false

export function setSoundMuted(value: boolean) {
  muted = value
}

export function isSoundMuted() {
  return muted
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null

  if (!audioContext) {
    const AudioCtor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return null
    try {
      audioContext = new AudioCtor()
    } catch {
      return null
    }
  }

  try {
    if (audioContext.state === 'suspended') {
      void audioContext.resume()
    }
  } catch {
    return null
  }

  return audioContext
}

interface NoteOptions {
  type?: OscillatorType
  volume?: number
  endFrequency?: number
}

function note(frequency: number, delay: number, duration: number, options: NoteOptions = {}) {
  if (muted) return
  const ctx = getContext()
  if (!ctx) return

  try {
    const start = ctx.currentTime + delay
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()

    oscillator.type = options.type ?? 'sine'
    oscillator.frequency.setValueAtTime(frequency, start)
    if (options.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, start + duration)
    }

    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(options.volume ?? 0.04, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.03)
  } catch {
    // audio is optional; never break the game because of it
  }
}

export function playDice() {
  if (muted) return
  for (let i = 0; i < 7; i += 1) {
    note(140 + Math.random() * 90, i * 0.055, 0.07, {
      type: 'square',
      volume: 0.02,
      endFrequency: 90,
    })
  }
  note(420, 0.45, 0.14, { type: 'triangle', volume: 0.035, endFrequency: 680 })
}

export function playMove() {
  note(160, 0, 0.32, { type: 'sawtooth', volume: 0.022, endFrequency: 520 })
  note(80, 0, 0.28, { type: 'sine', volume: 0.03, endFrequency: 230 })
}

export function playPurchase() {
  note(523, 0, 0.12, { type: 'triangle', volume: 0.045 })
  note(784, 0.09, 0.16, { type: 'triangle', volume: 0.045 })
  note(1046, 0.19, 0.28, { type: 'sine', volume: 0.03 })
}

export function playBuild() {
  note(140, 0, 0.08, { type: 'square', volume: 0.035, endFrequency: 90 })
  note(110, 0.09, 0.1, { type: 'square', volume: 0.03, endFrequency: 80 })
  note(660, 0.2, 0.16, { type: 'triangle', volume: 0.03 })
}

export function playCash() {
  note(900, 0, 0.07, { type: 'sine', volume: 0.03 })
  note(1200, 0.06, 0.12, { type: 'sine', volume: 0.025 })
}

export function playBid() {
  note(520, 0, 0.06, { type: 'square', volume: 0.02 })
  note(780, 0.05, 0.1, { type: 'triangle', volume: 0.025 })
}

/** 拍卖加价时的金币入账声。 */
export function playCoin() {
  note(1180, 0, 0.06, { type: 'triangle', volume: 0.028 })
  note(1760, 0.035, 0.08, { type: 'triangle', volume: 0.022 })
  note(990, 0.1, 0.12, { type: 'sine', volume: 0.02 })
}

/** 拍卖成交的木锤敲定声。 */
export function playGavel() {
  note(190, 0, 0.06, { type: 'square', volume: 0.05, endFrequency: 90 })
  note(84, 0.025, 0.2, { type: 'sine', volume: 0.06, endFrequency: 58 })
  note(380, 0, 0.035, { type: 'triangle', volume: 0.025, endFrequency: 190 })
}

export function playTrade() {
  note(392, 0, 0.12, { type: 'triangle', volume: 0.04 })
  note(523, 0.08, 0.12, { type: 'triangle', volume: 0.04 })
  note(659, 0.16, 0.22, { type: 'sine', volume: 0.03 })
  note(784, 0.26, 0.3, { type: 'sine', volume: 0.02 })
}

export function playTradeProposal() {
  note(440, 0, 0.08, { type: 'triangle', volume: 0.025 })
  note(660, 0.06, 0.12, { type: 'triangle', volume: 0.02 })
}

export function playAcquire() {
  note(90, 0, 0.18, { type: 'sawtooth', volume: 0.04, endFrequency: 55 })
  note(220, 0.08, 0.16, { type: 'square', volume: 0.03, endFrequency: 110 })
  note(880, 0.22, 0.22, { type: 'triangle', volume: 0.03, endFrequency: 1760 })
}

export function playMaintenance() {
  note(180, 0, 0.08, { type: 'square', volume: 0.02, endFrequency: 120 })
  note(120, 0.08, 0.12, { type: 'square', volume: 0.018, endFrequency: 80 })
}

export function playAuctionPass() {
  note(280, 0, 0.12, { type: 'triangle', volume: 0.025, endFrequency: 180 })
}

export function playHologram() {
  note(440, 0, 0.25, { type: 'sine', volume: 0.018, endFrequency: 880 })
  note(660, 0.06, 0.3, { type: 'sine', volume: 0.015, endFrequency: 1320 })
  note(990, 0.12, 0.35, { type: 'triangle', volume: 0.012, endFrequency: 1980 })
}

export function playCardDraw() {
  note(660, 0, 0.16, { type: 'sine', volume: 0.03, endFrequency: 940 })
  note(990, 0.08, 0.2, { type: 'sine', volume: 0.025, endFrequency: 1320 })
  note(1320, 0.18, 0.3, { type: 'triangle', volume: 0.02 })
}

export function playCardConfirm() {
  note(392, 0, 0.18, { type: 'triangle', volume: 0.04 })
  note(523, 0.08, 0.2, { type: 'triangle', volume: 0.04 })
  note(784, 0.17, 0.32, { type: 'sine', volume: 0.035 })
}

export function playCoalition() {
  note(330, 0, 0.22, { type: 'triangle', volume: 0.04 })
  note(494, 0.1, 0.26, { type: 'triangle', volume: 0.038 })
  note(659, 0.2, 0.34, { type: 'sine', volume: 0.034 })
  note(988, 0.32, 0.42, { type: 'sine', volume: 0.022, endFrequency: 1319 })
}

export function playCoalitionEnd() {
  note(494, 0, 0.18, { type: 'square', volume: 0.026, endFrequency: 392 })
  note(330, 0.1, 0.22, { type: 'triangle', volume: 0.03, endFrequency: 247 })
  note(196, 0.24, 0.36, { type: 'sine', volume: 0.03, endFrequency: 147 })
}

export function playGameOver() {
  const notes = [523, 440, 349, 262]
  notes.forEach((frequency, index) => {
    note(frequency, index * 0.16, 0.32, { type: 'triangle', volume: 0.04 })
  })
  note(1046, 0.55, 0.5, { type: 'sine', volume: 0.025, endFrequency: 523 })
}
