import { useId, useRef, useState } from 'react'
import { Plus, Printer, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { displayText, editedText } from '@/lib/businessText'
import { formatDate, formatMoney, formatNumber } from '@/lib/format'
import { invoiceStatuses, type BusinessData, type Client, type Invoice, type InvoiceItem } from '@/types/business'
import { demoAccount } from '@/features/demo/records'
import { dateAfter } from '@/features/business/dates'
import { invoiceTotal, isAmount, lineTotal, maxQuantity, moneyInput, parseMoney } from '@/features/business/money'
import { invoicePayments, invoiceStatus, isOutstanding } from '@/features/business/queries'
import { useBusiness } from '@/features/business/store'
import { deletion, useModulePage, dateField, formIssue, moneyField, nameOf, readField, requiredField, textMatches, useRecord } from '@/features/business/useModulePage'
import {
  Choices, ConfirmDialog, DataTable, DateValue, Dialog, Facts, Field, FilterBar, FormDialog, LinkedFields, ModulePage, Money, RecordLink, Status,
} from '@/features/business/ui'

export function Invoices() {
  const { t, i18n: { language } } = useTranslation()
  const { data, date, recovered } = useBusiness()
  const page = useModulePage<Invoice>()
  const [filter, setFilter] = useState('')
  const details = useRecord(data.invoices)
  const current = details.record
  const payments = invoicePayments(data)
  const status = (invoice: Invoice) => invoiceStatus(invoice, payments.get(invoice.id), date)
  const currentStatus = current ? status(current) : undefined
  const payment = current ? payments.get(current.id) : undefined
  const clientName = (id: string) => displayText(nameOf(data.clients, id), t)
  const filtered = Boolean(page.query.trim() || filter)
  const reset = () => { page.setQuery(''); setFilter('') }
  const rows = data.invoices.filter((invoice) => (!filter || filter === status(invoice)) &&
    textMatches(page.query, language, invoice.id, clientName(invoice.clientId),
      displayText(nameOf(data.projects, invoice.projectId), t), ...invoice.items.map((item) => displayText(item.title, t))),
  ).sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.id.localeCompare(a.id))

  return <ModulePage module="invoices" recovered={recovered} feedback={page.feedback} onAdd={() => page.setForm({})} canAdd={data.clients.length > 0}>
    <FilterBar value={page.query} onChange={page.setQuery} reset={filtered ? reset : undefined}>
      <Field label={t('business.status')}><Choices values={invoiceStatuses} labels="invoiceStatuses" empty={t('business.all')}
        value={filter} onChange={(event) => setFilter(event.target.value)} /></Field>
    </FilterBar>
    <DataTable module="invoices" rows={rows} filtered={filtered} reset={reset} columns={[
      { key: 'number', render: (invoice) => <span className="biz-mono"><RecordLink module="invoices" id={invoice.id}>{invoice.id}</RecordLink></span> },
      { key: 'client', render: (invoice) => clientName(invoice.clientId) },
      { key: 'issueDate', render: (invoice) => <DateValue date={invoice.issueDate} /> },
      { key: 'dueDate', render: (invoice) => <DateValue date={invoice.dueDate} /> },
      { key: 'status', render: (invoice) => <Status group="invoiceStatuses" value={status(invoice)} /> },
      { key: 'total', numeric: true, render: (invoice) => <Money amount={invoiceTotal(invoice)} /> },
    ]} />
    {details.id && <Dialog key={details.id} title={current ? current.id : t('business.invalidRecord')} onClose={details.close} document={Boolean(current)}>
      {current && currentStatus && <>
        <div className="biz-dialog-body">
          <InvoiceDocument invoice={current} client={data.clients.find((client) => client.id === current.clientId)} status={currentStatus} />
          <div className="biz-screen-only">
            <Facts items={[
              { label: 'client', value: <RecordLink module="clients" id={current.clientId}>{clientName(current.clientId)}</RecordLink> },
              { label: 'project', value: current.projectId
                ? <RecordLink module="projects" id={current.projectId}>{displayText(nameOf(data.projects, current.projectId), t)}</RecordLink> : undefined },
              { label: 'relatedTransactions', value: currentStatus === 'paid' && payment
                ? <RecordLink module="finance" id={payment.id}>{t('business.viewPayment')}</RecordLink> : undefined },
            ]} />
            {currentStatus === 'draft' && current.issueDate > date && <p className="biz-subline">{t('business.errors.futureIssue')}</p>}
          </div>
        </div>
        <footer className="biz-dialog-actions">
          <Button variant="outline" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />{t('business.print')}</Button>
          {currentStatus === 'draft' && !current.sentOn && !current.cancelledOn && <>
            <Button variant="outline" onClick={() => page.setConfirmation(deletion(t, current.id, { type: 'deleteInvoice', id: current.id }))}>{t('business.remove')}</Button>
            <Button variant="outline" onClick={() => page.setForm({ record: current })}>{t('business.edit')}</Button>
            <Button disabled={current.issueDate > date} onClick={() => page.setConfirmation({
              title: t('business.issue'), hint: t('business.issueHint'), action: t('business.confirm'),
              message: 'business.issued', command: { type: 'sendInvoice', id: current.id },
            })}>{t('business.issue')}</Button>
          </>}
          {isOutstanding(currentStatus) && <>
            <Button variant="outline" onClick={() => page.setConfirmation({
              title: t('business.cancelPrompt'), hint: t('business.cancelHint'), action: t('business.cancelInvoice'),
              message: 'business.invoiceCancelled', danger: true, command: { type: 'cancelInvoice', id: current.id },
            })}>{t('business.cancelInvoice')}</Button>
            <Button onClick={() => page.setConfirmation({
              title: t('business.payPrompt'), hint: t('business.payHint', {
                amount: formatMoney(invoiceTotal(current), demoAccount.currency, language), date: formatDate(date, language, { dateStyle: 'medium' }),
              }), action: t('business.confirm'), message: 'business.paymentRecorded', command: { type: 'payInvoice', id: current.id },
            })}>{t('business.pay')}</Button>
          </>}
        </footer>
      </>}
    </Dialog>}
    {page.form && <InvoiceForm data={data} date={date} invoice={page.form.record} onSave={page.formSaved} onClose={() => page.setForm(null)} />}
    {page.confirmation && <ConfirmDialog action={page.confirmation} onClose={() => page.setConfirmation(null)}
      onSave={(message) => {
        if (page.confirmation?.command.type === 'deleteInvoice') details.close()
        page.confirmed(message)
      }} />}
  </ModulePage>
}

