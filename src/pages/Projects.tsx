import { useState } from 'react'
import { Columns3, GripVertical, Table2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { displayText, editedText } from '@/lib/businessText'
import { formatNumber } from '@/lib/format'
import { projectStatuses, type BusinessData, type Project, type ProjectStatus } from '@/types/business'
import { percentForStatus } from '@/features/business/commands'
import { dateAfter } from '@/features/business/dates'
import { moneyInput } from '@/features/business/money'
import { accountActivity, projectProgress } from '@/features/business/queries'
import { RelatedActivity } from '@/features/business/Related'
import { useBusiness } from '@/features/business/store'
import { deletion, useModulePage, dateField, formIssue, moneyField, nameOf, readField, requiredField, textMatches, useMutation, useRecord } from '@/features/business/useModulePage'
import {
  Choices, ConfirmDialog, DataTable, DateValue, Dialog, Empty, Facts, Field, FilterBar, FormDialog, LinkedFields, Metrics, ModulePage, Money, RecordLink, Status,
} from '@/features/business/ui'

export function Projects() {
  const { t, i18n: { language } } = useTranslation()
  const { data, date, recovered } = useBusiness()
  const page = useModulePage<Project>()
  const [status, setStatus] = useState('')
  const [clientId, setClientId] = useState('')
  const [board, setBoard] = useState(false)
  const details = useRecord(data.projects)
  const current = details.record
  const currentName = displayText(current?.title, t)
  const currentProgress = current ? projectProgress(current, date) : undefined
  const activity = current ? accountActivity(data, 'projectId', current.id, date) : undefined
  const linked = Boolean(activity?.invoices.length || (current && data.transactions.some((entry) => entry.projectId === current.id)))
  const clientName = (id: string) => displayText(nameOf(data.clients, id), t)
  const filtered = Boolean(page.query.trim() || status || clientId)
  const reset = () => { page.setQuery(''); setStatus(''); setClientId('') }
  const rows = data.projects.filter((project) =>
    (!status || status === projectProgress(project, date).status) && (!clientId || clientId === project.clientId) &&
    textMatches(page.query, language, displayText(project.title, t), project.description, clientName(project.clientId)),
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || displayText(a.title, t).localeCompare(displayText(b.title, t), language))

  return <ModulePage module="projects" recovered={recovered} feedback={page.feedback} onAdd={() => page.setForm({})} canAdd={data.clients.length > 0}>
    <FilterBar value={page.query} onChange={page.setQuery} reset={filtered ? reset : undefined}>
      <Field label={t('business.client')}><select value={clientId} onChange={(event) => setClientId(event.target.value)}>
        <option value="">{t('business.all')}</option>
        {data.clients.map((client) => <option key={client.id} value={client.id}>{displayText(client.name, t)}</option>)}
      </select></Field>
      <Field label={t('business.status')}><Choices values={projectStatuses} labels="projectStatuses" empty={t('business.all')}
        value={status} onChange={(event) => setStatus(event.target.value)} /></Field>
      <div className="biz-switch" role="group" aria-label={t('business.view')}>
        <Button variant="ghost" size="sm" aria-pressed={!board} onClick={() => setBoard(false)}><Table2 size={15} aria-hidden="true" />{t('business.table')}</Button>
        <Button id="project-board-toggle" variant="ghost" size="sm" aria-pressed={board} onClick={() => setBoard(true)}><Columns3 size={15} aria-hidden="true" />{t('business.board')}</Button>
      </div>
    </FilterBar>
    {board ? (rows.length ? <ProjectBoard rows={rows} date={date} clientName={clientName} onMove={page.setFeedback} /> :
      <section className="biz-register"><Empty module="projects" filtered={filtered} reset={reset} /></section>) :
      <DataTable module="projects" rows={rows} filtered={filtered} reset={reset} columns={[
        { key: 'name', render: (project) => <RecordLink module="projects" id={project.id}>{displayText(project.title, t)}</RecordLink> },
        { key: 'client', render: (project) => clientName(project.clientId) },
        { key: 'status', render: (project) => <Status group="projectStatuses" value={projectProgress(project, date).status} /> },
        { key: 'progress', render: (project) => <Progress value={projectProgress(project, date).percent} /> },
        { key: 'deadline', render: (project) => <DateValue date={project.dueDate} /> },
        { key: 'budget', numeric: true, render: (project) => <Money amount={project.budget} /> },
      ]} />}
    {details.id && <Dialog title={currentName || t('business.invalidRecord')} onClose={details.close}>
      {current && activity && currentProgress && <>
        <div className="biz-dialog-body">
          <Facts items={[
            { label: 'client', value: <RecordLink module="clients" id={current.clientId}>{clientName(current.clientId)}</RecordLink> },
            { label: 'status', value: <Status group="projectStatuses" value={currentProgress.status} /> },
            { label: 'startDate', value: <DateValue date={current.startDate} /> },
            { label: 'deadline', value: <DateValue date={current.dueDate} /> },
            { label: 'progress', value: <Progress value={currentProgress.percent} /> },
          ]} />
          {current.description && <p className="biz-detail-text">{current.description}</p>}
          <Metrics items={[
            { label: 'budget', amount: current.budget }, { label: 'income', amount: activity.income },
            { label: 'expenses', amount: activity.expenses }, { label: 'profit', amount: activity.profit },
            { label: 'paid', amount: activity.paid }, { label: 'outstanding', amount: activity.outstanding },
          ]} />
          <RelatedActivity data={data} invoices={activity.invoices} entries={activity.entries} date={date} />
          {linked && <p>{t('business.projectLinkedHint')}</p>}
        </div>
        <footer className="biz-dialog-actions">
          {!linked && <Button variant="outline" onClick={() => page.setConfirmation(deletion(t, currentName, { type: 'deleteProject', id: current.id }))}>{t('business.remove')}</Button>}
          <Button onClick={() => page.setForm({ record: current })}>{t('business.edit')}</Button>
        </footer>
      </>}
    </Dialog>}
    {page.form && <ProjectForm data={data} date={date} project={page.form.record} onSave={page.formSaved} onClose={() => page.setForm(null)} />}
    {page.confirmation && <ConfirmDialog action={page.confirmation} onClose={() => page.setConfirmation(null)}
      onSave={(message) => { page.confirmed(message); details.close() }} />}
  </ModulePage>
}

function Progress({ value }: { value: number }) {
  const { t, i18n: { language } } = useTranslation()
  return <div className="biz-progress">
    <progress value={value} max={100} aria-label={t('business.progress')} />
    <span aria-hidden="true">{formatNumber(value / 100, language, { style: 'percent' })}</span>
  </div>
}

function ProjectBoard({ rows, date, clientName, onMove }: {
  rows: Project[]; date: string; clientName: (id: string) => string; onMove: (message: string) => void
}) {
  const { t, i18n: { language } } = useTranslation()
  const [dragged, setDragged] = useState<string | null>(null)
  const [over, setOver] = useState<ProjectStatus | null>(null)
  const { busy, error, errorRef, run } = useMutation(onMove)

  async function move(project: Project, status: ProjectStatus, restoreFocus = false) {
    if (projectProgress(project, date).status === status) return
    const { id } = project
    const moved = await run(() => ({ type: 'moveProject', id, status }), 'business.projectMoved')
    if (moved && restoreFocus) requestAnimationFrame(() => {
      const target = document.getElementById(`project-status-${id}`) ?? document.getElementById('project-board-toggle')
      target?.focus()
    })
  }

  return <>
    {error && <p className="biz-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</p>}
    <div className="biz-board" aria-label={t('business.board')}>
      {projectStatuses.map((status) => {
        const cards = rows.filter((project) => projectProgress(project, date).status === status)
        return <section className="biz-lane" key={status} data-over={over === status} aria-labelledby={`lane-${status}`}
          onDragOver={(event) => {
            if (!dragged || busy) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setOver(status)
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOver(null)
          }}
          onDrop={(event) => {
            event.preventDefault()
            const project = rows.find((item) => item.id === dragged && item.id === event.dataTransfer.getData('text/plain'))
            if (project) void move(project, status)
            setDragged(null)
            setOver(null)
          }}>
          <h2 id={`lane-${status}`}>{t(`business.projectStatuses.${status}`)} <span>{formatNumber(cards.length, language)}</span></h2>
          {!cards.length ? <p>{t('business.noProjectsHere')}</p> : <ul>
            {cards.map((project) => {
              const title = displayText(project.title, t)
              return <li className="biz-board-card" key={project.id}>
                <span className="biz-grip" draggable={!busy} aria-hidden="true" onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', project.id)
                  event.dataTransfer.effectAllowed = 'move'
                  setDragged(project.id)
                }} onDragEnd={() => { setDragged(null); setOver(null) }}><GripVertical size={16} /></span>
                <RecordLink module="projects" id={project.id}>{title}</RecordLink>
                <p className="biz-subline">{clientName(project.clientId)}</p>
                <Progress value={projectProgress(project, date).percent} />
                <Choices id={`project-status-${project.id}`} values={projectStatuses} labels="projectStatuses" disabled={busy} value={status}
                  aria-label={t('business.changeProjectStatus', { name: title })} onChange={(event) => {
                    const next = projectStatuses.find((option) => option === event.target.value)
                    if (next) void move(project, next, true)
                  }} />
              </li>
            })}
          </ul>}
        </section>
      })}
    </div>
  </>
}

