import PropTypes from 'prop-types'
import Icon from './Icons'
import { useSale } from '../hooks/useSale'
import { formatSaleEnd, formatTimeLeft } from '../utils/sale'

const rupees = value => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// The product page price while a store-wide sale is on. `priorPrice` is the lowest price of the 30 days before the
// sale, so every saving is measured against it. The MRP is shown for information and never used for a discount.
const SalePrice = ({ price, regularPrice, priorPrice, mrp }) => {
  const sale = useSale()
  const reduced = Number.isFinite(priorPrice) && priorPrice > price
  const offer = sale && priorPrice === regularPrice
    ? `Extra ${sale.discount} off`
    : `${Math.round((priorPrice - price) / priorPrice * 100)}% off`

  return (
    <div className='sale-price'>
      <div className='sale-price__body'>
        <div className='sale-price__row'>
          <p className='sale-price__amount'>
            <span className='sr-only'>Sale price </span>
            <span className='sale-price__now'>{rupees(price)}</span>
            {reduced && <><span className='sr-only'> Earlier price </span><s>{rupees(priorPrice)}</s></>}
          </p>
          <span className='sale-price__offer'><Icon name='bolt' size={14} filled />{reduced ? offer : 'Sale price'}</span>
        </div>
        <div className='sale-price__row sale-price__row--small'>
          {Number.isFinite(mrp) && mrp > price && <span className='sale-price__mrp'>MRP {rupees(mrp)}</span>}
          {reduced && <span className='sale-price__save'>You save {rupees(priorPrice - price)}</span>}
        </div>
        <p className='sale-price__note'>Inclusive of all taxes</p>
      </div>
      <p className='sale-price__ends'>
        <Icon name='stopwatch' size={18} />
        {sale
          ? <>
              <span className='sr-only'>{sale.name} ends on {formatSaleEnd(sale.endsAt)}</span>
              <span aria-hidden='true'>Ends in <strong>{formatTimeLeft(sale.msLeft)}</strong></span>
            </>
          : 'The sale has ended. Updating the price…'}
      </p>
    </div>
  )
}

SalePrice.propTypes = {
  price: PropTypes.number.isRequired,
  regularPrice: PropTypes.number.isRequired,
  priorPrice: PropTypes.number,
  mrp: PropTypes.number
}

export default SalePrice
