import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { displayText, editedText } from '@/lib/businessText'
import { clientStatuses, type Client } from '@/types/business'
import { accountActivity } from '@/features/business/queries'
import { RelatedActivity, RelatedProjects } from '@/features/business/Related'
import { useBusiness } from '@/features/business/store'
import { deletion, useModulePage, formIssue, readField, requiredField, textMatches, useRecord } from '@/features/business/useModulePage'
import {
  Choices, ConfirmDialog, DataTable, Dialog, Facts, Field, FilterBar, FormDialog, Metrics, ModulePage, RecordLink, Status,
} from '@/features/business/ui'

export function Clients() {
  const { t, i18n: { language } } = useTranslation()
  const { data, date, recovered } = useBusiness()
  const page = useModulePage<Client>()
  const [status, setStatus] = useState('')
  const details = useRecord(data.clients)
  const current = details.record
  const currentName = displayText(current?.name, t)
  const activity = current ? accountActivity(data, 'clientId', current.id, date) : undefined
  const projects = current ? data.projects.filter((project) => project.clientId === current.id) : []
  const linked = Boolean(projects.length || activity?.invoices.length ||
    data.transactions.some((entry) => entry.clientId === current?.id && entry.clientId !== undefined))
  const filtered = Boolean(page.query.trim() || status)
  const reset = () => { page.setQuery(''); setStatus('') }
  const rows = data.clients.filter((client) =>
    (!status || status === client.status) &&
    textMatches(page.query, language, displayText(client.name, t), client.contact, client.email, client.phone),
  ).sort((a, b) => displayText(a.name, t).localeCompare(displayText(b.name, t), language))

  return <ModulePage module="clients" recovered={recovered} feedback={page.feedback} onAdd={() => page.setForm({})}>
    <FilterBar value={page.query} onChange={page.setQuery} reset={filtered ? reset : undefined}>
      <Field label={t('business.status')}><Choices values={clientStatuses} labels="clientStatuses" empty={t('business.all')}
        value={status} onChange={(event) => setStatus(event.target.value)} /></Field>
    </FilterBar>
    <DataTable module="clients" rows={rows} filtered={filtered} reset={reset} columns={[
      { key: 'name', render: (client) => <RecordLink module="clients" id={client.id}>{displayText(client.name, t)}</RecordLink> },
      { key: 'contact', render: (client) => client.contact || '—' },
      { key: 'email', render: (client) => client.email || '—' },
      { key: 'phone', render: (client) => client.phone || '—' },
      { key: 'status', render: (client) => <Status group="clientStatuses" value={client.status} /> },
    ]} />
    {details.id && <Dialog title={currentName || t('business.invalidRecord')} onClose={details.close}>
      {current && activity && <>
        <div className="biz-dialog-body">
          <Facts items={[
            { label: 'contact', value: current.contact },
            { label: 'email', value: current.email ? <a href={`mailto:${current.email}`}>{current.email}</a> : undefined },
            { label: 'phone', value: current.phone ? <a href={`tel:${current.phone}`}>{current.phone}</a> : undefined },
            { label: 'status', value: <Status group="clientStatuses" value={current.status} /> },
          ]} />
          {current.notes && <section className="biz-related"><h3>{t('business.notes')}</h3>
            <p className="biz-detail-text">{current.notes}</p>
          </section>}
          <Metrics items={[{ label: 'paid', amount: activity.paid }, { label: 'outstanding', amount: activity.outstanding }]} />
          <RelatedProjects projects={projects} />
          <RelatedActivity data={data} invoices={activity.invoices} entries={activity.entries} date={date} />
          {linked && current.status !== 'archived' && <p>{t('business.clientLinkedHint')}</p>}
          {linked && current.status === 'archived' && <p>{t('business.errors.clientLinked')}</p>}
        </div>
        <footer className="biz-dialog-actions">
          {linked ? current.status !== 'archived' && <Button variant="outline" onClick={() => page.setConfirmation({
            title: t('business.archivePrompt'), hint: t('business.archiveHint'), action: t('business.archive'),
            command: { type: 'archiveClient', id: current.id }, message: 'business.archived',
          })}>{t('business.archive')}</Button> :
            <Button variant="outline" onClick={() => page.setConfirmation(deletion(t, currentName, { type: 'deleteClient', id: current.id }))}>{t('business.remove')}</Button>}
          <Button onClick={() => page.setForm({ record: current })}>{t('business.edit')}</Button>
        </footer>
      </>}
    </Dialog>}
    {page.form && <ClientForm client={page.form.record} onSave={page.formSaved} onClose={() => page.setForm(null)} />}
    {page.confirmation && <ConfirmDialog action={page.confirmation} onClose={() => page.setConfirmation(null)}
      onSave={(message) => {
        if (page.confirmation?.command.type === 'deleteClient') details.close()
        page.confirmed(message)
      }} />}
  </ModulePage>
}

function ClientForm({ client, onSave, onClose }: { client?: Client; onSave: (message: string) => void; onClose: () => void }) {
  const { t } = useTranslation()
  return <FormDialog title={t(client ? 'business.edit' : 'business.clients.add')} onSave={onSave} onClose={onClose}
    command={(fields) => {
      const name = requiredField(fields, 'name', t('business.clientName'))
      const email = readField(fields, 'email')
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) formIssue('email')
      return { type: 'saveClient', id: client?.id, value: {
        name: editedText(name, client?.name, t), email,
        contact: readField(fields, 'contact'), phone: readField(fields, 'phone'), notes: readField(fields, 'notes'),
        status: clientStatuses.find((item) => item === readField(fields, 'status')) ?? 'active',
      } }
    }}>
    <Field label={t('business.clientName')} wide><input name="name" maxLength={160} required defaultValue={displayText(client?.name, t)} /></Field>
    <Field label={t('business.contact')}><input name="contact" maxLength={160} defaultValue={client?.contact} /></Field>
    <Field label={t('business.status')}><Choices values={clientStatuses} labels="clientStatuses" name="status" defaultValue={client?.status ?? 'active'} /></Field>
    <Field label={t('business.email')}><input type="email" name="email" maxLength={254} defaultValue={client?.email} /></Field>
    <Field label={t('business.phone')}><input type="tel" name="phone" maxLength={64} defaultValue={client?.phone} /></Field>
    <Field label={t('business.notes')} wide><textarea name="notes" maxLength={2000} rows={4} defaultValue={client?.notes} /></Field>
  </FormDialog>
}