function InvoiceDocument({ invoice, client, status }: { invoice: Invoice; client?: Client; status: ReturnType<typeof invoiceStatus> }) {
  const { t, i18n: { language } } = useTranslation()
  return <article className="biz-bill">
    <header>
      <div><h3>{t('business.invoiceDocument')}</h3><p className="biz-mono">{invoice.id}</p></div>
      <Status group="invoiceStatuses" value={status} />
    </header>
    <Facts items={[
      { label: 'issueDate', value: <DateValue date={invoice.issueDate} /> },
      { label: 'dueDate', value: <DateValue date={invoice.dueDate} /> },
    ]} />
    <div className="biz-bill-to">
      <div className="biz-help">{t('business.billedTo')}</div>
      <strong>{displayText(client?.name, t)}</strong>
      {client?.contact && <p>{client.contact}</p>}
      {client?.email && <p>{client.email}</p>}
      {client?.phone && <p>{client.phone}</p>}
    </div>
    <table aria-label={t('business.items')}>
      <thead><tr>{['service', 'quantity', 'unitPrice', 'lineTotal'].map((key) => <th key={key} scope="col">{t(`business.${key}`)}</th>)}</tr></thead>
      <tbody>{invoice.items.map((item, index) => <tr key={index}>
        <td>{displayText(item.title, t)}</td><td>{formatNumber(item.quantity, language)}</td>
        <td><Money amount={item.unitPrice} /></td><td><Money amount={lineTotal(item)} /></td>
      </tr>)}</tbody>
      <tfoot><tr><td colSpan={3}>{t('business.total')}</td><td><Money amount={invoiceTotal(invoice)} /></td></tr></tfoot>
    </table>
  </article>
}

type Line = { key: number; title: string; quantity: string; unitPrice: string; original?: InvoiceItem }

