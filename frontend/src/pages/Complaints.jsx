import { useContext, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'
import GrievanceOfficer from '../components/GrievanceOfficer'
import InfoPageLayout from '../components/InfoPageLayout'

// Values mirror COMPLAINT_TOPICS in backend/utils/complaints.js.
const TOPICS = [
  ['product', 'Product or quality'],
  ['delivery', 'Delivery'],
  ['refund', 'Refund or return'],
  ['payment', 'Payment'],
  ['privacy', 'Privacy or personal data'],
  ['other', 'Something else']
]
const EMPTY = { name: '', email: '', phone: '', orderReference: '', topic: '', message: '' }
const formatDate = value => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

const ComplaintRecord = ({ complaint }) => (
  <dl className='policy-doc__details'>
    {[
      ['Ticket number', complaint.ticket],
      ['Status', complaint.statusLabel],
      ['Date', formatDate(complaint.createdAt)],
      ['We will resolve it by', complaint.status !== 'resolved' && formatDate(complaint.resolveBy)],
      ['Order', complaint.orderReference],
      ['About', complaint.topic],
      ['Your complaint', complaint.message],
      ...complaint.updates.map(update => [`Our reply, ${formatDate(update.at)}`, update.reply])
    ].filter(([, value]) => value).map(([label, value], index) => (
      <div key={`${label}-${index}`}><dt>{label}</dt><dd className='whitespace-pre-line'>{value}</dd></div>
    ))}
  </dl>
)

ComplaintRecord.propTypes = { complaint: PropTypes.object.isRequired }

const Complaints = () => {
  const { backendUrl, siteSettings } = useContext(ShopContext)
  const officer = siteSettings.legal?.grievanceOfficer
  const [form, setForm] = useState(EMPTY)
  const [sent, setSent] = useState(null)
  const [lookup, setLookup] = useState({ ticket: '', email: '' })
  const [tracked, setTracked] = useState(null)
  const [busy, setBusy] = useState('')
  const sentRef = useRef(null)
  const [errors, setErrors] = useState({})

  // The form is taller than a phone screen: bring the ticket number into view once it is replaced.
  useEffect(() => { if (sent) sentRef.current?.focus() }, [sent])

  const post = async (event, kind, path, body, done) => {
    event.preventDefault()
    if (busy) return
    setBusy(kind)
    setErrors({})
    try {
      const response = await axios.post(`${backendUrl}${path}`, body)
      if (!response.data.success) throw new Error(response.data.message)
      done(response.data)
    } catch (error) {
      setErrors({ [kind]: error.response?.data?.message || 'We could not reach the server. Please try again, or call us.' })
    } finally {
      setBusy('')
    }
  }
  const field = name => ({
    id: `complaint-${name}`, value: form[name], onChange: event => setForm(current => ({ ...current, [name]: event.target.value }))
  })

  return (
    <InfoPageLayout eyebrow={siteSettings.brand.publicName} title='Complaints'
      intro='Tell us what went wrong. We reply within 48 hours and resolve it within one month.'>
      <section className='info-prose'>
        <h2>Make a complaint</h2>
        {sent ? (
          <div role='status' ref={sentRef} tabIndex={-1} className='complaint-sent'>
            <p>
              We have recorded your complaint. Please keep the ticket number.{' '}
              {sent.emailed
                ? 'A copy has been sent to you by email.'
                : 'We could not email you a copy just now, so please save or print this page.'}
            </p>
            <ComplaintRecord complaint={sent.complaint} />
          </div>
        ) : (
          <form className='order-request order-request--open' onSubmit={event => post(event, 'send', '/api/complaint', form, data => {
            setSent(data)
            setForm(EMPTY)
          })}>
            <label htmlFor='complaint-name'>Your name</label>
            <input {...field('name')} required maxLength={120} autoComplete='name' />
            <label htmlFor='complaint-email'>Email address</label>
            <input {...field('email')} type='email' required maxLength={254} autoComplete='email' />
            <label htmlFor='complaint-phone'>Mobile number (optional)</label>
            <input {...field('phone')} type='tel' maxLength={15} autoComplete='tel' />
            <label htmlFor='complaint-orderReference'>Order number (optional)</label>
            <input {...field('orderReference')} maxLength={40} />
            <label htmlFor='complaint-topic'>What is it about?</label>
            <select {...field('topic')} required>
              <option value=''>Choose one</option>
              {TOPICS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label htmlFor='complaint-message'>What happened?</label>
            <textarea {...field('message')} required minLength={10} maxLength={2000} rows={6} />
            {errors.send && <p role='alert' className='notice notice--error'>{errors.send}</p>}
            <div className='order-request__actions'>
              <button type='submit' className='button button--wine' disabled={Boolean(busy)}>{busy === 'send' ? 'Please wait…' : 'Send complaint'}</button>
            </div>
          </form>
        )}

        <h2>Check a complaint</h2>
        <form className='order-request order-request--open' onSubmit={event => post(event, 'track', '/api/complaint/track', lookup, data => setTracked(data.complaint))}>
          <label htmlFor='track-ticket'>Ticket number</label>
          <input id='track-ticket' required maxLength={20} value={lookup.ticket} placeholder='PSH-C-'
            onChange={event => setLookup(current => ({ ...current, ticket: event.target.value }))} />
          <label htmlFor='track-email'>Email address you used</label>
          <input id='track-email' type='email' required maxLength={254} autoComplete='email' value={lookup.email}
            onChange={event => setLookup(current => ({ ...current, email: event.target.value }))} />
          {errors.track && <p role='alert' className='notice notice--error'>{errors.track}</p>}
          <div className='order-request__actions'>
            <button type='submit' className='button button--outline' disabled={Boolean(busy)}>{busy === 'track' ? 'Please wait…' : 'Check status'}</button>
          </div>
        </form>
        {tracked && <div role='status'><ComplaintRecord complaint={tracked} /></div>}

        {officer?.name && (
          <>
            <h2>Grievance officer</h2>
            <p>This person is responsible for complaints: <GrievanceOfficer officer={officer} /></p>
          </>
        )}
      </section>
    </InfoPageLayout>
  )
}

export default Complaints
