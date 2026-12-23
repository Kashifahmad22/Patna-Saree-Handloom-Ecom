import { useContext, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

// Opened from the personal link in a marketing email. It waits for a button press because mail scanners open links.
const Unsubscribe = () => {
  const { backendUrl } = useContext(ShopContext)
  const { hash } = useLocation()
  const token = new URLSearchParams(hash.slice(1)).get('token') || ''
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  const unsubscribe = async () => {
    setBusy(true)
    setError('')
    try {
      const response = await axios.post(`${backendUrl}/api/newsletter/unsubscribe`, { token })
      if (!response.data.success) throw new Error(response.data.message)
      setDone(response.data.message)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Unable to unsubscribe you just now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='auth-page'>
      <div className='auth-card'>
        <h1 className='auth-card__title'>{done ? 'You are unsubscribed' : 'Unsubscribe from our emails'}</h1>
        {done && <p role='status' className='auth-card__intro'>{done} You will still get emails about orders you place.</p>}
        {!done && !token && (
          <p className='auth-card__intro'>
            This link is incomplete. Open the link from our email again, or <Link to='/contact'>contact us</Link> and we will remove you.
          </p>
        )}
        {!done && token && (
          <>
            <p className='auth-card__intro'>You will no longer get news and offers from us. Emails about your orders are not affected.</p>
            {error && <p role='alert' className='auth-card__help'>{error} <Link to='/contact'>Contact us</Link></p>}
            <button type='button' onClick={unsubscribe} disabled={busy} className='auth-card__submit'>{busy ? 'Please wait…' : 'Unsubscribe'}</button>
          </>
        )}
        <p className='auth-card__help'><Link to='/'>Back to the shop</Link></p>
      </div>
    </main>
  )
}

export default Unsubscribe
