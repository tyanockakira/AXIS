import { cloneElement, useEffect, useId, useRef, useState, type FormEvent, type ReactElement, type ReactNode, type SelectHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowUpRight, Plus, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { displayText } from '@/lib/businessText'
import { formatDate, formatMoney, formatNumber } from '@/lib/format'
import type { BusinessData } from '@/types/business'
import { demoAccount } from '../demo/records'
import type { Command } from './commands'
import { recordHref, useMutation } from './useModulePage'
import './business.css'

export type Module = 'finance' | 'clients' | 'projects' | 'invoices'

export function ModulePage({ module, children, onAdd, canAdd = true, feedback, recovered }: {
  module: Module
  children: ReactNode
  onAdd: () => void
  canAdd?: boolean
  feedback: string
  recovered: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="business">
      <header className="biz-heading">
        <div><h1>{t(`shell.routes.${module}`)}</h1><p>{t(`business.${module}.caption`)}</p></div>
        <div className="biz-heading-action">
          <Button onClick={onAdd} disabled={!canAdd}><Plus size={16} aria-hidden="true" />{t(`business.${module}.add`)}</Button>
          {!canAdd && <Link to="/clients">{t('business.noClients')}</Link>}
        </div>
      </header>
      {recovered && <p className="biz-notice" role="status">{t('business.restored')}</p>}
      <p className={feedback ? 'biz-notice' : 'sr-only'} role="status">{feedback ? t(feedback) : ''}</p>
      {children}
    </div>
  )
}

export function RecordLink({ module, id, children }: { module: Module; id: string; children: ReactNode }) {
  return <Link className="biz-record-link" to={recordHref(module, id)} preventScrollReset>
    <span>{children}</span><ArrowUpRight size={13} aria-hidden="true" />
  </Link>
}

export function Field({ label, children, wide = false }: {
  label: string; children: ReactElement<{ id?: string }>; wide?: boolean
}) {
  const generatedId = useId()
  const id = children.props.id ?? generatedId
  return <div className={wide ? 'biz-field biz-wide' : 'biz-field'}>
    <label htmlFor={id}>{label}</label>{cloneElement(children, { id })}
  </div>
}

export function Choices<T extends string>({ values, labels, empty, ...props }:
  SelectHTMLAttributes<HTMLSelectElement> & { values: readonly T[]; labels: string; empty?: string }) {
  const { t } = useTranslation()
  return <select {...props}>
    {empty !== undefined && <option value="">{empty}</option>}
    {values.map((value) => {
      const key: string = `business.${labels}.${value}`
      return <option key={value} value={value}>{t(key)}</option>
    })}
  </select>
}

export function LinkedFields({ clients, projects, initial, required = false, withProject = true, lockClient = false }: {
  clients: BusinessData['clients']
  projects: BusinessData['projects']
  initial?: { clientId?: string; projectId?: string }
  required?: boolean
  withProject?: boolean
  lockClient?: boolean
}) {
  const { t } = useTranslation()
  const [client, setClient] = useState(initial?.clientId ?? '')
  const [project, setProject] = useState(initial?.projectId ?? '')
  return <>
    {lockClient && <input type="hidden" name="clientId" value={client} />}
    <Field label={t('business.client')}>
      <select name={lockClient ? undefined : 'clientId'} disabled={lockClient} required={required}
        value={client} onChange={(event) => { setClient(event.target.value); setProject('') }}>
        <option value="">{t(required ? 'business.chooseClient' : 'business.any')}</option>
        {clients.map((row) => <option value={row.id} key={row.id}>{displayText(row.name, t)}</option>)}
      </select>
    </Field>
    {withProject && <Field label={t('business.project')}>
      <select name="projectId" disabled={!client} value={project} onChange={(event) => setProject(event.target.value)}>
        <option value="">{t(client ? 'business.any' : 'business.chooseClientFirst')}</option>
        {projects.filter((row) => row.clientId === client).map((row) => (
          <option value={row.id} key={row.id}>{displayText(row.title, t)}</option>
        ))}
      </select>
    </Field>}
  </>
}

export function FilterBar({ value, onChange, children, reset }: {
  value: string; onChange: (value: string) => void; children?: ReactNode; reset?: () => void
}) {
  const { t } = useTranslation()
  return <div className="biz-filters">
    <label className="biz-search"><Search size={16} aria-hidden="true" />
      <span className="sr-only">{t('business.search')}</span>
      <input type="search" placeholder={t('business.search')} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
    {children}
    {reset && <Button variant="ghost" onClick={reset}>{t('business.reset')}</Button>}
  </div>
}

export function Status({ group, value }: { group: string; value: string }) {
  const { t } = useTranslation()
  return <span className="biz-status" data-status={value}>{t(`business.${group}.${value}`)}</span>
}

export function DateValue({ date }: { date: string }) {
  const { i18n: { language } } = useTranslation()
  return <time className="biz-date" dateTime={date}>{formatDate(date, language, { dateStyle: 'medium' })}</time>
}

export function Money({ amount, sign = false }: { amount: number; sign?: boolean }) {
  const { i18n: { language } } = useTranslation()
  return <span className="biz-money" data-sign={sign ? Math.sign(amount) : undefined}>
    {sign && amount > 0 ? '+' : ''}{formatMoney(amount, demoAccount.currency, language)}
  </span>
}

type Column<T> = { key: string; render: (row: T) => ReactNode; numeric?: boolean }

export function DataTable<T extends { id: string }>({ module, rows, columns, filtered = false, reset }: {
  module: Module; rows: T[]; columns: Column<T>[]; filtered?: boolean; reset?: () => void
}) {
  const { t, i18n: { language } } = useTranslation()
  return <section className="biz-register" aria-label={t(`shell.routes.${module}`)}>
    <div className="biz-register-meta" aria-live="polite">
      {t('business.records', { count: formatNumber(rows.length, language) })}
    </div>
    {rows.length ? <table className="biz-table" role="table" aria-label={t(`shell.routes.${module}`)}>
      <thead role="rowgroup"><tr role="row">{columns.map(({ key, numeric }) => (
        <th role="columnheader" key={key} scope="col" data-numeric={numeric}>{t(`business.${key}`)}</th>
      ))}</tr></thead>
      <tbody role="rowgroup">{rows.map((row) => <tr role="row" key={row.id}>{columns.map(({ key, render, numeric }) => (
        <td role="cell" key={key} data-label={t(`business.${key}`)} data-numeric={numeric}>{render(row)}</td>
      ))}</tr>)}</tbody>
    </table> : <Empty module={module} filtered={filtered} reset={reset} />}
  </section>
}

export function Empty({ module, filtered, reset }: { module: Module; filtered: boolean; reset?: () => void }) {
  const { t } = useTranslation()
  return <div className="biz-empty">
    <p>{t(filtered ? 'business.noResults' : `business.${module}.empty`)}</p>
    {filtered && reset && <Button variant="outline" onClick={reset}>{t('business.reset')}</Button>}
  </div>
}

export function Metrics({ items }: { items: { label: string; amount: number }[] }) {
  const { t } = useTranslation()
  return <dl className="biz-metrics">{items.map(({ label, amount }) => <div key={label}>
    <dt>{t(`business.${label}`)}</dt><dd><Money amount={amount} /></dd>
  </div>)}</dl>
}

export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  const { t } = useTranslation()
  return <dl className="biz-facts">{items.filter(({ value }) => value !== undefined && value !== '').map(({ label, value }) => (
    <div key={label}><dt>{t(`business.${label}`)}</dt><dd>{value}</dd></div>
  ))}</dl>
}