function ProjectForm({ data, date, project, onClose, onSave }: {
  data: BusinessData; date: string; project?: Project; onClose: () => void; onSave: (message: string) => void
}) {
  const { t, i18n: { language } } = useTranslation()
  const initial = project ? projectProgress(project, date) : { status: 'planned' as const, percent: 0 }
  const [status, setStatus] = useState<ProjectStatus>(initial.status)
  const [percent, setPercent] = useState(String(initial.percent))
  const locked = project && [...data.invoices, ...data.transactions].some((item) => item.projectId === project.id)
  return <FormDialog title={t(project ? 'business.edit' : 'business.projects.add')} onClose={onClose} onSave={onSave}
    command={(fields) => {
      const progressValue = Number(percent)
      if (percent === '' || !Number.isInteger(progressValue) || progressValue < 0 || progressValue > 100) formIssue('progress')
      const startDate = dateField(fields, 'startDate', t('business.startDate'))
      const dueDate = dateField(fields, 'dueDate', t('business.deadline'))
      if (dueDate < startDate) formIssue('dateOrder')
      return { type: 'saveProject', id: project?.id, value: {
        title: editedText(requiredField(fields, 'title', t('business.name')), project?.title, t),
        description: readField(fields, 'description'), startDate, dueDate, status, percent: progressValue,
        clientId: requiredField(fields, 'clientId', t('business.client')),
        budget: moneyField(fields, 'budget', t('business.budget'), 0),
      } }
    }}>
    <Field label={t('business.name')} wide><input name="title" maxLength={160} required defaultValue={displayText(project?.title, t)} /></Field>
    <LinkedFields clients={data.clients} projects={data.projects} initial={project} required withProject={false} lockClient={locked} />
    <Field label={t('business.budget')}><input name="budget" inputMode="decimal" maxLength={12} required defaultValue={moneyInput(project?.budget ?? 0, language)} /></Field>
    {locked && <p className="biz-help biz-wide">{t('business.projectLinkedHint')}</p>}
    <Field label={t('business.startDate')}><input type="date" name="startDate" required defaultValue={project?.startDate ?? date} /></Field>
    <Field label={t('business.deadline')}><input type="date" name="dueDate" required defaultValue={project?.dueDate ?? dateAfter(date, 30)} /></Field>
    <Field label={t('business.status')}><Choices values={projectStatuses} labels="projectStatuses" value={status} onChange={(event) => {
      const next = projectStatuses.find((item) => item === event.target.value)
      if (next) { setStatus(next); setPercent(String(percentForStatus(Number(percent), next))) }
    }} /></Field>
    <Field label={t('business.progress')}><input type="number" min={0} max={100} step={1} required value={percent} onChange={(event) => {
      const next = event.target.value
      setPercent(next)
      if (Number(next) === 100) setStatus('completed')
      else if (status === 'completed') setStatus('inProgress')
    }} /></Field>
    <Field label={t('business.description')} wide><textarea name="description" rows={3} maxLength={2000} defaultValue={project?.description} /></Field>
  </FormDialog>
}
