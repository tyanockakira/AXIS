import { formatDate, formatNumber } from '@/lib/format'
import type { DateRange } from './period'

export function dateRange(range: DateRange, language: string, compact = false) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: compact ? 'medium' : 'long', timeZone: 'UTC',
  }).formatRange(new Date(range.start), new Date(range.end))
}

export function bucketLabel(range: DateRange, language: string) {
  if (range.start.slice(0, 4) !== range.end.slice(0, 4)) return range.start.slice(0, 4) + '–' + range.end.slice(0, 4)
  const fullYear = range.start.slice(5) === '01-01' && range.end.slice(5) === '12-31'
  if (fullYear) return formatDate(range.start, language, { year: 'numeric' })
  const month = range.start.slice(0, 7) === range.end.slice(0, 7) &&
    range.start.endsWith('-01') && Number(range.end.slice(-2)) >= 28
  return formatDate(range.start, language, month ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })
}

export function percent(value: number, language: string) {
  return formatNumber(value, language, { style: 'percent', maximumFractionDigits: 1 })
}
