import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import { blankCoupon, couponRequest, couponResult, couponRules, couponStatus, formFromCoupon, randomCode } from '../utils/coupons'

const formatDate = value => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const STATUS = { on: 'On', off: 'Off', scheduled: 'Scheduled', expired: 'Expired', used: 'Fully used' }

const Coupons = ({ token }) => {
  const [coupons, setCoupons] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankCoupon)
  const [editing, setEditing] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const formRef = useRef(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await axios.get(`${backendUrl}/api/admin/coupons`, { headers: { token } })
      setCoupons(response.data.coupons)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load coupons.')
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const set = (key, value) => { setFormError(''); setForm(current => ({ ...current, [key]: value })) }
  const openForm = (values, id = null) => {
    setForm(values)
    setEditing(id)
    setFormError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const send = async (method, path, data, done, onError = toast.error) => {
    if (busy) return false
    setBusy(true)
    try {
      await axios({ method, url: `${backendUrl}/api/admin/coupons${path}`, data, headers: { token } })
      toast.success(done)
      await load()
      return true
    } catch (err) {
      onError(err.response?.data?.message || 'Something went wrong. Please try again.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async event => {
    event.preventDefault()
    const { body, error: problem } = couponRequest(form)
    if (problem) return setFormError(problem)
    const saved = await send(editing ? 'put' : 'post', editing ? `/${editing}` : '', body, editing ? 'Coupon saved.' : `Coupon ${body.code} is ready.`, setFormError)
    if (saved) { setForm(blankCoupon()); setEditing(null) }
    return undefined
  }

  const remove = async coupon => {
    if (!window.confirm(`Delete the coupon ${coupon.code}?`)) return
    if (await send('delete', `/${coupon._id}`, undefined, 'Coupon deleted.') && editing === coupon._id) { setForm(blankCoupon()); setEditing(null) }
  }
  const copy = async code => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`${code} copied.`)
    } catch {
      toast.info(`Copy this code: ${code}`)
    }
  }

  const number = (key, label, placeholder) => (
    <label className='admin-field'>{label}
      <input value={form[key]} inputMode='numeric' maxLength={7} placeholder={placeholder} onChange={event => set(key, event.target.value)} />
    </label>
  )
  const check = (key, label) => (
    <label className='coupon-form__check'>
      <input type='checkbox' checked={form[key]} onChange={event => set(key, event.target.checked)} /><span>{label}</span>
    </label>
  )

  return (
    <div className='admin-page'>
      <PageHeader eyebrow='Marketing' title='Coupons'
        intro='Codes that give an extra discount. Customers type them in the cart or at checkout. Share a private code yourself, or show it to everyone in the cart.' />

      <form ref={formRef} className='admin-card sale-form' onSubmit={submit} noValidate>
        <div className='admin-card__header'><h2>{editing ? `Edit ${form.code}` : 'New coupon'}</h2></div>
        <div className='sale-form__pair'>
          <div className='coupon-form__code'>
            <label className='admin-field'>Code
              <input value={form.code} maxLength={20} disabled={Boolean(editing)} placeholder='WELCOME10' autoComplete='off' spellCheck={false}
                onChange={event => set('code', event.target.value.toUpperCase())} />
            </label>
            {!editing && <button type='button' className='admin-button admin-button--ghost' onClick={() => set('code', randomCode())}>Make a code</button>}
          </div>
          <label className='admin-field'>Note for your team (customers never see it)
            <input value={form.note} maxLength={80} placeholder='Instagram campaign' onChange={event => set('note', event.target.value)} />
          </label>
        </div>
        <div className='sale-form__pair'>
          <label className='admin-field'>Discount type
            <select value={form.discountType} onChange={event => set('discountType', event.target.value)}>
              <option value='percent'>Percentage (%)</option>
              <option value='flat'>Flat amount (₹ off the order)</option>
            </select>
          </label>
          {number('discountValue', form.discountType === 'percent' ? 'Percentage off' : 'Rupees off the order', form.discountType === 'percent' ? '10' : '200')}
          {form.discountType === 'percent' && number('maxDiscount', 'Maximum discount (₹)', 'No maximum')}
          {number('minOrder', 'Minimum order (₹)', form.discountType === 'flat' ? '999' : 'No minimum')}
        </div>
        <div className='sale-form__pair'>
          {number('usageLimit', 'Total uses, all customers', 'No limit')}
          {number('perCustomerLimit', 'Uses for each customer', 'No limit')}
        </div>
        <div className='sale-form__pair'>
          <label className='admin-field'>Starts
            <select value={form.startsNow ? 'now' : 'later'} onChange={event => set('startsNow', event.target.value === 'now')}>
              <option value='now'>Now</option>
              <option value='later'>On a date</option>
            </select>
          </label>
          {!form.startsNow && (
            <label className='admin-field'>Start date and time (IST)
              <input type='datetime-local' value={form.startsAt} onChange={event => set('startsAt', event.target.value)} />
            </label>
          )}
          <label className='admin-field'>End date and time (IST), or leave empty
            <input type='datetime-local' value={form.endsAt} onChange={event => set('endsAt', event.target.value)} />
          </label>
        </div>
        <div className='coupon-form__checks'>
          {check('listed', 'Show this coupon to everyone in the cart and at checkout')}
          {check('firstOrderOnly', "Only for a customer's first order")}
          {check('allowWithSale', 'Can also be used while a sale is running')}
        </div>
        {formError && <p role='alert' className='sale-form__error'>{formError}</p>}
        <div className='sale-form__actions'>
          <button type='submit' className='admin-button admin-button--primary' disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create coupon'}</button>
          {editing && <button type='button' className='admin-button admin-button--ghost' onClick={() => openForm(blankCoupon())}>Cancel</button>}
        </div>
        <p className='admin-page__intro'>A customer can use one coupon per order. It comes off the items first; the online payment discount and the cash advance are worked out on what is left. A cancelled or unpaid order gives the use back.</p>
      </form>

      <section className='admin-card'>
        <div className='admin-card__header'><h2>Your coupons</h2></div>
        {error ? (
          <div role='alert' className='admin-alert'><p>{error}</p>
            <button type='button' className='admin-button admin-button--ghost' onClick={load}>Try again</button></div>
        ) : !coupons ? <p className='admin-empty'>Loading coupons…</p>
          : coupons.length === 0 ? <p className='admin-empty'>No coupons yet. Your first one will appear here.</p>
            : (
              <ul className='sale-list'>
                {coupons.map(coupon => {
                  const status = couponStatus(coupon)
                  return (
                    <li key={coupon._id}>
                      <div>
                        <p><strong className='coupon-list__code'>{coupon.code}</strong> <span className={`admin-badge coupon-list__status--${status}`}>{STATUS[status]}</span></p>
                        {coupon.note && <p className='sale-list__meta'>{coupon.note}</p>}
                        <p className='sale-list__meta'>{couponRules(coupon)}</p>
                        <p className='sale-list__meta'>{formatDate(coupon.startsAt)} {coupon.endsAt ? `to ${formatDate(coupon.endsAt)}` : 'onwards, no end date'}</p>
                        <p className='coupon-list__result'>{couponResult(coupon)}</p>
                      </div>
                      <div className='sale-list__actions'>
                        <button type='button' className='admin-button admin-button--ghost admin-button--small' onClick={() => copy(coupon.code)}>Copy code</button>
                        <button type='button' className='admin-button admin-button--ghost admin-button--small' disabled={busy} onClick={() => openForm(formFromCoupon(coupon), coupon._id)}>Edit</button>
                        <button type='button' className='admin-button admin-button--ghost admin-button--small' disabled={busy}
                          onClick={() => send('patch', `/${coupon._id}`, { active: !coupon.active }, coupon.active ? 'Coupon turned off.' : 'Coupon turned on.')}>{coupon.active ? 'Turn off' : 'Turn on'}</button>
                        {coupon.uses === 0 && <button type='button' className='admin-button admin-button--danger admin-button--small' disabled={busy} onClick={() => remove(coupon)}>Delete</button>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
      </section>
    </div>
  )
}

Coupons.propTypes = {
  token: PropTypes.string.isRequired
}

export default Coupons
