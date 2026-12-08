import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../App'
import AdminIcon from '../components/AdminIcon'

const TABS = [
  { value: 'subscribed', label: 'Subscribed' },
  { value: 'unsubscribed', label: 'Unsubscribed' }
]

const formatDate = value => value
  ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  : '—'

const Subscribers = ({ token }) => {
  const [status, setStatus] = useState('subscribed')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({})
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async signal => {
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(`${backendUrl}/api/admin/subscribers`, {
        headers: { token }, params: { status, page, limit: 25 }, signal
      })
      if (!response.data.success) throw new Error(response.data.message || 'Unable to load subscribers.')
      setRows(response.data.subscribers)
      setCounts(response.data.counts || {})
      setPagination(response.data.pagination)
    } catch (err) {
      if (axios.isCancel(err)) return
      setError(err.response?.data?.message || err.message || 'Unable to load subscribers.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [token, status, page])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const changeStatus = async (row, next) => {
    if (busyId) return
    setBusyId(row._id)
    try {
      const response = await axios.patch(`${backendUrl}/api/admin/subscribers/${row._id}`, { status: next }, { headers: { token } })
      if (!response.data.success) throw new Error(response.data.message || 'Unable to update the subscriber.')
      toast.success(next === 'unsubscribed' ? `${row.email} unsubscribed.` : `${row.email} resubscribed.`)
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Unable to update the subscriber.')
    } finally {
      setBusyId('')
    }
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      const response = await axios.get(`${backendUrl}/api/admin/subscribers`, {
        headers: { token }, params: { status, format: 'csv' }, responseType: 'blob'
      })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `psh-subscribers-${status}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err.message || 'Unable to export subscribers.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className='admin-page'>
      <header className='admin-page__header'>
        <div>
          <p className='admin-page__eyebrow'>Marketing</p>
          <h1 className='admin-page__title'>Newsletter subscribers</h1>
          <p className='admin-page__intro'>People who ticked the consent box in the storefront footer. Only email people on the Subscribed list.</p>
        </div>
        <button type='button' className='admin-button admin-button--primary' onClick={exportCsv} disabled={exporting || !pagination.total}>
          <AdminIcon name='download' size={16} /> {exporting ? 'Preparing…' : 'Export CSV'}
        </button>
      </header>

      <section className='admin-card'>
        <div className='admin-tabs' role='tablist' aria-label='Subscriber status'>
          {TABS.map(tab => (
            <button key={tab.value} type='button' role='tab' aria-selected={status === tab.value}
              className={status === tab.value ? 'is-active' : ''}
              onClick={() => { setStatus(tab.value); setPage(1) }}>
              {tab.label} <span className='admin-badge'>{counts[tab.value] || 0}</span>
            </button>
          ))}
        </div>

        {error ? (
          <div role='alert' className='admin-alert'><p>{error}</p>
            <button type='button' className='admin-button admin-button--ghost' onClick={() => load()}>Try again</button></div>
        ) : loading && !rows.length ? (
          <p className='admin-empty'>Loading subscribers…</p>
        ) : rows.length ? (
          <div className='admin-table-wrap'>
            <table className='admin-table'>
              <thead><tr><th scope='col'>Email</th><th scope='col'>Signed up from</th><th scope='col'>Consent given</th><th scope='col' className='num'>Action</th></tr></thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row._id}>
                    <td><strong>{row.email}</strong></td>
                    <td>{row.source || 'footer'}</td>
                    <td>{formatDate(row.consentAt)}</td>
                    <td className='num'>
                      <button type='button' className='admin-button admin-button--ghost admin-button--small' disabled={busyId === row._id}
                        onClick={() => changeStatus(row, row.status === 'subscribed' ? 'unsubscribed' : 'subscribed')}>
                        {row.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className='admin-empty admin-empty--large'>
            <AdminIcon name='mail' size={28} />
            <p>{status === 'subscribed' ? 'No subscribers yet. The sign-up form is in the storefront footer.' : 'Nobody has unsubscribed.'}</p>
          </div>
        )}

        {pagination.pages > 1 && (
          <nav className='admin-pagination' aria-label='Subscriber pages'>
            <button type='button' className='admin-button admin-button--ghost' disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {pagination.page} of {pagination.pages}</span>
            <button type='button' className='admin-button admin-button--ghost' disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </section>
    </div>
  )
}

Subscribers.propTypes = {
  token: PropTypes.string.isRequired
}

export default Subscribers
