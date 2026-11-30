import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { displayText } from '@/lib/businessText'
import type { BusinessData, Project } from '@/types/business'
import { invoiceTotal } from './money'
import { invoicePayments, invoiceStatus } from './queries'
import { DateValue, Money, RecordLink, Status } from './ui'

function RelatedList({ label, children, empty }: { label: string; children: ReactNode; empty: boolean }) {
  const { t } = useTranslation()
  const id = useId()
  return <section className="biz-related" aria-labelledby={id}>
    <h3 id={id}>{t(`business.${label}`)}</h3>
    {empty ? <p>{t('business.noRelated')}</p> : <ul>{children}</ul>}
  </section>
}

export function RelatedProjects({ projects }: { projects: Project[] }) {
  const { t } = useTranslation()
  return <RelatedList label="linkedProjects" empty={!projects.length}>
    {projects.map((project) => <li key={project.id}>
      <RecordLink module="projects" id={project.id}>{displayText(project.title, t)}</RecordLink>
      <DateValue date={project.dueDate} />
    </li>)}
  </RelatedList>
}

export function RelatedActivity({ data, invoices, entries, date }: {
  data: BusinessData; invoices: BusinessData['invoices']; entries: BusinessData['transactions']; date: string
}) {
  const { t } = useTranslation()
  const payments = invoicePayments(data)
  return <>
    <RelatedList label="linkedInvoices" empty={!invoices.length}>
      {invoices.map((invoice) => <li key={invoice.id}>
        <RecordLink module="invoices" id={invoice.id}>{invoice.id}</RecordLink>
        <Status group="invoiceStatuses" value={invoiceStatus(invoice, payments.get(invoice.id), date)} />
        <Money amount={invoiceTotal(invoice)} />
      </li>)}
    </RelatedList>
    <RelatedList label="relatedTransactions" empty={!entries.length}>
      {entries.map((entry) => <li key={entry.id}>
        <div>
          <RecordLink module="finance" id={entry.id}>{displayText(entry.title, t)}</RecordLink>
          <p className="biz-subline"><DateValue date={entry.date} /></p>
        </div>
        <Money amount={entry.kind === 'income' ? entry.amount : -entry.amount} sign />
      </li>)}
    </RelatedList>
  </>
}
