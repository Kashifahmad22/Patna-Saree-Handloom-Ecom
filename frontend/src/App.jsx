import { Routes, Route, useLocation } from 'react-router-dom'
import { Suspense, lazy, useContext, useEffect } from 'react'
import Home from './pages/Home'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import SearchBar from './components/SearchBar'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import NotFound from './pages/NotFound'
import { policyPages } from './config/policies'
import { applyPageMeta, buildPageMeta, normaliseSiteUrl } from './utils/seo'
import { ShopContext } from './context/ShopContext'
import useScrollReveal from './hooks/useScrollReveal'

// The homepage loads with the main bundle; every other page is split into its own chunk.
const Collection = lazy(() => import('./pages/Collection'))
const CategoryPage = lazy(() => import('./pages/CategoryPage'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Product = lazy(() => import('./pages/Product'))
const Cart = lazy(() => import('./pages/Cart'))
const Login = lazy(() => import('./pages/Login'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const PlaceOrder = lazy(() => import('./pages/PlaceOrder'))
const Orders = lazy(() => import('./pages/Orders'))
const Verify = lazy(() => import('./pages/Verify'))
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'))
const Policy = lazy(() => import('./pages/Policy'))
const Unsubscribe = lazy(() => import('./pages/Unsubscribe'))
const Complaints = lazy(() => import('./pages/Complaints'))
const Wishlist = lazy(() => import('./pages/Wishlist'))

const PageLoading = () => (
  <div className='page-loading' role='status' aria-label='Loading page'><span /></div>
)

const ScrollToTop = () => {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

const PageMetadata = () => {
  const { pathname } = useLocation()
  const { siteSettings } = useContext(ShopContext)
  const brandName = siteSettings.brand.publicName
  const description = siteSettings.brand.description
  const siteUrl = normaliseSiteUrl(siteSettings.siteUrl) || window.location.origin
  useEffect(() => {
    if (pathname.startsWith('/product/')) return
    applyPageMeta(document, buildPageMeta({
      pathname, brandName, description, siteUrl, image: siteSettings.brand.logoUrl || ''
    }), brandName)
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'OnlineStore',
      name: brandName,
      description,
      ...(siteSettings.legal.businessName ? { legalName: siteSettings.legal.businessName } : {}),
      ...(siteSettings.support.phone || siteSettings.support.email ? {
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          ...(siteSettings.support.phone ? { telephone: siteSettings.support.phone } : {}),
          ...(siteSettings.support.email ? { email: siteSettings.support.email } : {})
        }
      } : {}),
      ...(siteSettings.socialLinks.length > 0
        ? { sameAs: siteSettings.socialLinks.map(link => link.url) }
        : {})
    }
    let structuredData = document.getElementById('psh-store-structured-data')
    if (!structuredData) {
      structuredData = document.createElement('script')
      structuredData.id = 'psh-store-structured-data'
      structuredData.type = 'application/ld+json'
      document.head.appendChild(structuredData)
    }
    structuredData.textContent = JSON.stringify(schema)
  }, [brandName, description, pathname, siteUrl, siteSettings.brand.logoUrl, siteSettings.legal.businessName,
    siteSettings.socialLinks, siteSettings.support.email, siteSettings.support.phone])
  return null
}

const App = () => {
  useScrollReveal('main-content')
  return (
    <div className='app-shell'>
      <a href='#main-content' className='skip-link'>Skip to content</a>
      <PageMetadata />
      <ScrollToTop />
      <ToastContainer position='top-center' autoClose={3000} />
      <div className='site-top'>
        <Navbar />
        <SearchBar />
      </div>
      <div className='site-content' id='main-content'>
        <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path='/' element={<Home />} />
          <Route path='/collection' element={<Collection />} />
          <Route path='/collections/:campaignSlug' element={<Collection mode='campaign' />} />
          <Route path='/category/:categorySlug' element={<CategoryPage />} />
          <Route path='/about' element={<About />} />
          <Route path='/contact' element={<Contact />} />
          {policyPages.map(page => (
            <Route key={page.key} path={page.path} element={<Policy policyKey={page.key} />} />
          ))}
          <Route path='/product/:productId' element={<Product />} />
          <Route path='/cart' element={<Cart />} />
          <Route path='/login' element={<Login />} />
          <Route path='/forgot-password' element={<ForgotPassword />} />
          <Route path='/reset-password' element={<ResetPassword />} />
          <Route path='/place-order' element={<PlaceOrder />} />
          <Route path='/orders' element={<Orders />} />
          <Route path='/verify' element={<Verify />} />
          <Route path='/order-confirmation/:orderId' element={<OrderConfirmation />} />
          <Route path='/unsubscribe' element={<Unsubscribe />} />
          <Route path='/complaints' element={<Complaints />} />
          <Route path='/wishlist' element={<Wishlist />} />
          <Route path='*' element={<NotFound />} />
        </Routes>
        </Suspense>
      </div>
      <Footer />
      <CartDrawer />
    </div>
  )
}

export default App
