import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import { SALE_NAMES, blankSale, discountText, formFromSale, reusedSale, saleEffect, saleRequest } from '../utils/sales'

const formatDate = value => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const STATUS = { live: 'Live now', scheduled: 'Scheduled', ended: 'Ended' }

const Sales = ({ token }) => {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blankSale)
  const [editing, setEditing] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const formRef = useRef(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await axios.get(`${backendUrl}/api/admin/sales`, { headers: { token } })
      setData(response.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load sales.')
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const set = (key, value) => { setFormError(''); setForm(current => ({ ...current, [key]: value })) }
  const openForm = (values, id = null) => {
    setForm(values)
    setEditing(id)
    setFormError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    formRef.current?.querySelector('input')?.focus({ preventScroll: true })
  }

  const send = async (method, path, body, done) => {
    if (busy) return false
    setBusy(true)
    try {
      await axios({ method, url: `${backendUrl}/api/admin/sales${path}`, data: body, headers: { token } })
      toast.success(done)
      await load()
      return true
    } catch (err) {
      const message = err.response?.data?.message || 'Something went wrong. Please try again.'
      if (body) setFormError(message)
      else toast.error(message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async event => {
    event.preventDefault()
    const { body, error: problem } = saleRequest(form)
    if (problem) return setFormError(problem)
    if (!body.startsAt && !window.confirm(`Start "${body.name}" now for every product? It cannot be edited while it is live, but you can end it at any time.`)) return undefined
    const saved = await send(editing ? 'put' : 'post', editing ? `/${editing}` : '', body, body.startsAt ? 'Sale scheduled.' : 'The sale is live.')
    if (saved) { setForm(blankSale()); setEditing(null) }
    return undefined
  }

  const end = sale => {
    if (window.confirm(`End "${sale.name}" now? Every product goes back to its normal price.`)) send('post', `/${sale._id}/end`, undefined, 'The sale has ended.')
  }
  const remove = async sale => {
    if (!window.confirm(`Delete "${sale.name}"? It has not started yet.`)) return
    if (await send('delete', `/${sale._id}`, undefined, 'Sale deleted.') && editing === sale._id) { setForm(blankSale()); setEditing(null) }
  }

  const effect = saleEffect(form, data?.cheapest)

  return (
    <div className='admin-page'>
      <PageHeader eyebrow='Marketing' title='Run a sale'
        intro='An extra discount on top of the selling price of every product. The website shows the sale name and a countdown, and prices go back by themselves when it ends.' />

      <form ref={formRef} className='admin-card sale-form' onSubmit={submit} noValidate>
        <div className='admin-card__header'><h2>{editing ? 'Edit scheduled sale' : 'New sale'}</h2></div>
        <label className='admin-field'>Sale name
          <input value={form.name} maxLength={40} list='sale-names' placeholder='Pre-Wedding Sale' onChange={event => set('name', event.target.value)} />
          <datalist id='sale-names'>{SALE_NAMES.map(name => <option key={name} value={name} />)}</datalist>
        </label>
        <div className='sale-form__pair'>
          <label className='admin-field'>Discount type
            <select value={form.discountType} onChange={event => set('discountType', event.target.value)}>
              <option value='percent'>Percentage (%)</option>
              <option value='flat'>Flat amount (₹ off each item)</option>
            </select>
          </label>
          <label className='admin-field'>{form.discountType === 'percent' ? 'Percentage off' : 'Rupees off each item'}
            <input value={form.discountValue} inputMode='numeric' maxLength={6} placeholder={form.discountType === 'percent' ? '20' : '200'}
              onChange={event => set('discountValue', event.target.value.trim())} />
          </label>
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
          <label className='admin-field'>End date and time (IST)
            <input type='datetime-local' value={form.endsAt} onChange={event => set('endsAt', event.target.value)} />
          </label>
        </div>
        {effect && (
          <div className='sale-form__effect'>
            <p>{effect.text}</p>
            {effect.warning && <p className='sale-form__warning'>{effect.warning}</p>}
          </div>
        )}
        {formError && <p role='alert' className='sale-form__error'>{formError}</p>}
        <div className='sale-form__actions'>
          <button type='submit' className='admin-button admin-button--primary' disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : form.startsNow ? 'Start sale' : 'Schedule sale'}
          </button>
          {editing && <button type='button' className='admin-button admin-button--ghost' onClick={() => openForm(blankSale())}>Cancel</button>}
        </div>
        <p className='admin-page__intro'>A sale can run for up to 30 days. Publish new products before a sale starts: the law lets us cross out a price only if the product was really sold at it in the 30 days before.</p>
      </form>

      <section className='admin-card'>
        <div className='admin-card__header'><h2>Your sales</h2></div>
        {error ? (
          <div role='alert' className='admin-alert'><p>{error}</p>
            <button type='button' className='admin-button admin-button--ghost' onClick={load}>Try again</button></div>
        ) : !data ? <p className='admin-empty'>Loading sales…</p>
          : data.sales.length === 0 ? <p className='admin-empty'>No sales yet. Your first one will appear here.</p>
            : (
              <ul className='sale-list'>
                {data.sales.map(sale => (
                  <li key={sale._id}>
                    <div>
                      <p><strong>{sale.name}</strong> <span className={`admin-badge sale-list__status--${sale.status}`}>{STATUS[sale.status]}</span></p>
                      <p className='sale-list__meta'>{discountText(sale)} · {formatDate(sale.startsAt)} to {formatDate(sale.endsAt)}</p>
                    </div>
                    <div className='sale-list__actions'>
                      {sale.status === 'live' && <button type='button' className='admin-button admin-button--danger admin-button--small' disabled={busy} onClick={() => end(sale)}>End now</button>}
                      {sale.status === 'scheduled' && <>
                        <button type='button' className='admin-button admin-button--ghost admin-button--small' disabled={busy} onClick={() => openForm(formFromSale(sale), sale._id)}>Edit</button>
                        <button type='button' className='admin-button admin-button--danger admin-button--small' disabled={busy} onClick={() => remove(sale)}>Delete</button>
                      </>}
                      {sale.status === 'ended' && <button type='button' className='admin-button admin-button--ghost admin-button--small' disabled={busy} onClick={() => openForm(reusedSale(sale))}>Use again</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
      </section>
    </div>
  )
}

Sales.propTypes = {
  token: PropTypes.string.isRequired
}

export default Sales
