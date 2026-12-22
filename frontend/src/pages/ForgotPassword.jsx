import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

const ForgotPassword = () => {
  const { backendUrl } = useContext(ShopContext)
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sentMessage, setSentMessage] = useState('')
  const [error, setError] = useState('')

  const onSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const response = await axios.post(`${backendUrl}/api/user/forgot-password`, { email })
      if (!response.data.success) throw new Error(response.data.message)
      setSentMessage(response.data.message)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Unable to request a reset link. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className='auth-page'>
      {sentMessage ? (
        <div className='auth-card'>
          <h1 className='auth-card__title'>Check your email</h1>
          <p role='status' className='auth-card__intro'>{sentMessage}</p>
          <p className='auth-card__help'>Nothing after a few minutes? Check your spam folder or <Link to='/contact'>contact us</Link>.</p>
          <p className='auth-card__help'><Link to='/login'>Back to sign in</Link></p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className='auth-card'>
          <h1 className='auth-card__title'>Reset your password</h1>
          <p className='auth-card__intro'>Enter the email you use for your account and we will send you a reset link.</p>
          <div className='auth-field'>
            <label htmlFor='forgot-email'>Email address</label>
            <input id='forgot-email' type='email' value={email} onChange={event => setEmail(event.target.value)}
              maxLength={254} autoComplete='email' required />
          </div>
          {error && (
            <p role='alert' className='auth-card__help'>{error} <Link to='/contact'>Contact page</Link></p>
          )}
          <button disabled={submitting} className='auth-card__submit'>{submitting ? 'Please wait…' : 'Send reset link'}</button>
          <p className='auth-card__help'><Link to='/login'>Back to sign in</Link></p>
        </form>
      )}
    </main>
  )
}

export default ForgotPassword
