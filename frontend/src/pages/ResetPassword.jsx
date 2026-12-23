import { useContext, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

const ResetPassword = () => {
  const { backendUrl, token: session, setToken, setCartItems } = useContext(ShopContext)
  const { hash } = useLocation()
  const resetToken = new URLSearchParams(hash.slice(1)).get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [doneMessage, setDoneMessage] = useState('')
  const [error, setError] = useState('')
  const [rejectedToken, setRejectedToken] = useState('')

  const onSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await axios.post(`${backendUrl}/api/user/reset-password`, { token: resetToken, password })
      if (!response.data.success) throw new Error(response.data.message)
      // The reset ended every existing session, including one in this browser.
      localStorage.removeItem('token')
      setToken('')
      if (session) setCartItems({})
      setDoneMessage(response.data.message)
    } catch (failure) {
      if (failure.response?.data?.code === 'RESET_LINK_INVALID') setRejectedToken(resetToken)
      else setError(failure.response?.data?.message || 'Unable to reset your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (doneMessage) {
    return (
      <main className='auth-page'>
        <div className='auth-card'>
          <h1 className='auth-card__title'>Password changed</h1>
          <p role='status' className='auth-card__intro'>{doneMessage}</p>
          <p className='auth-card__help'><Link to='/login'>Sign in</Link></p>
        </div>
      </main>
    )
  }

  if (!resetToken || resetToken === rejectedToken) {
    return (
      <main className='auth-page'>
        <div className='auth-card'>
          <h1 className='auth-card__title'>Link not valid</h1>
          <p role='alert' className='auth-card__intro'>This reset link is invalid or has expired. Links work once, for 30 minutes.</p>
          <p className='auth-card__help'><Link to='/forgot-password'>Request a new link</Link></p>
        </div>
      </main>
    )
  }

  return (
    <main className='auth-page'>
      <form onSubmit={onSubmit} className='auth-card'>
        <h1 className='auth-card__title'>Choose a new password</h1>
        <div className='auth-field'>
          <label htmlFor='reset-password'>New password</label>
          <input id='reset-password' type='password' value={password} onChange={event => setPassword(event.target.value)}
            minLength={8} autoComplete='new-password' aria-describedby='reset-password-hint' required />
          <p id='reset-password-hint' className='auth-field__hint'>Use at least 8 characters.</p>
        </div>
        <div className='auth-field'>
          <label htmlFor='reset-confirm'>Repeat new password</label>
          <input id='reset-confirm' type='password' value={confirm} onChange={event => setConfirm(event.target.value)}
            minLength={8} autoComplete='new-password' required />
        </div>
        {error && <p role='alert' className='auth-card__help'>{error}</p>}
        <button disabled={submitting} className='auth-card__submit'>{submitting ? 'Please wait…' : 'Change password'}</button>
      </form>
    </main>
  )
}

export default ResetPassword
