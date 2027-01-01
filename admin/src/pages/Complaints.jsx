import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import AdminIcon from '../components/AdminIcon'

const TABS = [
  { value: 'received', label: 'New' },
  { value: 'in_progress', label: 'Being looked into' },
  { value: 'resolved', label: 'Resolved' }
]
const OVERDUE = { reply: 'Reply overdue (48 hours)', resolve: 'Overdue (one month)' }

const formatDate = value => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

const ComplaintCard = ({ complaint, token, onChanged }) => {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const open = complaint.status !== 'resolved'

  const send = async status => {
    if (busy) return
    setBusy(true)
    try {
      const response = await axios.patch(`${backendUrl}/api/admin/complaints/${complaint._id}`, { status, reply }, { headers: { token } })
      if (!response.data.success) throw new Error(response.data.message)
      if (response.data.emailed) toast.success('Reply saved and emailed to the customer.')
      else toast.warning('Reply saved, but the email could not be sent. Please call the customer.')
      setReply('')
      await onChanged()
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to save the reply.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className='admin-card grid gap-3'>
      <div className='admin-card__header'>
        <h2>{complaint.ticket}</h2>
        {complaint.overdue && <span className='admin-badge'>{OVERDUE[complaint.overdue]}</span>}
      </div>
      <p>
        <strong>{complaint.name}</strong> · <a className='underline' href={`mailto:${complaint.email}`}>{complaint.email}</a>
        {complaint.phone && <> · <a className='underline' href={`tel:${complaint.phone}`}>{complaint.phone}</a></>}
      </p>
      <p>{complaint.topic}{complaint.orderReference && ` · Order ${complaint.orderReference}`} · Received {formatDate(complaint.createdAt)}</p>
      <p className='whitespace-pre-line [overflow-wrap:anywhere]'>{complaint.message}</p>
      {!complaint.copyEmailed && <p className='text-sm text-gray-600'>The customer&apos;s emailed copy could not be sent.</p>}
      {complaint.updates.map(update => (
        <p key={update.at} className='whitespace-pre-line text-sm text-gray-600'><strong>{formatDate(update.at)}, {update.statusLabel}:</strong> {update.reply}</p>
      ))}
      {open && (
        <>
          <p className='text-sm text-gray-600'>
            {complaint.status === 'received' && `Reply by ${formatDate(complaint.acknowledgeBy)}. `}Resolve by {formatDate(complaint.resolveBy)}.
          </p>
          <label className='admin-field'>Reply to the customer
            <textarea rows='3' maxLength='2000' value={reply} onChange={event => setReply(event.target.value)} className='px-3 py-2' />
          </label>
          <div className='flex flex-wrap gap-2'>
            <button type='button' className='admin-button admin-button--ghost' disabled={busy || reply.trim().length < 5} onClick={() => send('in_progress')}>Send reply, keep open</button>
            <button type='button' className='admin-button admin-button--primary' disabled={busy || reply.trim().length < 5} onClick={() => send('resolved')}>Send reply and resolve</button>
          </div>
        </>
      )}
    </section>
  )
}

ComplaintCard.propTypes = {
  complaint: PropTypes.object.isRequired,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

const Complaints = ({ token }) => {
  const [status, setStatus] = useState('received')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({})
  const [pagination, setPagination] = useState({ page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async signal => {
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(`${backendUrl}/api/admin/complaints`, { headers: { token }, params: { status, page }, signal })
      if (!response.data.success) throw new Error(response.data.message)
      setRows(response.data.complaints)
      setCounts(response.data.counts || {})
      setPagination(response.data.pagination)
    } catch (err) {
      if (axios.isCancel(err)) return
      setError(err.response?.data?.message || err.message || 'Unable to load complaints.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [token, status, page])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <div className='admin-page'>
      <PageHeader eyebrow='Sales' title='Complaints' intro='By law: reply within 48 hours and resolve within one month. Every reply is emailed to the customer.' />
      <div className='admin-tabs' role='tablist' aria-label='Complaint status'>
        {TABS.map(tab => (
          <button key={tab.value} type='button' role='tab' aria-selected={status === tab.value}
            className={status === tab.value ? 'is-active' : ''} onClick={() => { setStatus(tab.value); setPage(1); setRows([]) }}>
            {tab.label} <span className='admin-badge'>{counts[tab.value] || 0}</span>
          </button>
        ))}
      </div>

      {error ? (
        <div role='alert' className='admin-alert'><p>{error}</p>
          <button type='button' className='admin-button admin-button--ghost' onClick={() => load()}>Try again</button></div>
      ) : loading && !rows.length ? (
        <p className='admin-empty'>Loading complaints…</p>
      ) : rows.length ? (
        rows.map(row => <ComplaintCard key={row._id} complaint={row} token={token} onChanged={() => load()} />)
      ) : (
        <section className='admin-card'>
          <div className='admin-empty admin-empty--large'><AdminIcon name='check' size={28} /><p>No complaints here.</p></div>
        </section>
      )}

      {pagination.pages > 1 && (
        <nav className='admin-pagination' aria-label='Complaint pages'>
          <button type='button' className='admin-button admin-button--ghost' disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {pagination.page} of {pagination.pages}</span>
          <button type='button' className='admin-button admin-button--ghost' disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  )
}

Complaints.propTypes = { token: PropTypes.string.isRequired }

export default Complaints
