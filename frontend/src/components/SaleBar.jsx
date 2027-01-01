import { Link } from 'react-router-dom'
import Icon from './Icons'
import { useSale } from '../hooks/useSale'
import { formatSaleEnd, formatTimeLeft, saleHeadline } from '../utils/sale'

// Replaces the announcement bar while a sale is live, at the same height, so nothing below it moves.
const SaleBar = () => {
  const sale = useSale()
  // The seconds between the end and the refreshed page: keep the height.
  if (!sale) return <div className='announcement-bar-placeholder' aria-hidden='true' />
  return (
    <div className='sale-bar'>
      <Link to='/collection' className='sale-bar__link'>
        <span className='sale-bar__name'><Icon name='bolt' size={14} filled /><span>{saleHeadline(sale)}</span></span>
        {' '}
        <span className='sale-bar__detail'>
          Extra {sale.discount} off
          <span className='sr-only'>, ends on {formatSaleEnd(sale.endsAt)}</span>
          <span aria-hidden='true'> · Ends in <strong>{formatTimeLeft(sale.msLeft)}</strong></span>
        </span>
      </Link>
    </div>
  )
}

export default SaleBar
