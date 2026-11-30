import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeCsv } from '../src/features/analytics/csv.ts'
import { periodBuckets, resolvePeriod, validRange } from '../src/features/analytics/period.ts'
import { buildReport, moneyChange, profitMargin } from '../src/features/analytics/report.ts'

const november = { start: '2026-11-01', end: '2026-11-20' }
const october = { start: '2026-10-01', end: '2026-10-20' }
const today = november.end
const client = { id: 'client', name: 'Майстерня «Явір»', contact: '', email: '', phone: '', notes: '', status: 'active' }
const project = {
  id: 'project', title: 'Каталог', clientId: client.id, startDate: '2026-06-01', dueDate: '2026-12-31',
  budget: 200_000, description: '', history: [],
}

function transaction(id, date, kind, amount, options = {}) {
  return { id, date, kind, amount, title: id, category: 'operations', ...options }
}

function invoice(id, dueDate, amount, sentOn, cancelledOn) {
  return {
    id, dueDate, sentOn, cancelledOn, issueDate: '2026-09-01', clientId: client.id, projectId: project.id,
    items: [{ title: 'Робота', quantity: 1, unitPrice: amount }],
  }
}

function data(options = {}) {
  return { clients: [client], projects: [project], invoices: [], transactions: [], invoiceSequences: {}, ...options }
}

test('calendar presets, custom windows and inclusive filters exclude future transactions', () => {
  assert.deepEqual(resolvePeriod(data(), 'month', today, november), { current: november, previous: october })
  assert.deepEqual(resolvePeriod(data(), 'lastMonth', today, november), {
    current: { start: '2026-10-01', end: '2026-10-31' }, previous: { start: '2026-09-01', end: '2026-09-30' },
  })
  assert.deepEqual(resolvePeriod(data(), 'quarter', today, november), {
    current: { start: '2026-10-01', end: today }, previous: { start: '2026-07-01', end: '2026-08-20' },
  })
  assert.equal(resolvePeriod(data(), 'half', today, november).current.start, '2026-07-01')
  assert.equal(resolvePeriod(data(), 'year', today, november).current.start, '2026-01-01')
  assert.deepEqual(resolvePeriod(data(), 'custom', today, november).previous, { start: '2026-10-12', end: '2026-10-31' })
  assert.equal(resolvePeriod(data(), 'custom', today, { start: '1000-01-01', end: today }).previous, null)
  assert.equal(resolvePeriod(data(), 'month', '2024-03-31', november).previous.end, '2024-02-29')
  const sample = data({ transactions: [
    transaction('prior', '2026-10-20', 'income', 100),
    transaction('start', november.start, 'income', 200),
    transaction('end', today, 'income', 300),
    transaction('future', '2026-11-21', 'income', 9999),
  ] })
  assert.deepEqual(resolvePeriod(sample, 'all', today, november), { current: { start: project.startDate, end: today }, previous: null })
  assert.deepEqual(buildReport(sample, november, october).entries.map(({ id }) => id), ['start', 'end'])
  assert.equal(validRange('2026-02-30', today, today), false)
  assert.equal(validRange(today, '2026-11-21', today), false)
  assert.equal(validRange(today, november.start, today), false)
  assert.equal(validRange(today, today, today), true)
})

test('chart buckets cover each date once and preserve integer totals and negative profit', () => {
  const range = { start: '2026-08-29', end: '2026-11-20' }
  const buckets = periodBuckets(range)
  assert.deepEqual(buckets[0], { start: '2026-08-29', end: '2026-09-04' })
  assert.equal(buckets.at(-1).end, range.end)
  const report = buildReport(data({ transactions: [
    transaction('expense', '2026-09-04', 'expense', 213),
    transaction('income', '2026-09-05', 'income', 100),
  ] }), range, october)
  assert.deepEqual(report.totals, { income: 100, expenses: 213, profit: -113 })
  assert.equal(report.trend[0].profit, -213)
  assert.equal(report.trend[1].profit, 100)
  assert.equal(report.trend.reduce((sum, bucket) => sum + bucket.profit, 0), report.totals.profit)
  assert(periodBuckets({ start: '1000-01-01', end: today }).length <= 25)
})

