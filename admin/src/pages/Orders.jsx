import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { useSearchParams } from 'react-router-dom'
import { backendUrl } from '../config'
import OrderCard from '../components/OrderCard'
import PageHeader from '../components/PageHeader'
import FilterFold from '../components/FilterFold'
import { buildOrderListRequest } from '../utils/orderRequests'
import { FULFILMENT_STATUSES, PAYMENT_LABEL } from '../utils/orderStatus'

const SEARCH_DELAY_MS = 350

const Orders = ({ token }) => {
  // Filters live in the address, so the dashboard can link to a view and the browser's back button works.
  const [params, setParams] = useSearchParams()
  const filters = {
    search: params.get('search') || '', status: params.get('status') || 'all',
    paymentStatus: params.get('payment') || 'all', attention: params.get('attention') || ''
  }
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1)
  const request = JSON.stringify(buildOrderListRequest(filters, page))
  const [searchText, setSearchText] = useState(filters.search)
  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const latest = useRef(0)

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    try {
      const response = await axios.post(`${backendUrl}/api/order/list`, JSON.parse(request), { headers: { token } })
      if (id !== latest.current) return
      if (!response.data.success) throw new Error(response.data.message)
      setOrders(response.data.orders)
      setPagination(response.data.pagination)
      setError('')
    } catch (failure) {
      if (id === latest.current) setError(failure.response?.data?.message || failure.message || 'Unable to load orders.')
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [token, request])

  useEffect(() => { load() }, [load])

  const update = useCallback((key, value) => setParams(current => {
    const next = new URLSearchParams(current)
    if (value && value !== 'all') next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    return next
  }, { replace: key === 'search' }), [setParams])

  useEffect(() => {
    if (searchText.trim() === filters.search) return undefined
    const timer = setTimeout(() => update('search', searchText.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [searchText, filters.search, update])

  const goTo = next => { update('page', next > 1 ? String(next) : ''); window.scrollTo(0, 0) }
  const clear = () => { setSearchText(''); setParams({}) }
  const filtered = [...params.keys()].some(key => key !== 'page')

  return (
    <div className='admin-page' aria-busy={loading}>
      <PageHeader eyebrow='Sales' title='Orders' intro='Newest first. Search, pack, ship, print and refund from here.' />

      <section className='admin-card order-filters' aria-label='Find orders'>
        <label className='admin-field order-filters__search'>Search
          <input type='search' value={searchText} maxLength={80} onChange={event => setSearchText(event.target.value)}
            placeholder='Order number, name, phone, email, SKU or tracking number' />
        </label>
        <FilterFold>
        <label className='admin-field'>Order status
          <select value={filters.status} onChange={event => update('status', event.target.value)}>
            <option value='all'>All</option>
            {FULFILMENT_STATUSES.map(status => <option value={status} key={status}>{status}</option>)}
          </select>
        </label>
        <label className='admin-field'>Payment
          <select value={filters.paymentStatus} onChange={event => update('payment', event.target.value)}>
            <option value='all'>All</option>
            {Object.entries(PAYMENT_LABEL).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label className='admin-field'>Requests
          <select value={filters.attention} onChange={event => update('attention', event.target.value)}>
            <option value=''>All</option>
            <option value='cancellation'>Cancellation requested</option>
            <option value='refund'>Refund due</option>
          </select>
        </label>
        </FilterFold>
        <p className='order-filters__count' role='status'>
          {loading ? 'Loading…' : `${pagination.total} order${pagination.total === 1 ? '' : 's'}`}
          {filtered && <button type='button' className='admin-link' onClick={clear}>Clear filters</button>}
        </p>
      </section>

      {error && (
        <div role='alert' className='admin-alert'><p>{error}</p>
          <button type='button' className='admin-button admin-button--ghost' onClick={load}>Try again</button></div>
      )}
      {!loading && !error && orders.length === 0 && (
        <p className='admin-card admin-empty'>{filtered ? 'No orders match this search.' : 'No orders yet. They appear here as soon as customers check out.'}</p>
      )}
      {!error && orders.map(order => <OrderCard key={order._id} order={order} token={token} onChanged={load} />)}

      {!error && pagination.pages > 1 && (
        <nav className='admin-pagination' aria-label='Order pages'>
          <button type='button' className='admin-button admin-button--ghost' disabled={page <= 1 || loading} onClick={() => goTo(page - 1)}>Previous</button>
          <span>Page {pagination.page} of {pagination.pages}</span>
          <button type='button' className='admin-button admin-button--ghost' disabled={page >= pagination.pages || loading} onClick={() => goTo(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  )
}

Orders.propTypes = {
  token: PropTypes.string.isRequired
}

export default Orders
