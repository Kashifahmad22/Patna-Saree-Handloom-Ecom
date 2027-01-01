import { Link } from 'react-router-dom'
import Icon from './Icons'
import { useSale } from '../hooks/useSale'
import { formatSaleEnd, saleHeadline, splitTimeLeft } from '../utils/sale'

const SaleBanner = () => {
  const sale = useSale()
  if (!sale) return null
  return (
    <section className='sale-banner' aria-labelledby='sale-banner-heading'>
      <div className='sale-banner__copy'>
        <h2 id='sale-banner-heading'>{saleHeadline(sale)}</h2>
        <p>Extra {sale.discount} off our selling prices until {formatSaleEnd(sale.endsAt)}.</p>
      </div>
      <dl className='sale-banner__clock' aria-hidden='true'>
        {Object.entries(splitTimeLeft(sale.msLeft)).map(([unit, value]) => (
          <div key={unit}><dd>{String(value).padStart(2, '0')}</dd><dt>{unit}</dt></div>
        ))}
      </dl>
      <Link to='/collection' className='sale-banner__cta'>Shop the sale<Icon name='arrowRight' size={16} strokeWidth={2} /></Link>
    </section>
  )
}

export default SaleBanner
