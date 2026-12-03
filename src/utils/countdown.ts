import { COUNTDOWN_TARGET } from '../config/site'

export interface TimeRemaining {
  days: number
  hours: number
  minutes: number
  seconds: number
  totalMs: number
  isComplete: boolean
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The configured target as a Date in the visitor's local time zone. */
export function getCountdownTarget(): Date {
  const { year, monthIndex, day, hour, minute, second } = COUNTDOWN_TARGET
  return new Date(year, monthIndex, day, hour, minute, second, 0)
}

/**
 * Remaining time between `now` and `target`, never negative.
 * Values are floored so the display ticks to 00:00:00:00 exactly at the target.
 */
export function getTimeRemaining(target: Date, now: Date = new Date()): TimeRemaining {
  const totalMs = Math.max(0, target.getTime() - now.getTime())
  return {
    days: Math.floor(totalMs / DAY),
    hours: Math.floor((totalMs % DAY) / HOUR),
    minutes: Math.floor((totalMs % HOUR) / MINUTE),
    seconds: Math.floor((totalMs % MINUTE) / SECOND),
    totalMs,
    isComplete: totalMs === 0,
  }
}

export function padUnit(value: number, minLength = 2): string {
  return String(Math.max(0, value)).padStart(minLength, '0')
}

/** Short human summary, e.g. "22 days, 4 hours". Used by the intro & screen readers. */
export function describeRemaining(t: TimeRemaining): string {
  if (t.isComplete) return 'It is Christmas!'
  const parts: string[] = []
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
  if (t.days > 0) parts.push(plural(t.days, 'day'))
  if (t.hours > 0 || t.days > 0) parts.push(plural(t.hours, 'hour'))
  if (t.days === 0) parts.push(plural(t.minutes, 'minute'))
  return parts.join(', ')
}

/**
 * Dev / preview helper: `?preview=christmas` forces the completed state so the
 * celebration can be checked before the big day.
 */
export function isCelebrationPreview(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('preview') === 'christmas'
}
