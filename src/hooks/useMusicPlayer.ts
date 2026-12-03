import { createContext, useContext } from 'react'

/** Shared background-music state; provided by <MusicProvider> in components/MusicPlayer.tsx. */
export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export interface MusicApi {
  status: MusicStatus
  muted: boolean
  /** Start (or resume) the music. Call only from a click: browsers block audio before one. */
  play: () => Promise<void>
  pause: () => void
  toggle: () => void
  toggleMute: () => void
}

export const MusicContext = createContext<MusicApi | null>(null)

export function useMusicPlayer(): MusicApi {
  const ctx = useContext(MusicContext)
  if (!ctx) throw new Error('useMusicPlayer must be used inside <MusicProvider>')
  return ctx
}

