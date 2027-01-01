import { useContext, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext';
import axios from 'axios';
import { toast } from 'react-toastify';

const Login = () => {

  const [currentState, setCurrentState] = useState('Login');
  const { token, setToken, navigate, backendUrl } = useContext(ShopContext)
  const location = useLocation()

  const [name,setName] = useState('')
  const [password,setPassword] = useState('')
  const [email,setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const onSubmitHandler = async (event) => {
      event.preventDefault();
      if (submitting) return
      setSubmitting(true)
      try {
        if (currentState === 'Sign Up') {
          
          const response = await axios.post(backendUrl + '/api/user/register',{name,email,password})
          if (response.data.success) {
            setToken(response.data.token)
            localStorage.setItem('token',response.data.token)
          } else {
            throw new Error(response.data.message || 'Unable to create your account.')
          }

        } else {

          const response = await axios.post(backendUrl + '/api/user/login', {email,password})
          if (response.data.success) {
            setToken(response.data.token)
            localStorage.setItem('token',response.data.token)
          } else {
            throw new Error(response.data.message || 'Unable to sign in.')
          }

        }


      } catch (error) {
        toast.error(error.response?.data?.message || error.message || 'Unable to complete sign in.')
      } finally {
        setSubmitting(false)
      }
  }

  useEffect(()=>{
    if (token) {
      navigate(location.state?.from === '/place-order' ? '/place-order' : '/')
    }
  },[token,location.state,navigate])

  const signingIn = currentState === 'Login'

  return (
    <main className='auth-page'>
      <form onSubmit={onSubmitHandler} className='auth-card'>
        <p className='auth-card__eyebrow'>{signingIn ? 'Welcome back' : 'Join us'}</p>
        <h1 className='auth-card__title'>{signingIn ? 'Sign in to your account' : 'Create your account'}</h1>
        <p className='auth-card__intro'>
          {signingIn ? 'Track orders, check out faster and keep your bag across devices.' : 'It takes less than a minute. We only ask for what we need.'}
        </p>
        {signingIn ? null : (
          <div className='auth-field'>
            <label htmlFor='auth-name'>Full name</label>
            <input id='auth-name' onChange={event => setName(event.target.value)} value={name}
              type='text' maxLength={120} autoComplete='name' required />
          </div>
        )}
        <div className='auth-field'>
          <label htmlFor='auth-email'>Email address</label>
          <input id='auth-email' onChange={event => setEmail(event.target.value)} value={email} type='email' maxLength={254}
            autoComplete='email' required />
        </div>
        <div className='auth-field'>
          <label htmlFor='auth-password'>Password</label>
          <div className='auth-field__password'>
            <input id='auth-password' onChange={event => setPassword(event.target.value)} value={password}
              type={showPassword ? 'text' : 'password'}
              autoComplete={signingIn ? 'current-password' : 'new-password'} required
              aria-describedby={signingIn ? undefined : 'auth-password-hint'} />
            <button type='button' onClick={() => setShowPassword(value => !value)}
              aria-pressed={showPassword} className='auth-field__toggle'>
              {showPassword ? 'Hide' : 'Show'}<span className='sr-only'> password</span>
            </button>
          </div>
          {!signingIn && <p id='auth-password-hint' className='auth-field__hint'>Use at least 8 characters.</p>}
        </div>
        {signingIn && (
          <p className='auth-card__help'>
            <Link to='/forgot-password'>Forgot your password?</Link>
          </p>
        )}
        <button disabled={submitting} className='auth-card__submit'>
          {submitting ? 'Please wait…' : signingIn ? 'Sign in' : 'Create account'}
        </button>
        {!signingIn && (
          <p className='auth-card__help'>
            We use these details for your account and orders. See our <Link to='/privacy-policy'>Privacy Policy</Link> and{' '}
            <Link to='/terms-and-conditions'>Terms &amp; Conditions</Link>.
          </p>
        )}
        <p className='auth-card__switch'>
          {signingIn ? 'New here?' : 'Already have an account?'}{' '}
          <button type='button' onClick={() => setCurrentState(state => state === 'Login' ? 'Sign Up' : 'Login')}>
            {signingIn ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </form>
    </main>
  )
}

export default Login
