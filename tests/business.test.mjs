import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand } from '../src/features/business/commands.ts'
import { cashTotals, invoiceTotal, parseMoney } from '../src/features/business/money.ts'
import { accountActivity, invoiceStatus } from '../src/features/business/queries.ts'
import { decodeBusiness, encodeBusiness } from '../src/features/business/storage.ts'
import { validData } from '../src/features/business/validation.ts'
import { getOverview, getPeriods } from '../src/features/demo/ledger.ts'
import { seedBusiness } from '../src/features/demo/records.ts'

const today = '2026-11-30'
const client = { id: 'client', name: 'Test', contact: '', email: '', phone: '', notes: '', status: 'active' }
const project = {
  id: 'project', title: 'Project', description: '', clientId: client.id, budget: 500_000,
  startDate: '2026-07-01', dueDate: '2027-02-01',
  history: [{ date: '2026-07-01', percent: 40, status: 'inProgress' }],
}
const items = [{ title: 'Research', quantity: 3, unitPrice: 1_239 }, { title: 'Design', quantity: 2, unitPrice: 5_001 }]
const invoice = { clientId: client.id, projectId: project.id, issueDate: '2026-11-01', dueDate: '2026-11-15', items }
const transaction = { category: 'services', kind: 'expense', amount: 419, title: 'Expense', date: today }

function empty() {
  return { clients: [client], projects: [project], invoices: [], transactions: [], invoiceSequences: {} }
}

function run(data, command, date = today, newId = 'new') {
  return applyCommand(data, command, date, newId)
}

function rejects(data, command, code) {
  assert.throws(() => run(data, command), { code })
}

function draft() {
  return run(empty(), { type: 'saveInvoice', value: invoice })
}

test('money input and arithmetic use whole minor units', () => {
  assert.equal(parseMoney('0,09'), 9)
  assert.equal(parseMoney('0.2'), 20)
  assert.equal(parseMoney(' 199,95 '), 19_995)
  for (const input of ['0.009', '-1', '1e3', '1,000.50', '1000000000']) assert.equal(parseMoney(input), null)
  assert.equal(invoiceTotal({ items }), 13_719)
  assert.deepEqual(cashTotals([{ ...transaction }, { ...transaction, kind: 'income', amount: 917 }]),
    { income: 917, expenses: 419, profit: 498 })
  rejects(empty(), { type: 'saveInvoice', value: { ...invoice, items: [{ title: 'Overflow', quantity: 999_999, unitPrice: 99_999_999_999 }] } }, 'invalid')
})

test('issuance, deadline and cancellation have distinct effective dates', () => {
  const data = draft()
  const id = data.invoices[0].id
  assert.equal(invoiceStatus(data.invoices[0], undefined, today), 'draft')
  const issued = run(data, { type: 'sendInvoice', id }, '2026-11-03')
  assert.equal(invoiceStatus(issued.invoices[0], undefined, '2026-11-02'), 'draft')
  assert.equal(invoiceStatus(issued.invoices[0], undefined, '2026-11-15'), 'sent')
  assert.equal(invoiceStatus(issued.invoices[0], undefined, '2026-11-16'), 'overdue')
  const cancelled = run(issued, { type: 'cancelInvoice', id })
  assert.equal(invoiceStatus(cancelled.invoices[0], undefined, '2026-11-29'), 'overdue')
  assert.equal(invoiceStatus(cancelled.invoices[0], undefined, today), 'cancelled')
  rejects(cancelled, { type: 'payInvoice', id }, 'invoiceLocked')
})

test('payment is idempotent and protects the invoice and its income entry', () => {
  const pending = draft()
  const id = pending.invoices[0].id
  rejects(pending, { type: 'payInvoice', id }, 'invoiceLocked')
  const issued = run(pending, { type: 'sendInvoice', id })
  const paid = run(issued, { type: 'payInvoice', id })
  assert.strictEqual(run(paid, { type: 'payInvoice', id }), paid)
  const [entry] = paid.transactions
  assert.deepEqual([entry.invoiceId, entry.clientId, entry.projectId, entry.amount, entry.kind], [id, client.id, project.id, 13_719, 'income'])
  assert.equal(invoiceStatus(paid.invoices[0], entry, today), 'paid')
  rejects(paid, { type: 'saveInvoice', id, value: invoice }, 'invoiceLocked')
  rejects(paid, { type: 'cancelInvoice', id }, 'invoiceLocked')
  rejects(paid, { type: 'deleteTransaction', id: entry.id }, 'linkedPayment')
  rejects(paid, { type: 'saveTransaction', id: entry.id, value: transaction }, 'linkedPayment')
})

