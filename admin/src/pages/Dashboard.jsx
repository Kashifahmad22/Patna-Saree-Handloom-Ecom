import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { backendUrl } from '../App'
import AdminIcon from '../components/AdminIcon'

const RANGES = [7, 30, 90]

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const formatPaise = paise => rupees.format(Math.round((paise || 0) / 100))
const compactPaise = paise => {
  const value = (paise || 0) / 100
  if (value >= 1e7) return `₹${(value / 1e7).toFixed(1)}Cr`
  if (value >= 1e5) return `₹${(value / 1e5).toFixed(1)}L`
  if (value >= 1e3) return `₹${(value / 1e3).toFixed(1)}k`
  return `₹${Math.round(value)}`
}
const shortDate = key => new Date(`${key}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const orderDate = ms => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

const STATUS_TONE = {
  'Order Placed': 'info', Processing: 'info', Packing: 'info', Packed: 'info',
  Shipped: 'progress', 'Out for delivery': 'progress', 'Delivery Failed': 'warning', Delivered: 'success',
  Cancelled: 'muted', 'Return Requested': 'warning', 'Return Approved': 'warning', Returned: 'muted'
}

const PAYMENT_LABEL = {
  cod_pending: 'COD', pending: 'Awaiting payment', authorized: 'Authorised', paid: 'Paid',
  failed: 'Failed', expired: 'Expired', refunded: 'Refunded'
}

const Change = ({ value }) => {
  if (value === null || value === undefined) return <span className='kpi-change kpi-change--flat'>No earlier data</span>
  const tone = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  return (
    <span className={`kpi-change kpi-change--${tone}`}>
      {tone !== 'flat' && <AdminIcon name={tone} size={14} />}
      {Math.abs(value).toFixed(value % 1 === 0 ? 0 : 1)}% <span className='sr-only'>{tone === 'down' ? 'lower' : 'higher'}</span>
      <span className='kpi-change__note'>vs previous period</span>
    </span>
  )
}
Change.propTypes = { value: PropTypes.number }

const KpiCard = ({ icon, label, value, change, hint }) => (
  <article className='admin-card kpi-card'>
    <div className='kpi-card__top'>
      <span className='kpi-card__icon'><AdminIcon name={icon} /></span>
      <p className='kpi-card__label'>{label}</p>
    </div>
    <p className='kpi-card__value'>{value}</p>
    {hint ? <p className='kpi-card__hint'>{hint}</p> : <Change value={change} />}
  </article>
)
KpiCard.propTypes = {
  icon: PropTypes.string.isRequired, label: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired, change: PropTypes.number, hint: PropTypes.string
}

// Revenue area chart with order counts as bars. Pure SVG, scales to its container.
const SalesChart = ({ series }) => {
  const [hover, setHover] = useState(null)
  const width = 720
  const height = 240
  const pad = { top: 16, right: 12, bottom: 28, left: 52 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const maxRevenue = Math.max(1, ...series.map(point => point.revenuePaise))
  const maxOrders = Math.max(1, ...series.map(point => point.orders))
  const step = series.length > 1 ? innerW / (series.length - 1) : innerW
  const x = index => pad.left + (series.length > 1 ? index * step : innerW / 2)
  const y = value => pad.top + innerH - (value / maxRevenue) * innerH
  const line = series.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.revenuePaise).toFixed(1)}`).join(' ')
  const area = series.length ? `${line} L${x(series.length - 1)},${pad.top + innerH} L${x(0)},${pad.top + innerH} Z` : ''
  const ticks = [0, 0.5, 1].map(fraction => fraction * maxRevenue)
  const labelEvery = Math.ceil(series.length / 7)
  const barWidth = Math.max(2, Math.min(14, step * 0.5))
  const active = hover === null ? null : series[hover]
  const totalOrders = series.reduce((sum, point) => sum + point.orders, 0)

  if (!series.length) return <p className='admin-empty'>No sales data yet.</p>

  return (
    <div className='sales-chart'>
      <div className='sales-chart__legend' aria-hidden='true'>
        <span><i className='sales-chart__swatch sales-chart__swatch--revenue' /> Revenue</span>
        <span><i className='sales-chart__swatch sales-chart__swatch--orders' /> Orders</span>
        {active && <span className='sales-chart__readout'>{shortDate(active.date)}: <strong>{formatPaise(active.revenuePaise)}</strong> · {active.orders} order{active.orders === 1 ? '' : 's'}</span>}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role='img'
        aria-label={`Daily revenue and orders over ${series.length} days, ${totalOrders} orders in total`}
        onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id='revenueFill' x1='0' x2='0' y1='0' y2='1'>
            <stop offset='0%' stopColor='#b0144f' stopOpacity='.28' />
            <stop offset='100%' stopColor='#b0144f' stopOpacity='0' />
          </linearGradient>
        </defs>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className='sales-chart__grid' />
            <text x={pad.left - 8} y={y(tick) + 4} textAnchor='end' className='sales-chart__axis'>{compactPaise(tick)}</text>
          </g>
        ))}
        {series.map((point, index) => point.orders > 0 && (
          <rect key={`bar-${point.date}`} className='sales-chart__bar'
            x={x(index) - barWidth / 2} width={barWidth}
            y={pad.top + innerH - (point.orders / maxOrders) * innerH * 0.45}
            height={(point.orders / maxOrders) * innerH * 0.45} rx='2' />
        ))}
        <path d={area} fill='url(#revenueFill)' />
        <path d={line} className='sales-chart__line' />
        {series.map((point, index) => (index % labelEvery === 0 || index === series.length - 1) && (
          <text key={`label-${point.date}`} x={x(index)} y={height - 8} textAnchor='middle' className='sales-chart__axis'>{shortDate(point.date)}</text>
        ))}
        {active && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} className='sales-chart__cursor' />
            <circle cx={x(hover)} cy={y(active.revenuePaise)} r='5' className='sales-chart__dot' />
          </g>
        )}
        {series.map((point, index) => (
          <rect key={`hit-${point.date}`} x={x(index) - step / 2} y={pad.top} width={Math.max(step, 4)} height={innerH}
            fill='transparent' onMouseEnter={() => setHover(index)} />
        ))}
      </svg>
    </div>
  )
}
SalesChart.propTypes = { series: PropTypes.arrayOf(PropTypes.shape({
  date: PropTypes.string, revenuePaise: PropTypes.number, orders: PropTypes.number
})).isRequired }

