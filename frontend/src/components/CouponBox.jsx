import PropTypes from 'prop-types'
import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'
import { formatInr } from '../utils/orderDisplay'
import { offerText, tidyCode } from '../utils/coupon'
import Icon from './Icons'

// `applied` and `message` are the server's answer for the code the shopper chose.
const CouponBox = ({ applied, message, loading = false, locked = false }) => {
  const { backendUrl, couponCode = '', applyCoupon } = useContext(ShopContext)
  const [text, setText] = useState(couponCode)
  const [offers, setOffers] = useState([])

  useEffect(() => { setText(couponCode) }, [couponCode])
  useEffect(() => {
    let cancelled = false
    axios.get(`${backendUrl}/api/coupon/offers`)
      .then(response => { if (!cancelled) setOffers(response.data.offers || []) })
      .catch(() => { /* the code box works without the list */ })
    return () => { cancelled = true }
  }, [backendUrl])

  const code = tidyCode(text)
  const submit = () => { if (code && !loading) applyCoupon(code) }

  if (applied) {
    return (
      <div className='coupon-box coupon-box--applied' role='status'>
        <Icon name='tag' size={18} />
        <p><strong>{applied.code}</strong> applied. You save {formatInr(applied.discountPaise)}.</p>
        {!locked && <button type='button' onClick={() => applyCoupon('')}>Remove<span className='sr-only'> coupon</span></button>}
      </div>
    )
  }
  if (locked) return null

  return (
    <div className='coupon-box'>
      <label htmlFor='coupon-code'><Icon name='tag' size={18} />Have a coupon code?</label>
      <div className='coupon-box__row'>
        {/* Not a form of its own: it also sits inside the checkout form. */}
        <input id='coupon-code' value={text} maxLength={24} placeholder='Enter code' autoComplete='off' autoCapitalize='characters' spellCheck={false}
          aria-invalid={Boolean(message)} aria-describedby={message ? 'coupon-message' : undefined}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); submit() } }} />
        <button type='button' disabled={!code || loading} onClick={submit}>{loading ? 'Checking…' : 'Apply'}</button>
      </div>
      {message && (
        <p id='coupon-message' role='alert' className='coupon-box__message'>
          {message} <button type='button' onClick={() => applyCoupon('')}>Clear</button>
        </p>
      )}
      {offers.length > 0 && (
        <ul className='coupon-box__offers' aria-label='Available coupons'>
          {offers.map(offer => {
            const { title, terms } = offerText(offer)
            return (
              <li key={offer.code}>
                <p><strong>{offer.code}</strong> {title}{terms && <small>{terms}</small>}</p>
                <button type='button' disabled={loading} onClick={() => applyCoupon(offer.code)}>Apply<span className='sr-only'> {offer.code}</span></button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

CouponBox.propTypes = {
  applied: PropTypes.shape({ code: PropTypes.string.isRequired, discountPaise: PropTypes.number.isRequired }),
  message: PropTypes.string,
  loading: PropTypes.bool,
  locked: PropTypes.bool
}

export default CouponBox
