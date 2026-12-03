import { useEffect, useMemo, useState } from 'react'
import { getCountdownTarget, getTimeRemaining, isCelebrationPreview, type TimeRemaining } from '../utils/countdown'

/**
 * Live countdown that re-renders once per second, aligned to the wall-clock
 * second boundary so the display never drifts. Uses the visitor's local time.
 */
export function useChristmasCountdown(target: Date = getCountdownTarget()): TimeRemaining {
  const targetMs = target.getTime()
  const forceComplete = useMemo(() => isCelebrationPreview(), [])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (forceComplete) return
    let timer: number | undefined

    const tick = () => {
      const current = Date.now()
      setNow(current)
      if (current >= targetMs) return // finished — stop ticking
      // Schedule for just after the next whole second.
      timer = window.setTimeout(tick, 1000 - (current % 1000) + 5)
    }

    tick()

    // Browsers throttle timers in background tabs: resync on return.
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timer)
        tick()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [targetMs, forceComplete])

  return useMemo(
    () => (forceComplete ? getTimeRemaining(new Date(0), new Date(1)) : getTimeRemaining(new Date(targetMs), new Date(now))),
    [forceComplete, targetMs, now],
  )
}

/** Max delay setTimeout supports (~24.8 days); longer waits are chained. */
const MAX_TIMEOUT = 2 ** 31 - 1

/**
 * `true` once the target is reached. Unlike useChristmasCountdown it does not
 * tick every second, so top-level components don't re-render needlessly.
 */
export function useIsCountdownComplete(target: Date = getCountdownTarget()): boolean {
  const targetMs = target.getTime()
  const forceComplete = useMemo(() => isCelebrationPreview(), [])
  const [complete, setComplete] = useState(() => forceComplete || Date.now() >= targetMs)

  useEffect(() => {
    if (complete) return
    let timer: number | undefined
    const check = () => {
      const remaining = targetMs - Date.now()
      if (remaining <= 0) setComplete(true)
      else timer = window.setTimeout(check, Math.min(remaining + 20, MAX_TIMEOUT))
    }
    check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timer)
        check()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [complete, targetMs])

  return complete
}
