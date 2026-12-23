import axios from 'axios'
import { useState } from 'react'
import PropTypes from 'prop-types'
import { backendUrl } from '../config'
import { toast } from 'react-toastify'
import BrandMark from './BrandMark'

const Login = ({setToken}) => {

    const [email,setEmail] = useState('')
    const [password,setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const onSubmitHandler = async (e) => {
        e.preventDefault();
        if (submitting) return
        setSubmitting(true)
        try {
            const response = await axios.post(backendUrl + '/api/user/admin',{email,password})
            if (response.data.success) {
                setToken(response.data.token)
            } else {
                toast.error(response.data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || error.message)
        } finally {
            setSubmitting(false)
        }
    }

  return (
    <main className='admin-login'>
        <div className='admin-login__card'>
            <BrandMark className='admin-sidebar__mark' size={52} />
            <p className='admin-login__eyebrow'>PSH Sarees & Ethnic Wear</p>
            <h1 className='admin-login__title'>Admin sign in</h1>
            <p className='admin-login__intro'>Manage products, orders and the storefront.</p>
            <form onSubmit={onSubmitHandler} className='admin-login__form'>
                <label className='admin-field' htmlFor='admin-email'>
                    <span>Email address</span>
                    <input id='admin-email' autoComplete='username' onChange={(e)=>setEmail(e.target.value)} value={email} type="email" placeholder='your@email.com' required />
                </label>
                <label className='admin-field' htmlFor='admin-password'>
                    <span>Password</span>
                    <input id='admin-password' autoComplete='current-password' onChange={(e)=>setPassword(e.target.value)} value={password} type="password" placeholder='Enter your password' required />
                </label>
                <button className='admin-button admin-button--primary admin-login__submit' type="submit" disabled={submitting}>
                    {submitting ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
        </div>
    </main>
  )
}

export default Login

Login.propTypes = {
    setToken: PropTypes.func.isRequired
}
