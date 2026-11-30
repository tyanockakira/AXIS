import type { BusinessData } from '../../types/business.ts'
import { seedBusiness } from '../demo/records.ts'
import { validData } from './validation.ts'

export const storageKey = 'axis-business'
const version = 1

export function decodeBusiness(raw: string | null, date: string): { data: BusinessData; recovered: boolean } {
  if (raw !== null) {
    try {
      const stored = JSON.parse(raw)
      if (stored?.version === version && validData(stored.data)) return { data: stored.data, recovered: false }
    } catch {
      // An invalid snapshot can be replaced on the next successful save.
    }
  }
  return { data: seedBusiness(date), recovered: raw !== null }
}

export function encodeBusiness(data: BusinessData) {
  return JSON.stringify({ version, data })
}
