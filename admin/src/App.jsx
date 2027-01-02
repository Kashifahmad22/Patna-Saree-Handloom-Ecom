import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react'
import BottomNav from './components/BottomNav'
import Navbar from './components/Navbar'
import PageHeader from './components/PageHeader'
import Sidebar from './components/Sidebar'
import { Routes, Route } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Login from './components/Login'
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios'
import { readAdminToken, shouldEndSession, writeAdminToken } from './utils/adminSession'

const Add = lazy(() => import('./pages/Add'))
const List = lazy(() => import('./pages/List'))
const Orders = lazy(() => import('./pages/Orders'))
const OrderPrint = lazy(() => import('./pages/OrderPrint'))
const PaymentExceptions = lazy(() => import('./pages/PaymentExceptions'))
const Settings = lazy(() => import('./pages/Settings'))
const Reviews = lazy(() => import('./pages/Reviews'))
const Complaints = lazy(() => import('./pages/Complaints'))
const Sales = lazy(() => import('./pages/Sales'))
const Coupons = lazy(() => import('./pages/Coupons'))
const ProductPoster = lazy(() => import('./pages/ProductPoster'))
const Subscribers = lazy(() => import('./pages/Subscribers'))

const NotFound = () => (
  <div className='admin-page'>
    <PageHeader eyebrow='Store admin' title='Page not found' intro='Use the menu to choose a section.' />
  </div>
)

const App = () => {

  const [token, setTokenState] = useState(readAdminToken);
  const setToken = useCallback((next, remember = false) => {
    writeAdminToken(next, remember)
    setTokenState(next)
  }, [])
  const [menuOpen, setMenuOpen] = useState(false)

  // An expired or rejected admin token on any API call returns the user to the sign-in screen.
  // Layout effects run before child pages' fetch effects, so the very first request is covered.
  useLayoutEffect(() => {
    const id = axios.interceptors.response.use(response => response, error => {
      if (shouldEndSession(error)) {
        setToken('')
        toast.error('Your admin session has ended. Please sign in again.', { toastId: 'session-ended' })
      }
      return Promise.reject(error)
    })
    return () => axios.interceptors.response.eject(id)
  }, [setToken])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = event => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className='admin-app'>
      <ToastContainer position='top-right' autoClose={3500} />
      {token === ""
        ? <Login setToken={setToken} />
        : <div className='admin-shell'>
          <a href='#admin-main' className='admin-skip-link'>Skip to content</a>
          <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
          <div className='admin-shell__body'>
            <Navbar setToken={setToken} onMenu={() => setMenuOpen(true)} />
            <main id='admin-main' className='admin-main' tabIndex='-1'>
              <Suspense fallback={<p className='admin-empty'>Loading…</p>}>
                <Routes>
                  <Route path='/' element={<Dashboard token={token} />} />
                  <Route path='/add' element={<Add token={token} />} />
                  <Route path='/list' element={<List token={token} />} />
                  <Route path='/orders' element={<Orders token={token} />} />
                  <Route path='/orders/:orderId/print' element={<OrderPrint token={token} />} />
                  <Route path='/payment-exceptions' element={<PaymentExceptions token={token} />} />
                  <Route path='/reviews' element={<Reviews token={token} />} />
                  <Route path='/complaints' element={<Complaints token={token} />} />
                  <Route path='/sales' element={<Sales token={token} />} />
                  <Route path='/coupons' element={<Coupons token={token} />} />
                  <Route path='/poster' element={<ProductPoster token={token} />} />
                  <Route path='/subscribers' element={<Subscribers token={token} />} />
                  <Route path='/settings' element={<Settings token={token} />} />
                  <Route path='*' element={<NotFound />} />
                </Routes>
              </Suspense>
            </main>
          </div>
          <BottomNav onMenu={() => setMenuOpen(true)} />
        </div>
      }
    </div>
  )
}

export default App
