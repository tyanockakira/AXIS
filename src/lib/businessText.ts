import type { TFunction } from 'i18next'
import type { LocalizedText } from '../types/business'

export function displayText(value: LocalizedText | undefined, t: TFunction) {
  return typeof value === 'string' ? value : value ? t(value.key) : ''
}

export function editedText(input: string, previous: LocalizedText | undefined, t: TFunction) {
  const value = input.trim()
  return previous && displayText(previous, t) === value ? previous : value
}