test('links reject missing and mismatched records and survive archiving', () => {
  rejects(empty(), { type: 'saveInvoice', value: { ...invoice, clientId: 'missing' } }, 'invalidLink')
  rejects(empty(), { type: 'saveTransaction', value: { ...transaction, projectId: project.id } }, 'invalidLink')
  rejects(empty(), { type: 'saveTransaction', value: { ...transaction, date: '2026-12-01' } }, 'futureTransaction')
  const data = { ...draft(), clients: [client, { ...client, id: 'other' }] }
  rejects(data, { type: 'deleteClient', id: client.id }, 'clientLinked')
  rejects(data, { type: 'deleteProject', id: project.id }, 'projectLinked')
  const { history: _history, ...value } = project
  rejects(data, { type: 'saveProject', id: project.id, value: { ...value, clientId: 'other', status: 'inProgress', percent: 40 } }, 'projectLinked')
  const archived = run(data, { type: 'archiveClient', id: client.id })
  assert.equal(archived.clients[0].status, 'archived')
  assert.equal(archived.invoices[0].clientId, client.id)
  const moved = run(archived, { type: 'moveProject', id: project.id, status: 'completed' })
  assert.deepEqual(moved.projects[0].history.at(-1), { date: today, percent: 100, status: 'completed' })
  assert.equal(getOverview(moved, '2026-H2', today).projects.length, 0)
  assert(validData(moved))
})

test('draft numbers persist across edits and are never reused after deletion', () => {
  const data = draft()
  const id = data.invoices[0].id
  const edited = run(data, { type: 'saveInvoice', id, value: { ...invoice, dueDate: today } })
  assert.equal(edited.invoices[0].id, 'INV-2026-0001')
  rejects(edited, { type: 'saveInvoice', id, value: { ...invoice, issueDate: '2027-01-01', dueDate: '2027-01-01' } }, 'invoiceYear')
  const removed = run(edited, { type: 'deleteInvoice', id })
  assert.equal(run(removed, { type: 'saveInvoice', value: invoice }).invoices[0].id, 'INV-2026-0002')
})

test('overview derives cash, receivables, history and comparison from the same snapshot', () => {
  const initial = { ...empty(), transactions: [
    { ...transaction, id: 'prior', date: '2026-06-30', kind: 'income', amount: 10_000 },
    { ...transaction, id: 'future', date: '2026-12-02' },
  ] }
  const pending = run(initial, { type: 'saveInvoice', value: invoice })
  const id = pending.invoices[0].id
  const issued = run(pending, { type: 'sendInvoice', id }, '2026-11-01')
  const before = getOverview(issued, '2026-H2', today)
  assert.equal(before.end, today)
  assert.equal(before.metrics.outstanding.amount, 13_719)
  assert.equal(before.metrics.income.amount, 0)
  assert.equal(before.invoices[0].overdue, true)
  const paid = run(issued, { type: 'payInvoice', id })
  const spent = run(paid, { type: 'saveTransaction', value: { ...transaction, clientId: client.id, projectId: project.id } })
  const summary = getOverview(spent, '2026-H2', today)
  assert.equal(summary.metrics.income.amount, 13_719)
  assert.equal(summary.metrics.income.previous, 10_000)
  assert.equal(summary.metrics.income.change, 0.3719)
  assert.equal(summary.metrics.expenses.amount, 419)
  assert.equal(summary.metrics.profit.amount, 13_300)
  assert.equal(summary.metrics.outstanding.amount, 0)
  assert.equal(summary.chart[4].income, 13_719)
  assert.equal(summary.chart.length, 5)
  assert.equal(summary.transactions.length, 2)
  assert.equal(summary.projects[0].progress, 40)
  const activity = accountActivity(spent, 'projectId', project.id, today)
  assert.deepEqual([activity.paid, activity.outstanding, activity.profit], [13_719, 0, 13_300])
})

test('versioned data round-trips and invalid or obsolete data restores coherent demo records', () => {
  const seed = seedBusiness(today)
  assert(validData(seed))
  assert(seed.transactions.every((entry) => entry.date <= today))
  assert(getPeriods(seed, today).includes('2025-H2'))
  const restored = decodeBusiness(encodeBusiness(seed), today)
  assert.equal(restored.recovered, false)
  assert.equal(encodeBusiness(restored.data), encodeBusiness(seed))
  for (const raw of ['{', '{"version":0}', '{"version":1,"data":{"clients":null}}']) {
    assert.deepEqual(decodeBusiness(raw, today), { data: seed, recovered: true })
  }
  const repeatedPayment = { ...seed, transactions: [...seed.transactions, { ...seed.transactions[0], id: 'duplicate' }] }
  assert.equal(decodeBusiness(encodeBusiness(repeatedPayment), today).recovered, true)
})
