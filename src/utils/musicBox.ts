/**
 * A tiny Web Audio music box that plays "Jingle Bells" (James Lord Pierpont,
 * 1857 — public domain). Everything is synthesised, so there is no audio file
 * to license or download. Only ever started from a user click.
 */

// [MIDI note, beats]. Chorus of Jingle Bells in C major.
const MELODY: [number, number][] = [
  [76, 1], [76, 1], [76, 2],
  [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5],
  [76, 4],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5],
  [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [76, 1], [74, 1], [74, 1], [76, 1],
  [74, 2], [79, 2],
  [76, 1], [76, 1], [76, 2],
  [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5],
  [76, 4],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5],
  [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [79, 1], [79, 1], [77, 1], [74, 1],
  [72, 4],
]

// One soft bass note per bar (4 beats), following the harmony.
const BASS = [48, 48, 48, 48, 53, 48, 50, 55, 48, 48, 48, 48, 53, 48, 55, 48]

const BPM = 104
const LOOKAHEAD = 0.25 // seconds scheduled ahead

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export class MusicBox {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  /** Persistent output stage, used for mute/unmute without stopping the tune. */
  private out: GainNode | null = null
  private muted = false
  private timer: number | undefined
  private nextTime = 0
  private index = 0
  private beat = 0

  get playing() {
    return this.timer !== undefined
  }

  async start() {
    if (this.playing) return
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx ??= new Ctor()
    await this.ctx.resume()
    const ctx = this.ctx
    if (!this.out) {
      this.out = ctx.createGain()
      this.out.gain.value = this.muted ? 0 : 1
      this.out.connect(ctx.destination)
    }

    this.master = ctx.createGain()
    this.master.gain.setValueAtTime(0, ctx.currentTime)
    this.master.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 1.2)

    // A short synthetic reverb tail gives the "room" of a real music box.
    const reverb = ctx.createConvolver()
    reverb.buffer = this.makeImpulse(ctx, 2.2)
    const wet = ctx.createGain()
    wet.gain.value = 0.35
    this.master.connect(this.out)
    this.master.connect(reverb).connect(wet).connect(this.out)

    // Resumes from the bar where it was paused.
    this.nextTime = ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this.schedule(), 80)
  }

  stop() {
    window.clearInterval(this.timer)
    this.timer = undefined
    if (this.ctx && this.master) {
      const m = this.master
      m.gain.cancelScheduledValues(this.ctx.currentTime)
      m.gain.setValueAtTime(m.gain.value, this.ctx.currentTime)
      m.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6)
      window.setTimeout(() => m.disconnect(), 800)
    }
    this.master = null
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.06)
  }

  dispose() {
    this.stop()
    window.setTimeout(() => void this.ctx?.close(), 900)
  }

  private schedule() {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const beatLen = 60 / BPM
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const [note, beats] = MELODY[this.index]
      this.pluck(midiToHz(note), this.nextTime, 0.5)
      // Bass on every bar line.
      if (Math.abs(this.beat % 4) < 0.001) {
        this.pluck(midiToHz(BASS[Math.floor(this.beat / 4) % BASS.length]), this.nextTime, 0.28)
      }
      this.nextTime += beats * beatLen
      this.beat += beats
      this.index = (this.index + 1) % MELODY.length
      if (this.index === 0) {
        this.beat = 0
        this.nextTime += beatLen * 2 // a breath before the loop repeats
      }
    }
  }

  /** Bell-like tone: fundamental + inharmonic partial, fast attack, long decay. */
  private pluck(freq: number, when: number, level: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, when)
    out.gain.linearRampToValueAtTime(level, when + 0.005)
    out.gain.exponentialRampToValueAtTime(0.0008, when + 1.8)
    out.connect(this.master!)

    const partials: [number, number][] = [
      [1, 1],
      [2.0, 0.35],
      [3.01, 0.12],
      [4.2, 0.05],
    ]
    for (const [ratio, gain] of partials) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq * ratio
      g.gain.value = gain
      osc.connect(g).connect(out)
      osc.start(when)
      osc.stop(when + 1.9)
    }
  }

  private makeImpulse(ctx: AudioContext, seconds: number) {
    const length = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
    }
    return buffer
  }
}
