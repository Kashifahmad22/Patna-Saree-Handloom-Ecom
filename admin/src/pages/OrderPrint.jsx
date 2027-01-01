import { useEffect, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import { buildOrderDocument } from '../utils/orderDocument'

const OrderPrint = ({ token }) => {
  const { orderId } = useParams()
  const [params] = useSearchParams()
  const packing = params.get('type') === 'packing'
  const [doc, setDoc] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    Promise.all([
      axios.post(`${backendUrl}/api/order/list`, { search: orderId, limit: 1 }, { headers: { token } }),
      axios.get(`${backendUrl}/api/storefront/public`)
    ]).then(([list, store]) => {
      if (!current) return
      const order = list.data.orders?.find(item => item._id === orderId)
      if (order) setDoc(buildOrderDocument(order, store.data.settings))
      else setError('Order not found.')
    }).catch(failure => { if (current) setError(failure.response?.data?.message || 'Unable to load this order.') })
    return () => { current = false }
  }, [orderId, token])

  return (
    <div className='admin-page'>
      <div className='no-print'>
        <PageHeader eyebrow='Sales' title={packing ? 'Packing slip' : 'Invoice'} intro='Print it, or choose “Save as PDF” in the print window.'>
          <Link to='/orders' className='admin-button admin-button--ghost'>Back to orders</Link>
          <button type='button' className='admin-button admin-button--primary' disabled={!doc} onClick={() => window.print()}>Print</button>
        </PageHeader>
      </div>
      {error && <p role='alert' className='admin-alert'>{error}</p>}
      {!doc && !error && <p className='admin-empty'>Loading order…</p>}
      {doc && (
        <article className='admin-card print-sheet'>
          <header>
            <address>{doc.seller.map(line => <span key={line}>{line}</span>)}</address>
            <div>
              <h2>{packing ? 'Packing slip' : 'Invoice'}</h2>
              <p>Order {doc.reference}</p>
              <p>{doc.date}</p>
            </div>
          </header>
          <div className='print-sheet__parties'>
            <section>
              <h3>Deliver to</h3>
              <address>{doc.shipTo.map(line => <span key={line}>{line}</span>)}</address>
            </section>
            <section>
              <h3>Payment</h3>
              <p>{doc.payment}</p>
              {doc.courier && <p>{doc.courier}</p>}
            </section>
          </div>
          <table>
            <thead><tr><th scope='col'>Item</th><th scope='col'>SKU</th><th scope='col'>Qty</th>
              {!packing && <><th scope='col'>Price</th><th scope='col'>Amount</th></>}</tr></thead>
            <tbody>
              {doc.lines.map((line, index) => (
                <tr key={`${line.sku}-${index}`}><td>{line.name}</td><td>{line.sku}</td><td>{line.quantity}</td>
                  {!packing && <><td>{line.unit}</td><td>{line.total}</td></>}</tr>
              ))}
            </tbody>
          </table>
          {!packing && (
            <dl>{doc.totals.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          )}
          {!packing && doc.tax && (
            <table>
              <caption>GST included in the total</caption>
              <thead><tr>{doc.tax.columns.map(column => <th key={column} scope='col'>{column}</th>)}</tr></thead>
              <tbody>{doc.tax.rows.map(row => <tr key={`${row[0]}-${row[1]}`}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
            </table>
          )}
          {doc.collect && <p className='print-sheet__collect'>Cash to collect on delivery: {doc.collect}</p>}
        </article>
      )}
    </div>
  )
}

OrderPrint.propTypes = { token: PropTypes.string.isRequired }

export default OrderPrint
