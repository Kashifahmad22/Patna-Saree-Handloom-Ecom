import PropTypes from 'prop-types'
import {
  addressLines, formatInr, hasAdvance, isBalanceDue, orderLines, orderTotals, paymentMethodLabel, paymentStatusLabel, refundLabel
} from '../utils/orderDisplay'

// Customer-facing items, totals, payment and delivery address, shared by the Orders page and the confirmation page.
const OrderDetails = ({ order, showStatus = true, fulfilment = '' }) => {
  const lines = orderLines(order)
  const totals = orderTotals(order)
  const address = addressLines(order.address)
  const payment = paymentStatusLabel(order)
  const method = paymentMethodLabel(order)
  const refund = refundLabel(order)

  return (
    <div className='order-details'>
      {lines.map((item, index) => (
        <article key={`${item.variantId || item.sku || item.name}-${index}`} className='order-line'>
          {item.image?.[0]
            ? <img src={item.image[0]} alt={item.name || 'Ordered product'} />
            : <div className='order-line__image-placeholder' role='img' aria-label='Product image unavailable' />}
          <div className='order-line__details'>
            <h3>{item.name}</h3>
            {item.size && <p>Size: {item.size}</p>}
            <p>
              {item.quantity !== null ? `Qty ${item.quantity}` : ''}
              {item.unitPaise !== null && <> <span>·</span> {formatInr(item.unitPaise)} each</>}
            </p>
            {item.sku && <p>SKU: {item.sku}</p>}
          </div>
          <div className='order-line__status'>
            {item.lineTotalPaise !== null && <strong>{formatInr(item.lineTotalPaise)}</strong>}
          </div>
        </article>
      ))}

      <dl className='order-totals'>
        {totals.subtotalPaise !== null && <><dt>Subtotal</dt><dd>{formatInr(totals.subtotalPaise)}</dd></>}
        {totals.shippingPaise !== null && (
          <><dt>Shipping</dt><dd>{totals.shippingPaise === 0 ? 'Free' : formatInr(totals.shippingPaise)}</dd></>
        )}
        {order.couponDiscountPaise > 0 && <><dt className='order-totals__saving'>Coupon {order.couponCode}</dt><dd className='order-totals__saving'>-{formatInr(order.couponDiscountPaise)}</dd></>}
        {order.onlineDiscountPaise > 0 && <><dt className='order-totals__saving'>Online payment discount</dt><dd className='order-totals__saving'>-{formatInr(order.onlineDiscountPaise)}</dd></>}
        {totals.totalPaise !== null && <><dt className='order-totals__total'>Order total</dt><dd className='order-totals__total'>{formatInr(totals.totalPaise)}</dd></>}
        {Number.isFinite(order.taxPaise) && <><dt>Includes GST of</dt><dd>{formatInr(order.taxPaise)}</dd></>}
        {hasAdvance(order) && order.advancePaid && <><dt>Advance paid</dt><dd>{formatInr(order.codAdvancePaise)}</dd></>}
        {isBalanceDue(order) && <><dt className='order-totals__total'>To pay on delivery</dt><dd className='order-totals__total'>{formatInr(order.balancePaise)}</dd></>}
      </dl>

      <div className='order-meta'>
        {(method || payment) && (
          <div>
            <h3>Payment</h3>
            {method && <p>{method}</p>}
            {payment && <p>{payment}</p>}
            {order.fulfillmentHold && order.paymentIssue !== 'uncollected' && <p className='font-medium text-amber-800'>Payment received; order review is in progress.</p>}
          </div>
        )}
        {refund && (
          <div>
            <h3>Refund</h3>
            <p>{refund}</p>
          </div>
        )}
        {showStatus && (fulfilment || order.status) && (
          <div>
            <h3>Order status</h3>
            <p>{fulfilment || order.status}</p>
          </div>
        )}
        {address.length > 0 && (
          <div>
            <h3>Delivery address</h3>
            <address>{address.map((line, index) => <span key={index}>{line}<br /></span>)}</address>
          </div>
        )}
      </div>
    </div>
  )
}

OrderDetails.propTypes = {
  order: PropTypes.shape({
    address: PropTypes.object,
    status: PropTypes.string,
    onlineDiscountPaise: PropTypes.number,
    couponCode: PropTypes.string,
    couponDiscountPaise: PropTypes.number,
    taxPaise: PropTypes.number,
    advancePaid: PropTypes.bool,
    codAdvancePaise: PropTypes.number,
    balancePaise: PropTypes.number,
    fulfillmentHold: PropTypes.bool,
    paymentIssue: PropTypes.string
  }).isRequired,
  showStatus: PropTypes.bool,
  fulfilment: PropTypes.string
}

export default OrderDetails
