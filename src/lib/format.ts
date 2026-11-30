import type { Currency, MinorUnits } from '../types/business'

export function formatMoney(amount: MinorUnits, currency: Currency, language: string) {
  return new Intl.NumberFormat(language, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100)
}

export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(language, options).format(value)
}

export function formatDate(date: string, language: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'))
}
