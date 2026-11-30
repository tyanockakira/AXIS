import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { displayText } from '../../lib/businessText'
import { recordHref } from '../business/useModulePage'
import { useTranslation } from 'react-i18next'
import type { getOverview } from '../demo/ledger'
import { formatDate, formatMoney, formatNumber } from '../../lib/format'

type Snapshot = ReturnType<typeof getOverview>

export function ActiveProjects({ projects }: Pick<Snapshot, 'projects'>) {
  const { t, i18n: { language } } = useTranslation()
  return (
    <section className="ov-panel ov-projects" aria-labelledby="ov-projects-title">
      <header className="ov-panel-heading">
        <h2 id="ov-projects-title">{t('overview.projects')}</h2>
        <span className="ov-count">{formatNumber(projects.length, language)}</span>
      </header>
      <ul className="ov-project-list">
        {!projects.length && <li className="ov-empty">{t('overview.emptyProjects')}</li>}
        {projects.map((project) => {
          const client = displayText(project.clientName, t)
          const title = displayText(project.title, t)
          const value = formatNumber(project.progress / 100, language, { style: 'percent' })
          return (
            <li key={project.id}>
              <div className="ov-project-text">
                <strong><Link to={recordHref('projects', project.id)}>{title}</Link></strong><span>{client}</span>
              </div>
              <div className="ov-progress">
                <progress value={project.progress} max={100} aria-label={t('overview.complete', { project: title, value })} />
                <span aria-hidden="true">{value}</span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function RecentTransactions({ transactions, currency }: Pick<Snapshot, 'transactions' | 'currency'>) {
  const { t, i18n: { language } } = useTranslation()
  return (
    <section className="ov-panel ov-transactions" aria-labelledby="ov-transactions-title">
      <header className="ov-panel-heading"><h2 id="ov-transactions-title">{t('overview.transactions')}</h2></header>
      <table className="ov-table" aria-labelledby="ov-transactions-title">
        <thead><tr>
          <th scope="col">{t('overview.transaction')}</th>
          <th scope="col" className="ov-date-col">{t('overview.date')}</th>
          <th scope="col">{t('overview.amount')}</th>
        </tr></thead>
        <tbody>
          {!transactions.length && <tr><td colSpan={3} className="ov-empty">{t('overview.emptyTransactions')}</td></tr>}
          {transactions.map((row) => {
            const income = row.kind === 'income'
            const Icon = income ? ArrowDownLeft : ArrowUpRight
            const date = formatDate(row.date, language, { day: 'numeric', month: 'short' })
            const money = formatMoney(income ? row.amount : -row.amount, currency, language)
            return (
              <tr key={row.id}>
                <td>
                  <div className="ov-transaction-name">
                    <span className="ov-tx-icon" aria-hidden="true"><Icon size={16} /></span>
                    <div>
                      <strong><Link to={recordHref('finance', row.id)}>{displayText(row.title, t)}</Link></strong>
                      <span>{displayText(row.counterparty, t)}<time className="ov-inline-date" dateTime={row.date}>{row.counterparty ? ' · ' : ''}{date}</time></span>
                    </div>
                  </div>
                </td>
                <td className="ov-date-col"><time dateTime={row.date}>{date}</time></td>
                <td className="ov-tx-amount" data-kind={row.kind}>{income ? t('overview.incomeAmount', { value: money }) : money}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

export function UnpaidInvoices({ invoices, currency }: Pick<Snapshot, 'invoices' | 'currency'>) {
  const { t, i18n: { language } } = useTranslation()
  return (
    <section className="ov-panel ov-invoices" aria-labelledby="ov-invoices-title">
      <header className="ov-panel-heading">
        <h2 id="ov-invoices-title">{t('overview.unpaid')}</h2>
        <span className="ov-count">{formatNumber(invoices.length, language)}</span>
      </header>
      <ul className="ov-invoice-list">
        {!invoices.length && <li className="ov-empty">{t('overview.emptyInvoices')}</li>}
        {invoices.map((invoice) => (
          <li key={invoice.id}>
            <div className="ov-invoice-top">
              <span className="ov-invoice-id"><Link to={recordHref('invoices', invoice.id)}>{invoice.id}</Link></span>
              <strong>{formatMoney(invoice.amount, currency, language)}</strong>
            </div>
            <div className="ov-invoice-detail">
              <span>{displayText(invoice.clientName, t)}</span>
              <span className="ov-status" data-overdue={invoice.overdue}>
                {t(invoice.overdue ? 'overview.overdue' : 'overview.pending')}
              </span>
            </div>
            <time className="ov-due" dateTime={invoice.dueDate}>{t('overview.due', {
              date: formatDate(invoice.dueDate, language, { day: 'numeric', month: 'short' }),
            })}</time>
          </li>
        ))}
      </ul>
    </section>
  )
}
