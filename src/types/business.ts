export type Currency = 'UAH' | 'USD' | 'EUR'

/** An integer in the account currency's smallest unit. */
export type MinorUnits = number

export interface Account {
  id: string
  currency: Currency
}

export interface Client {
  id: string
  name: string
}

export interface Project {
  id: string
  title: string
  clientId: string
  startDate: string
  dueDate: string
  progressUpdates: ReadonlyArray<{ date: string; percent: number }>
}

export interface Invoice {
  id: string
  clientId: string
  title: string
  issueDate: string
  dueDate: string
  amount: MinorUnits
}

export type TransactionCategory = 'client' | 'software' | 'services' | 'operations'

export interface Transaction {
  id: string
  date: string
  title: string
  counterparty: string
  category: TransactionCategory
  kind: 'income' | 'expense'
  amount: MinorUnits
  invoiceId?: string
}
