import { AnimatePresence, motion } from 'framer-motion'
import { Music, Pause, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { MUSIC_SRC, MUSIC_VOLUME } from '../config/site'
import { MusicContext, useMusicPlayer, type MusicStatus as Status } from '../hooks/useMusicPlayer'
import { MusicBox } from '../utils/musicBox'

/**
 * Background music shared by the whole page. Plays the licensed file from
 * `public/audio/` when one is configured; if there is none, or it can't be
 * played, a synthesised public-domain music box takes over. Nothing is ever
 * started without a click, and replaying the animation never restarts it.
 */
export function MusicProvider({ children }: { children: ReactNode }) {
  const [status, setStatusState] = useState<Status>('idle')
  const [muted, setMuted] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  const box = useRef<MusicBox | null>(null)
  const useFile = useRef(MUSIC_SRC !== null)
  const statusRef = useRef<Status>('idle')
  const setStatus = useCallback((next: Status) => {
    statusRef.current = next
    setStatusState(next)
  }, [])

  useEffect(
    () => () => {
      box.current?.dispose()
      if (audio.current) {
        audio.current.pause()
        audio.current.removeAttribute('src')
        audio.current.load()
      }
    },
    [],
  )

  const playMusicBox = useCallback(async () => {
    box.current ??= new MusicBox()
    box.current.setMuted(muted)
    await box.current.start()
  }, [muted])

  const play = useCallback(async () => {
    if (statusRef.current === 'playing' || statusRef.current === 'loading') return
    setStatus('loading')
    try {
      if (useFile.current && MUSIC_SRC) {
        if (!audio.current) {
          const el = new Audio()
          el.src = MUSIC_SRC
          el.loop = true
          el.preload = 'auto'
          el.volume = MUSIC_VOLUME
          el.muted = muted
          audio.current = el
        }
        try {
          await audio.current.play()
          setStatus('playing')
          return
        } catch (err) {
          if ((err as DOMException)?.name === 'NotAllowedError') throw err
          // The file is missing or can't be decoded: use the music box from now on.
          console.info('Music file unavailable; playing the built-in music box instead.')
          useFile.current = false
        }
      }
      await playMusicBox()
      setStatus('playing')
    } catch (err) {
      console.info('Music could not start.', err)
      setStatus('error')
    }
  }, [muted, playMusicBox, setStatus])

  const pause = useCallback(() => {
    audio.current?.pause()
    box.current?.stop()
    if (statusRef.current === 'playing' || statusRef.current === 'loading') setStatus('paused')
  }, [setStatus])

  const toggle = useCallback(() => {
    if (statusRef.current === 'playing') pause()
    else void play()
  }, [pause, play])

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m
      if (audio.current) audio.current.muted = next
      box.current?.setMuted(next)
      return next
    })
  }, [])

  const api = useMemo(() => ({ status, muted, play, pause, toggle, toggleMute }), [status, muted, play, pause, toggle, toggleMute])
  return <MusicContext.Provider value={api}>{children}</MusicContext.Provider>
}

/** Three small bars that bounce while music is playing (still when muted or with reduced motion). */
function Equalizer({ active }: { active: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-3.5 items-end gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`eq-bar w-[3px] rounded-full bg-gold-bright ${active ? 'eq-bar-active' : ''}`}
          style={{ animationDelay: `${i * -0.35}s`, height: active ? undefined : `${[40, 70, 50][i]}%` }}
        />
      ))}
    </span>
  )
}

const iconButton =
  'btn-ghost inline-flex size-11 items-center justify-center rounded-full text-snow transition hover:border-gold/70 hover:text-gold-bright active:scale-95'

/** The music control: play/pause with an animated indicator, plus mute/unmute once started. */
export function MusicPlayer() {
  const { status, muted, toggle, toggleMute } = useMusicPlayer()
  const playing = status === 'playing'
  const started = status === 'playing' || status === 'paused'
  const label =
    status === 'error' ? 'Music unavailable. Try again' : playing ? 'Pause music' : status === 'loading' ? 'Loading music' : 'Play music'

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={playing}
        aria-label={label}
        title={label}
        className={`${iconButton} ${playing ? 'w-auto gap-2 px-3.5' : ''}`}
      >
        {playing ? (
          <>
            <Equalizer active={!muted} />
            <Pause className="size-4" aria-hidden="true" />
          </>
        ) : (
          <Music className={`size-[18px] ${status === 'error' ? 'opacity-50' : ''}`} aria-hidden="true" />
        )}
      </button>
      <AnimatePresence initial={false}>
        {started && (
          <motion.button
            key="mute"
            type="button"
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute music' : 'Mute music'}
            title={muted ? 'Unmute music' : 'Mute music'}
            className={iconButton}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.25 }}
          >
            {muted ? <VolumeX className="size-[18px]" aria-hidden="true" /> : <Volume2 className="size-[18px]" aria-hidden="true" />}
          </motion.button>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">
        {status === 'error' ? 'Music could not be played.' : playing ? (muted ? 'Music playing, muted.' : 'Music playing.') : ''}
      </span>
    </div>
  )
}
