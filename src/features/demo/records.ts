import type { Account, BusinessData, Client, Invoice, Project, Transaction } from '../../types/business.ts'
import { todayDate } from '../business/dates.ts'

export const demoAccount = { id: 'axis-studio', currency: 'UAH' } as const satisfies Account
const demoAsOf = '2026-12-31'

const clients = {
  forma: { id: 'forma', name: 'demo.clients.forma' },
  kolo: { id: 'kolo', name: 'demo.clients.kolo' },
  obrii: { id: 'obrii', name: 'demo.clients.obrii' },
} satisfies Record<string, Pick<Client, 'id' | 'name'>>

type DemoClient = keyof typeof clients
type DemoInvoice = Pick<Invoice, 'id' | 'issueDate' | 'dueDate'> & { clientId: DemoClient; title: string; amount: number }
type DemoProject = Pick<Project, 'id' | 'startDate' | 'dueDate'> & {
  clientId: DemoClient
  title: string
  progressUpdates: { date: string; percent: number }[]
}

const projects: DemoProject[] = [
  {
    id: 'catalog', clientId: 'forma', title: 'demo.projects.catalog',
    startDate: '2025-11-03', dueDate: '2026-09-18',
    progressUpdates: [
      { date: '2025-12-16', percent: 22 }, { date: '2026-06-18', percent: 80 },
      { date: '2026-09-15', percent: 100 },
    ],
  },
  {
    id: 'identity', clientId: 'obrii', title: 'demo.projects.identity',
    startDate: '2025-05-05', dueDate: '2026-03-20',
    progressUpdates: [{ date: '2025-12-15', percent: 72 }, { date: '2026-03-19', percent: 100 }],
  },
  {
    id: 'edition', clientId: 'kolo', title: 'demo.projects.edition',
    startDate: '2025-09-02', dueDate: '2026-04-24',
    progressUpdates: [{ date: '2025-12-18', percent: 48 }, { date: '2026-04-22', percent: 100 }],
  },
  {
    id: 'website', clientId: 'kolo', title: 'demo.projects.website',
    startDate: '2026-05-11', dueDate: '2027-02-12',
    progressUpdates: [{ date: '2026-06-24', percent: 18 }, { date: '2026-12-21', percent: 68 }],
  },
  {
    id: 'signage', clientId: 'obrii', title: 'demo.projects.signage',
    startDate: '2026-02-02', dueDate: '2026-10-09',
    progressUpdates: [{ date: '2026-06-23', percent: 38 }, { date: '2026-10-09', percent: 100 }],
  },
  {
    id: 'collection', clientId: 'obrii', title: 'demo.projects.collection',
    startDate: '2026-08-17', dueDate: '2027-01-22',
    progressUpdates: [{ date: '2026-12-22', percent: 82 }],
  },
  {
    id: 'store', clientId: 'forma', title: 'demo.projects.store',
    startDate: '2026-10-05', dueDate: '2027-03-19',
    progressUpdates: [{ date: '2026-12-18', percent: 39 }],
  },
]

// Each row holds one month's invoiced design milestone and its production cost, in kopiykas.
const monthlyWork = [
  [2_400_000, 640_000], [3_100_000, 780_000], [2_900_000, 730_000],
  [4_500_000, 960_000], [3_850_000, 860_000], [5_000_000, 1_150_000],
  [3_320_000, 840_000], [4_280_000, 1_180_000], [5_340_000, 1_460_000],
  [4_130_000, 1_180_000], [5_720_000, 1_520_000], [6_450_000, 1_720_000],
  [3_200_000, 1_140_000], [4_320_000, 1_480_000], [5_720_000, 1_780_000],
  [5_150_000, 1_390_000], [6_250_000, 1_820_000], [7_380_000, 2_080_000],
  [3_080_000, 1_470_000], [4_960_000, 1_690_000], [7_240_000, 2_190_000],
  [5_920_000, 1_810_000], [8_380_000, 2_350_000], [9_100_000, 2_670_000],
] as const

const invoices: DemoInvoice[] = []
const transactions: Transaction[] = []

function recordInvoice(invoice: Omit<DemoInvoice, 'id'>, paymentDate: string) {
  const year = invoice.issueDate.slice(0, 4)
  const id = 'INV-' + year + '-' + String(invoices.length + 1).padStart(4, '0')
  invoices.push({ ...invoice, id })
  if (paymentDate <= demoAsOf) {
    transactions.push({
      id: 'payment-' + id, date: paymentDate, amount: invoice.amount,
      kind: 'income', category: 'client', title: invoice.title,
      counterparty: clients[invoice.clientId].name, invoiceId: id,
    })
  }
}

