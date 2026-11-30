import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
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
        {projects.map((project) => {
          const client = t(project.clientKey)
          const title = t(project.titleKey)
          const value = formatNumber(project.progress / 100, language, { style: 'percent' })
          return (
            <li key={project.id}>
              <div className="ov-project-text">
                <strong>{title}</strong><span>{client}</span>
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
                      <strong>{t(row.titleKey)}</strong>
                      <span>{t(row.counterpartyKey)}<time className="ov-inline-date" dateTime={row.date}> · {date}</time></span>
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
        {invoices.map((invoice) => (
          <li key={invoice.id}>
            <div className="ov-invoice-top">
              <span className="ov-invoice-id">{invoice.id}</span>
              <strong>{formatMoney(invoice.amount, currency, language)}</strong>
            </div>
            <div className="ov-invoice-detail">
              <span>{t(invoice.clientKey)}</span>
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
