import type { BusinessData } from '../../types/business.ts'
import { dateAfter, isDate } from '../business/dates.ts'

export const presets = ['month', 'lastMonth', 'quarter', 'half', 'year', 'all', 'custom'] as const
export type Preset = (typeof presets)[number]
export type DateRange = { start: string; end: string }

function monthBoundary(date: string, offset = 0, day = 1) {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7)) - 1
  return new Date(Date.UTC(year, month + offset, day)).toISOString().slice(0, 10)
}

export function daysInRange({ start, end }: DateRange) {
  return (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1
}

export function inRange(date: string, range: DateRange) {
  return date >= range.start && date <= range.end
}

export function validRange(start: string, end: string, today: string) {
  return isDate(start) && isDate(end) && start <= end && end <= today
}

export function resolvePeriod(data: BusinessData, preset: Preset, today: string, custom: DateRange) {
  if (preset === 'all') {
    let start = today
    for (const { date } of data.transactions) if (date < start) start = date
    for (const { sentOn } of data.invoices) if (sentOn && sentOn < start) start = sentOn
    for (const { startDate } of data.projects) if (startDate < start) start = startDate
    return { current: { start, end: today }, previous: null }
  }

  if (preset === 'custom') {
    const length = daysInRange(custom)
    const start = dateAfter(custom.start, -length)
    const previous = isDate(start) ? { start, end: dateAfter(custom.start, -1) } : null
    return { current: custom, previous }
  }

  if (preset === 'lastMonth') {
    return {
      current: { start: monthBoundary(today, -1), end: monthBoundary(today, 0, 0) },
      previous: { start: monthBoundary(today, -2), end: monthBoundary(today, -1, 0) },
    }
  }

  const months = { month: 1, quarter: 3, half: 6, year: 12 }[preset]
  const offset = (Number(today.slice(5, 7)) - 1) % months
  const current = { start: monthBoundary(today, -offset), end: today }
  const priorStart = monthBoundary(today, -offset - months)
  const priorLimit = dateAfter(current.start, -1)
  const priorElapsed = dateAfter(priorStart, daysInRange(current) - 1)
  const previous = { start: priorStart, end: priorElapsed < priorLimit ? priorElapsed : priorLimit }
  return { current, previous }
}

export function periodBuckets(range: DateRange) {
  const days = daysInRange(range)
  const firstYear = Number(range.start.slice(0, 4))
  const years = Number(range.end.slice(0, 4)) - firstYear + 1
  const yearStep = Math.ceil(years / 24)
  const buckets: DateRange[] = []
  for (let start = range.start; start <= range.end;) {
    const next = days <= 42 ? dateAfter(start, 1)
      : days <= 105 ? dateAfter(start, 7)
      : days <= 730 ? monthBoundary(start, 1)
      : `${Number(start.slice(0, 4)) + yearStep}-01-01`
    const end = next > range.end ? range.end : dateAfter(next, -1)
    buckets.push({ start, end })
    if (end === range.end) break
    start = next
  }
  return buckets
}