monthlyWork.forEach(([designFee, productionCost], index) => {
  const date = (day: number, offset = 0) =>
    new Date(Date.UTC(2025, index + offset, day)).toISOString().slice(0, 10)
  const designClients = ['forma', 'kolo', 'obrii'] as const

  recordInvoice({
    clientId: designClients[index % designClients.length], title: 'demo.entries.delivery',
    issueDate: date(14), dueDate: date(28), amount: designFee,
  }, date(27))
  recordInvoice({
    clientId: 'forma', title: 'demo.entries.support',
    issueDate: date(24), dueDate: date(5, 1), amount: 1_260_000,
  }, date(4, 1))

  if ((index + 1) % 6 === 0) {
    recordInvoice({
      clientId: 'obrii', title: 'demo.entries.handover',
      issueDate: date(10), dueDate: date(20), amount: 2_140_000 + index * 48_000,
    }, date(16, 1))
    recordInvoice({
      clientId: 'kolo', title: 'demo.entries.usage',
      issueDate: date(22), dueDate: date(10, 1), amount: 1_640_000 + index * 23_000,
    }, date(8, 1))
  }

  const expenses = [
    { day: 12, category: 'operations', title: 'demo.entries.workplace', counterparty: 'demo.vendors.office', amount: 360_000 },
    { day: 22, category: 'software', title: 'demo.entries.licensing', counterparty: 'demo.vendors.software', amount: 148_000 },
    { day: 25, category: 'services', title: 'demo.entries.production', counterparty: 'demo.vendors.designer', amount: productionCost },
  ] as const
  for (const { day, ...expense } of expenses) {
    transactions.push({ ...expense, id: expense.category + '-' + index, kind: 'expense', date: date(day) })
  }
})

export function seedBusiness(asOf = todayDate()): BusinessData {
  const demoText = (key: string) => ({ key })
  const budgets: Record<string, number> = {
    catalog: 29_000_000, identity: 18_000_000, edition: 23_500_000, website: 32_000_000,
    signage: 28_000_000, collection: 20_500_000, store: 34_000_000,
  }
  const clientRecords: Client[] = Object.values(clients).map((client) => ({
    ...client, name: demoText(client.name), contact: '', email: '', phone: '', notes: '', status: 'active',
  }))
  const projectRecords: Project[] = projects.map(({ progressUpdates, title, ...project }) => ({
    ...project, title: demoText(title), description: '', budget: budgets[project.id],
    history: [
      { date: project.startDate, percent: 0, status: 'inProgress' },
      ...progressUpdates.filter((update) => update.date <= asOf).map((update) => ({
        ...update, status: update.percent === 100 ? 'completed' as const : 'inProgress' as const,
      })),
    ],
  }))
  const invoiceRecords: Invoice[] = invoices.map(({ title, amount, ...invoice }) => {
    const activeAtIssue = projects.filter((project) =>
      project.clientId === invoice.clientId && project.startDate <= invoice.issueDate &&
      invoice.issueDate <= project.dueDate)
    return {
      ...invoice, sentOn: invoice.issueDate <= asOf ? invoice.issueDate : undefined,
      projectId: title === 'demo.entries.delivery' && activeAtIssue.length === 1 ? activeAtIssue[0].id : undefined,
      items: [{ title: demoText(title), quantity: 1, unitPrice: amount }],
    }
  })
  const invoiceIndex = new Map(invoiceRecords.map((invoice) => [invoice.id, invoice]))
  const transactionRecords = transactions.filter((entry) => entry.date <= asOf).map((entry) => {
    const invoice = entry.invoiceId ? invoiceIndex.get(entry.invoiceId) : undefined
    return {
      ...entry,
      title: typeof entry.title === 'string' ? demoText(entry.title) : entry.title,
      counterparty: !invoice && typeof entry.counterparty === 'string' ? demoText(entry.counterparty) : undefined,
      clientId: invoice?.clientId, projectId: invoice?.projectId,
    }
  })
  const invoiceSequences: BusinessData['invoiceSequences'] = {}
  for (const invoice of invoiceRecords) {
    const year = invoice.id.slice(4, 8)
    invoiceSequences[year] = Math.max(invoiceSequences[year] ?? 0, Number(invoice.id.slice(-4)))
  }
  return { clients: clientRecords, projects: projectRecords, invoices: invoiceRecords, transactions: transactionRecords, invoiceSequences }
}