const Dashboard = ({ token }) => {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async signal => {
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(`${backendUrl}/api/admin/dashboard`, { headers: { token }, params: { days }, signal })
      if (!response.data.success) throw new Error(response.data.message || 'Unable to load the dashboard.')
      setData(response.data)
    } catch (err) {
      if (axios.isCancel(err)) return
      setError(err.response?.data?.message || err.message || 'Unable to load the dashboard.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [token, days])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const statusRows = useMemo(() => {
    const counts = data?.statusCounts || {}
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
    return { total, rows: Object.entries(counts).sort((a, b) => b[1] - a[1]) }
  }, [data])

  if (error && !data) {
    return (
      <div role='alert' className='admin-alert'>
        <p>{error}</p>
        <button type='button' className='admin-button admin-button--ghost' onClick={() => load()}>Try again</button>
      </div>
    )
  }

  const kpis = data?.kpis
  const actions = data?.actions || {}
  const readiness = data?.readiness || []
  const readyCount = readiness.filter(item => item.done).length
  const attention = [
    { key: 'toFulfil', label: 'Orders to pack and ship', count: actions.toFulfil, to: '/orders', icon: 'bag' },
    { key: 'inTransit', label: 'Orders in transit', count: actions.inTransit, to: '/orders', icon: 'truck' },
    { key: 'returns', label: 'Return requests', count: actions.returnRequests, to: '/orders', icon: 'orders', urgent: true },
    { key: 'payments', label: 'Payments to review', count: actions.paymentReviews, to: '/payment-exceptions', icon: 'alert', urgent: true },
    { key: 'reviews', label: 'Reviews awaiting approval', count: actions.pendingReviews, to: '/reviews', icon: 'star' },
    { key: 'lowStock', label: 'Variants running low', count: actions.lowStock, to: '/list', icon: 'box' },
    { key: 'outOfStock', label: 'Variants out of stock', count: actions.outOfStock, to: '/list', icon: 'box', urgent: true }
  ]

  return (
    <div className='admin-page dashboard' aria-busy={loading}>
      <header className='admin-page__header'>
        <div>
          <p className='admin-page__eyebrow'>Overview</p>
          <h1 className='admin-page__title'>Store dashboard</h1>
          <p className='admin-page__intro'>Sales exclude cancelled and failed orders, and are shown net of refunds.</p>
        </div>
        <div className='segmented' role='group' aria-label='Date range'>
          {RANGES.map(range => (
            <button key={range} type='button' aria-pressed={days === range}
              className={days === range ? 'is-active' : ''} onClick={() => setDays(range)}>
              {range} days
            </button>
          ))}
        </div>
      </header>

      {!data ? (
        <div className='dashboard-skeleton' aria-label='Loading dashboard'>
          {Array.from({ length: 4 }, (_, index) => <div key={index} className='admin-card skeleton-block' />)}
        </div>
      ) : (
        <>
          <section className='kpi-grid' aria-label='Key figures'>
            <KpiCard icon='rupee' label='Revenue' value={formatPaise(kpis.revenuePaise)} change={kpis.revenueChange} />
            <KpiCard icon='orders' label='Orders' value={kpis.orders.toLocaleString('en-IN')} change={kpis.ordersChange} />
            <KpiCard icon='bag' label='Average order value' value={formatPaise(kpis.averageOrderPaise)} change={kpis.averageOrderChange} />
            <KpiCard icon='users' label='Pieces sold' value={kpis.unitsSold.toLocaleString('en-IN')}
              hint={`${kpis.buyers} buyer${kpis.buyers === 1 ? '' : 's'} · ${kpis.registeredCustomers} registered customers · ${kpis.subscribers} subscribers`} />
          </section>

          <div className='dashboard-grid'>
            <section className='admin-card dashboard-grid__wide'>
              <div className='admin-card__header'>
                <h2>Sales, last {data.rangeDays} days</h2>
                <Link to='/orders' className='admin-link'>All orders <AdminIcon name='arrowRight' size={14} /></Link>
              </div>
              <SalesChart series={data.series || []} />
            </section>

            <section className='admin-card'>
              <div className='admin-card__header'><h2>Needs attention</h2></div>
              <ul className='attention-list'>
                {attention.map(item => (
                  <li key={item.key}>
                    <Link to={item.to} className={`attention-item ${item.count && item.urgent ? 'attention-item--urgent' : ''}`}>
                      <span className='attention-item__icon'><AdminIcon name={item.icon} size={16} /></span>
                      <span className='attention-item__label'>{item.label}</span>
                      <span className={`attention-item__count ${item.count ? '' : 'is-zero'}`}>{item.count || 0}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className='admin-card dashboard-grid__wide'>
              <div className='admin-card__header'>
                <h2>Recent orders</h2>
                <Link to='/orders' className='admin-link'>Manage orders <AdminIcon name='arrowRight' size={14} /></Link>
              </div>
              {data.recentOrders.length ? (
                <div className='admin-table-wrap'>
                  <table className='admin-table'>
                    <thead>
                      <tr><th scope='col'>Customer</th><th scope='col'>Items</th><th scope='col'>Placed</th><th scope='col'>Payment</th><th scope='col'>Status</th><th scope='col' className='num'>Total</th></tr>
                    </thead>
                    <tbody>
                      {data.recentOrders.map(order => (
                        <tr key={order._id}>
                          <td><strong>{order.customer}</strong><small>#{order._id.slice(-6).toUpperCase()}</small></td>
                          <td>{order.firstItem ? <span className='truncate-cell'>{order.firstItem}</span> : '—'}{order.items > 1 && <small>+{order.items - 1} more</small>}</td>
                          <td>{orderDate(order.date)}</td>
                          <td>{PAYMENT_LABEL[order.paymentStatus] || order.paymentMethod || '—'}</td>
                          <td><span className={`status-pill status-pill--${STATUS_TONE[order.status] || 'info'}`}>{order.status}</span></td>
                          <td className='num'>{formatPaise(order.totalPaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className='admin-empty'>No orders yet. They will appear here as soon as customers check out.</p>}
            </section>

            <section className='admin-card'>
              <div className='admin-card__header'>
                <h2>Launch checklist</h2>
                <span className='admin-badge'>{readyCount}/{readiness.length}</span>
              </div>
              <div className='progress' role='progressbar' aria-valuemin='0' aria-valuemax={readiness.length} aria-valuenow={readyCount}
                aria-label='Launch checklist progress'>
                <span style={{ width: `${readiness.length ? (readyCount / readiness.length) * 100 : 0}%` }} />
              </div>
              <ul className='checklist'>
                {readiness.map(item => {
                  const link = item.link === '/products' ? '/list' : item.link
                  const content = (
                    <>
                      <span className={`checklist__mark ${item.done ? 'is-done' : ''}`}><AdminIcon name={item.done ? 'check' : 'circle'} size={14} /></span>
                      <span>{item.label}</span>
                      <span className='sr-only'>{item.done ? '(done)' : '(to do)'}</span>
                    </>
                  )
                  return (
                    <li key={item.key} className={item.done ? 'is-done' : ''}>
                      {link && !item.done ? <Link to={link}>{content}</Link> : <span className='checklist__static'>{content}</span>}
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className='admin-card'>
              <div className='admin-card__header'>
                <h2>Best sellers</h2>
                <span className='admin-card__meta'>{data.rangeDays} days</span>
              </div>
              {data.topProducts.length ? (
                <ol className='rank-list'>
                  {data.topProducts.map((product, index) => (
                    <li key={product.productId}>
                      <span className='rank-list__index'>{index + 1}</span>
                      {product.image ? <img src={product.image} alt='' /> : <span className='rank-list__placeholder' />}
                      <span className='rank-list__name'>{product.name}<small>{product.units} sold</small></span>
                      <strong>{compactPaise(product.revenuePaise)}</strong>
                    </li>
                  ))}
                </ol>
              ) : <p className='admin-empty'>No sales in this period yet.</p>}
            </section>

            <section className='admin-card'>
              <div className='admin-card__header'>
                <h2>Low stock</h2>
                <Link to='/list' className='admin-link'>Products <AdminIcon name='arrowRight' size={14} /></Link>
              </div>
              {data.lowStock.length ? (
                <ul className='rank-list'>
                  {data.lowStock.map(item => (
                    <li key={`${item.productId}-${item.sku}`}>
                      {item.image ? <img src={item.image} alt='' /> : <span className='rank-list__placeholder' />}
                      <span className='rank-list__name'>{item.name}<small>{item.sku}</small></span>
                      <span className={`status-pill status-pill--${item.available === 0 ? 'danger' : 'warning'}`}>
                        {item.available === 0 ? 'Out of stock' : `${item.available} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className='admin-empty'>Every published variant has healthy stock.</p>}
            </section>

            <section className='admin-card'>
              <div className='admin-card__header'><h2>Orders by status</h2><span className='admin-card__meta'>{data.rangeDays} days</span></div>
              {statusRows.total ? (
                <ul className='status-bars'>
                  {statusRows.rows.map(([status, count]) => (
                    <li key={status}>
                      <span className='status-bars__label'>{status}</span>
                      <span className='status-bars__track'><span className={`status-bars__fill status-bars__fill--${STATUS_TONE[status] || 'info'}`} style={{ width: `${(count / statusRows.total) * 100}%` }} /></span>
                      <span className='status-bars__count'>{count}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className='admin-empty'>No orders in this period.</p>}
              <div className='catalogue-counts'>
                <Link to='/list?status=published'><strong>{data.products.published}</strong> published</Link>
                <Link to='/list?status=draft'><strong>{data.products.draft}</strong> drafts</Link>
                <Link to='/list?status=archived'><strong>{data.products.archived}</strong> archived</Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

Dashboard.propTypes = {
  token: PropTypes.string.isRequired
}

export default Dashboard