function InvoiceForm({ data, date, invoice, onClose, onSave }: {
  data: BusinessData; date: string; invoice?: Invoice; onClose: () => void; onSave: (message: string) => void
}) {
  const { t, i18n: { language } } = useTranslation()
  const fieldsId = useId()
  const [items, setItems] = useState<Line[]>(() => invoice ? invoice.items.map((item, key) => ({
    key, title: displayText(item.title, t), quantity: String(item.quantity), unitPrice: moneyInput(item.unitPrice, language), original: item,
  })) : [{ key: 0, title: '', quantity: '1', unitPrice: '' }])
  const nextKey = useRef(items.length)
  const addButton = useRef<HTMLButtonElement>(null)
  const year = invoice?.id.slice(4, 8)

  function setItem(key: number, field: 'title' | 'quantity' | 'unitPrice', value: string) {
    setItems((prior) => prior.map((item) => item.key === key ? { ...item, [field]: value } : item))
  }

  function focusItem(key: number | undefined) {
    requestAnimationFrame(() => {
      if (key === undefined) addButton.current?.focus()
      else document.getElementById(`${fieldsId}-${key}`)?.focus()
    })
  }

  const preview = items.map((item) => {
    const unitPrice = parseMoney(item.unitPrice)
    const quantity = Number(item.quantity)
    if (unitPrice === null || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return null
    const total = lineTotal({ title: item.title, quantity, unitPrice })
    return isAmount(total) ? total : null
  })
  const previewTotal = preview.reduce<number>((total, line) => total + (line ?? 0), 0)

  return <FormDialog title={t(invoice ? 'business.edit' : 'business.invoices.add')} onClose={onClose} onSave={onSave}
    command={(fields) => {
      const issueDate = dateField(fields, 'issueDate', t('business.issueDate'))
      const dueDate = dateField(fields, 'dueDate', t('business.dueDate'))
      if (year && !issueDate.startsWith(year)) formIssue('invoiceYear')
      if (dueDate < issueDate) formIssue('dateOrder')
      const parsed = items.map((item, index) => {
        const quantity = Number(item.quantity)
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) formIssue('quantity', { number: index + 1 })
        const title = requiredField(fields, `title-${item.key}`, t('business.service'))
        return {
          title: editedText(title, item.original?.title, t), quantity,
          unitPrice: moneyField(fields, `price-${item.key}`, t('business.unitPrice')),
        }
      })
      if (parsed.some((item) => !isAmount(lineTotal(item), 1)) || !isAmount(invoiceTotal({ items: parsed }), 1)) formIssue('invoiceTotal')
      return { type: 'saveInvoice', id: invoice?.id, value: {
        issueDate, dueDate, items: parsed, clientId: requiredField(fields, 'clientId', t('business.client')),
        projectId: readField(fields, 'projectId') || undefined,
      } }
    }}>
    <LinkedFields clients={data.clients} projects={data.projects} initial={invoice} required />
    <Field label={t('business.issueDate')}><input name="issueDate" type="date" required min={year && `${year}-01-01`}
      max={year && `${year}-12-31`} defaultValue={invoice?.issueDate ?? date} /></Field>
    <Field label={t('business.dueDate')}><input name="dueDate" type="date" required defaultValue={invoice?.dueDate ?? dateAfter(date, 14)} /></Field>
    <fieldset className="biz-items biz-wide">
      <legend>{t('business.items')}</legend>
      {items.map((item, index) => <div className="biz-item" key={item.key} role="group" aria-label={t('business.item', { number: index + 1 })}>
        <Field label={t('business.service')}><input id={`${fieldsId}-${item.key}`} name={`title-${item.key}`} required maxLength={160}
          value={item.title} onChange={(event) => setItem(item.key, 'title', event.target.value)} /></Field>
        <Field label={t('business.quantity')}><input type="number" required min={1} max={maxQuantity} step={1}
          value={item.quantity} onChange={(event) => setItem(item.key, 'quantity', event.target.value)} /></Field>
        <Field label={t('business.unitPrice')}><input name={`price-${item.key}`} inputMode="decimal" required maxLength={12}
          value={item.unitPrice} onChange={(event) => setItem(item.key, 'unitPrice', event.target.value)} /></Field>
        <Button variant="ghost" size="icon" disabled={items.length === 1} aria-label={t('business.removeItem', { number: index + 1 })} onClick={() => {
          setItems((prior) => prior.filter((line) => line.key !== item.key))
          focusItem(items[index + 1]?.key ?? items[index - 1]?.key)
        }}><Trash2 size={16} aria-hidden="true" /></Button>
        {preview[index] !== null && <Money amount={preview[index]} />}
      </div>)}
      <div className="biz-item-footer">
        <Button ref={addButton} variant="outline" disabled={items.length >= 100} onClick={() => {
          const key = nextKey.current++
          setItems((prior) => [...prior, { key, title: '', quantity: '1', unitPrice: '' }])
          focusItem(key)
        }}><Plus size={15} aria-hidden="true" />{t('business.addItem')}</Button>
        <strong>{t('business.total')} <Money amount={previewTotal} /></strong>
      </div>
    </fieldset>
  </FormDialog>
}