test('profitability and changes handle zero and signed baselines', () => {
  assert.equal(profitMargin(0, 0), null)
  assert.equal(profitMargin(0, -5000), null)
  assert.equal(profitMargin(1000, -2500), -2.5)
  assert.deepEqual(moneyChange(1200, 1000), { kind: 'percent', value: 0.2 })
  assert.deepEqual(moneyChange(200, 0), { kind: 'money', value: 200 })
  assert.deepEqual(moneyChange(200, -100), { kind: 'money', value: 300 })
  assert.equal(buildReport(data(), november, october).prior, null)
})

test('expense categories and client/project revenue come only from actual in-period transactions', () => {
  const report = buildReport(data({ transactions: [
    transaction('income', today, 'income', 1234, { category: 'services', clientId: client.id, projectId: project.id }),
    transaction('tools', today, 'expense', 900, { category: 'software', projectId: project.id }),
    transaction('service', today, 'expense', 300, { category: 'services' }),
    transaction('old expense', '2026-10-23', 'expense', 90, { category: 'software' }),
    transaction('unassigned', today, 'income', 55),
  ] }), november, october)
  assert.deepEqual(report.expenses.map(({ category, amount, share }) => [category, amount, share]),
    [['software', 900, 0.75], ['services', 300, 0.25]])
  assert.equal(report.clients[0].amount, 1234)
  assert.deepEqual([report.projects[0].project.budget, report.projects[0].income, report.projects[0].expenses, report.projects[0].profit],
    [200_000, 1234, 900, 334])
  assert.equal(report.totals.income, 1289)
})

test('invoice debt is a historical snapshot and cash income counts the payment once', () => {
  const sample = data({
    invoices: [
      invoice('paid', '2026-10-20', 500, '2026-10-01'),
      invoice('late', '2026-11-19', 333, '2026-10-01'),
      invoice('due today', today, 777, '2026-10-01'),
      invoice('cancelled', '2026-11-01', 666, '2026-10-01', '2026-11-18'),
      invoice('cancelled later', '2026-11-01', 200, '2026-10-01', '2026-11-25'),
      invoice('in future', '2026-11-30', 150, '2026-11-21'),
      invoice('draft', '2026-11-01', 150),
      invoice('prior payment', '2026-10-09', 123, '2026-09-10'),
    ],
    transactions: [
      transaction('payment', '2026-11-05', 'income', 500, { invoiceId: 'paid', clientId: client.id }),
      transaction('prior-payment', '2026-10-08', 'income', 123, { invoiceId: 'prior payment' }),
      transaction('later-payment', '2026-11-27', 'income', 333, { invoiceId: 'late' }),
    ],
  })
  const report = buildReport(sample, november, october)
  assert.deepEqual(report.invoices, { paid: 1, unpaid: 3, overdue: 2, outstanding: 1310, overdueAmount: 533 })
  assert.equal(report.totals.income, 500)
  assert.equal(report.clients[0].amount, 500)
  assert.equal(report.prior.income, 123)
  assert.equal(buildReport(sample, october, null).invoices.outstanding, 2476)
})

test('Excel CSV keeps UTF-8 BOM, locale delimiters, safe text, and exact signed amounts', () => {
  const csv = encodeCsv([['Звіт', 'А "Б"; В', '  =2+2', '\t@name', 'Перший\nДругий', { minor: -1029 }]], 'uk')
  assert.equal(csv, '\uFEFF"Звіт";"А ""Б""; В";"\'  =2+2";"\'\t@name";"Перший\nДругий";-10,29\r\n')
  assert.equal(encodeCsv([['+Company', '-3', '＠cmd', { minor: 1 }]], 'en'), '\uFEFF"\'+Company","\'-3","\'＠cmd",0.01\r\n')
})
