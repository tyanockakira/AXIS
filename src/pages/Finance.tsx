import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { displayText, editedText } from '@/lib/businessText'
import { transactionCategories, transactionKinds, type BusinessData, type Transaction } from '@/types/business'
import { cashTotals, moneyInput } from '@/features/business/money'
import { useBusiness } from '@/features/business/store'
import { deletion, useModulePage, dateField, moneyField, nameOf, readField, requiredField, textMatches, useRecord } from '@/features/business/useModulePage'
import {
  Choices, ConfirmDialog, DataTable, DateValue, Dialog, Facts, Field, FilterBar, FormDialog, LinkedFields, Metrics, ModulePage, Money, RecordLink, Status,
} from '@/features/business/ui'

const initialFilters = { kind: '', category: '', from: '', to: '', sort: 'newest' }

export function Finance() {
  const { t, i18n: { language } } = useTranslation()
  const { data, date, recovered } = useBusiness()
  const page = useModulePage<Transaction>()
  const details = useRecord(data.transactions)
  const current = details.record
  const [filters, setFilters] = useState(initialFilters)
  const set = (name: keyof typeof initialFilters, value: string) => setFilters((previous) => ({ ...previous, [name]: value }))
  const filtered = Boolean(page.query.trim()) || Object.keys(initialFilters).some((key) => {
    const name = key as keyof typeof initialFilters
    return filters[name] !== initialFilters[name]
  })
  const reset = () => { setFilters(initialFilters); page.setQuery('') }

  const counterparty = (entry: Transaction) =>
    displayText(nameOf(data.clients, entry.clientId) ?? entry.counterparty, t)
  const rows = data.transactions.toReversed().filter((entry) =>
    entry.date <= date && (!filters.kind || entry.kind === filters.kind) &&
    (!filters.category || entry.category === filters.category) && (!filters.from || entry.date >= filters.from) &&
    (!filters.to || entry.date <= filters.to) && textMatches(page.query, language, displayText(entry.title, t),
      counterparty(entry), displayText(nameOf(data.projects, entry.projectId), t), entry.invoiceId,
      t(`business.categories.${entry.category}`)),
  ).sort((a, b) => {
    if (filters.sort === 'largest') return b.amount - a.amount
    if (filters.sort === 'smallest') return a.amount - b.amount
    return filters.sort === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
  })
  const totals = cashTotals(rows)

  return <ModulePage module="finance" recovered={recovered} feedback={page.feedback} onAdd={() => page.setForm({})}>
    <Metrics items={[
      { label: 'income', amount: totals.income }, { label: 'expenses', amount: totals.expenses }, { label: 'profit', amount: totals.profit },
    ]} />
    <FilterBar value={page.query} onChange={page.setQuery} reset={filtered ? reset : undefined}>
      <Field label={t('business.kind')}><Choices values={transactionKinds} labels="kinds" empty={t('business.all')}
        value={filters.kind} onChange={(event) => set('kind', event.target.value)} /></Field>
      <Field label={t('business.category')}><Choices values={transactionCategories} labels="categories" empty={t('business.all')}
        value={filters.category} onChange={(event) => set('category', event.target.value)} /></Field>
      <Field label={t('business.from')}><input type="date" value={filters.from} max={filters.to || date}
        onChange={(event) => set('from', event.target.value)} /></Field>
      <Field label={t('business.to')}><input type="date" value={filters.to} min={filters.from || undefined} max={date}
        onChange={(event) => set('to', event.target.value)} /></Field>
      <Field label={t('business.sort')}><select value={filters.sort} onChange={(event) => set('sort', event.target.value)}>
        {['newest', 'oldest', 'largest', 'smallest'].map((sort) => <option key={sort} value={sort}>{t(`business.${sort}`)}</option>)}
      </select></Field>
    </FilterBar>
    <DataTable module="finance" rows={rows} filtered={filtered} reset={reset} columns={[
      { key: 'description', render: (entry) => <>
        <RecordLink module="finance" id={entry.id}>{displayText(entry.title, t)}</RecordLink>
        {counterparty(entry) && <p className="biz-subline">{counterparty(entry)}</p>}
      </> },
      { key: 'date', render: (entry) => <DateValue date={entry.date} /> },
      { key: 'category', render: (entry) => t(`business.categories.${entry.category}`) },
      { key: 'kind', render: (entry) => <Status group="kinds" value={entry.kind} /> },
      { key: 'amount', numeric: true, render: (entry) => <Money amount={entry.kind === 'income' ? entry.amount : -entry.amount} sign /> },
    ]} />
    {details.id && <Dialog title={current ? displayText(current.title, t) : t('business.invalidRecord')} onClose={details.close}>
      {current && <>
        <div className="biz-dialog-body">
          <Facts items={[
            { label: 'date', value: <DateValue date={current.date} /> },
            { label: 'category', value: t(`business.categories.${current.category}`) },
            { label: 'kind', value: <Status group="kinds" value={current.kind} /> },
            { label: 'amount', value: <Money amount={current.kind === 'income' ? current.amount : -current.amount} sign /> },
            { label: current.clientId ? 'client' : 'counterparty', value: current.clientId
              ? <RecordLink module="clients" id={current.clientId}>{counterparty(current)}</RecordLink> : counterparty(current) },
            { label: 'project', value: current.projectId
              ? <RecordLink module="projects" id={current.projectId}>{displayText(nameOf(data.projects, current.projectId), t)}</RecordLink> : undefined },
          ]} />
          {current.invoiceId && <>
            <p>{t('business.paymentHint', { number: current.invoiceId })}</p>
            <RecordLink module="invoices" id={current.invoiceId}>{t('business.openInvoice')}</RecordLink>
          </>}
        </div>
        {!current.invoiceId && <footer className="biz-dialog-actions">
          <Button variant="outline" onClick={() => page.setConfirmation(deletion(t, displayText(current.title, t), { type: 'deleteTransaction', id: current.id }))}>{t('business.remove')}</Button>
          <Button onClick={() => page.setForm({ record: current })}>{t('business.edit')}</Button>
        </footer>}
      </>}
    </Dialog>}
    {page.form && <TransactionForm data={data} date={date} entry={page.form.record} onSave={page.formSaved} onClose={() => page.setForm(null)} />}
    {page.confirmation && <ConfirmDialog action={page.confirmation} onClose={() => page.setConfirmation(null)}
      onSave={(message) => { page.confirmed(message); details.close() }} />}
  </ModulePage>
}

