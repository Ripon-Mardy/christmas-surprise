import { Pause, Play } from 'lucide-react'
import { MusicPlayer } from './MusicPlayer'

interface Props {
  paused: boolean
  onTogglePause: () => void
}

const iconButton =
  'btn-ghost inline-flex size-11 items-center justify-center rounded-full text-snow transition hover:border-gold/70 hover:text-gold-bright active:scale-95'

/** Small floating controls: music (play/pause, mute) and pause/resume for all motion. */
export function AnimationControls({ paused, onTogglePause }: Props) {
  return (
    <nav aria-label="Experience controls" className="fixed right-3 top-3 z-40 flex gap-2 sm:right-5 sm:top-5">
      <MusicPlayer />
      <button
        type="button"
        onClick={onTogglePause}
        aria-pressed={paused}
        aria-label={paused ? 'Resume animations' : 'Pause animations'}
        title={paused ? 'Resume animations' : 'Pause animations'}
        className={iconButton}
      >
        {paused ? <Play className="size-[18px]" aria-hidden="true" /> : <Pause className="size-[18px]" aria-hidden="true" />}
      </button>
    </nav>
  )
}