export function Dialog({ title, onClose, children, busy = false, small = false, document = false }: {
  title: string; onClose: () => void; children: ReactNode; busy?: boolean; small?: boolean; document?: boolean
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current
    const trigger = window.document.activeElement
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-dialog-focus], form input:not([type="hidden"]), form textarea, form select:not(:disabled)')?.focus()
    return () => {
      if (dialog.open) dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches('body, :disabled')) {
        trigger.focus({ preventScroll: true })
      } else if (window.document.activeElement === window.document.body) {
        const parent = [...window.document.querySelectorAll('.biz-dialog[open]')].at(-1)
        const fallback = parent?.querySelector('h2') ?? window.document.querySelector('main')
        fallback?.focus({ preventScroll: true })
      }
    }
  }, [])
  return createPortal(<dialog ref={ref} aria-labelledby={label} className={`biz-dialog${small ? ' biz-dialog-small' : ''}${document ? ' biz-dialog-document' : ''}`}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <header className="biz-dialog-header">
      <h2 tabIndex={-1} id={label}>{title}</h2>
      <Button variant="ghost" size="icon" disabled={busy} aria-label={t('business.close')} onClick={onClose}><X size={19} aria-hidden="true" /></Button>
    </header>
    {children}
  </dialog>, window.document.body)
}

export function FormDialog({ title, onClose, onSave, command, children }: {
  title: string; onClose: () => void; onSave: (message: string) => void; command: (fields: FormData) => Command; children: ReactNode
}) {
  const { t } = useTranslation()
  const { busy, run, error, errorRef } = useMutation(onSave)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void run(() => command(fields), 'business.saved')
  }

  return <Dialog title={title} onClose={onClose} busy={busy}>
    <form onSubmit={submit} noValidate>
      <div className="biz-dialog-body">
        {error && <p className="biz-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}
        <fieldset disabled={busy} className="biz-form">{children}</fieldset>
      </div>
      <footer className="biz-dialog-actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>{t('business.dismiss')}</Button>
        <Button type="submit" disabled={busy}>{t('business.save')}</Button>
      </footer>
    </form>
  </Dialog>
}

export type Confirmation = { title: string; hint: string; action: string; command: Command; message: string; danger?: boolean }

export function ConfirmDialog({ action, onClose, onSave }: {
  action: Confirmation; onClose: () => void; onSave: (message: string) => void
}) {
  const { t } = useTranslation()
  const { busy, run, error, errorRef } = useMutation(onSave)
  return <Dialog title={action.title} small onClose={onClose} busy={busy}>
    <div className="biz-dialog-body">{error && <p className="biz-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}<p>{action.hint}</p></div>
    <footer className="biz-dialog-actions">
      <Button variant="outline" onClick={onClose} disabled={busy} data-dialog-focus>{t('business.dismiss')}</Button>
      <Button onClick={() => void run(() => action.command, action.message)} disabled={busy}
        className={action.danger ? 'biz-destructive' : undefined}>{action.action}</Button>
    </footer>
  </Dialog>
}