function TransactionForm({ data, date, entry, onClose, onSave }: {
  data: BusinessData; date: string; entry?: Transaction; onClose: () => void; onSave: (message: string) => void
}) {
  const { t, i18n: { language } } = useTranslation()
  return <FormDialog title={entry ? t('business.edit') : t('business.finance.add')} onClose={onClose} onSave={onSave}
    command={(fields) => {
      const title = requiredField(fields, 'title', t('business.description'))
      const kind = readField(fields, 'kind') === 'expense' ? 'expense' : 'income'
      const category = transactionCategories.find((item) => item === readField(fields, 'category')) ?? 'client'
      const counterparty = readField(fields, 'counterparty')
      return { type: 'saveTransaction', id: entry?.id, value: {
        title: editedText(title, entry?.title, t), kind, category,
        counterparty: counterparty ? editedText(counterparty, entry?.counterparty, t) : undefined,
        date: dateField(fields, 'date', t('business.date')), amount: moneyField(fields, 'amount', t('business.amount')),
        clientId: readField(fields, 'clientId') || undefined, projectId: readField(fields, 'projectId') || undefined,
      } }
    }}>
    <Field label={t('business.description')} wide><input name="title" required maxLength={160} defaultValue={displayText(entry?.title, t)} /></Field>
    <Field label={t('business.kind')}><Choices name="kind" values={transactionKinds} labels="kinds" defaultValue={entry?.kind ?? 'income'} /></Field>
    <Field label={t('business.category')}><Choices name="category" values={transactionCategories} labels="categories" defaultValue={entry?.category ?? 'client'} /></Field>
    <Field label={t('business.amount')}><input name="amount" inputMode="decimal" required maxLength={12}
      defaultValue={entry ? moneyInput(entry.amount, language) : ''} /></Field>
    <Field label={t('business.date')}><input name="date" type="date" required max={date} defaultValue={entry?.date ?? date} /></Field>
    <LinkedFields clients={data.clients} projects={data.projects} initial={entry} />
    <Field label={t('business.counterparty')} wide><input name="counterparty" maxLength={160} defaultValue={displayText(entry?.counterparty, t)} /></Field>
  </FormDialog>
}
