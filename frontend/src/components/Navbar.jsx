import { useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import { campaigns } from '../config/campaigns'
import { getWhatsAppSupportUrl } from '../config/support'
import { ShopContext } from '../context/ShopContext'
import { catalogueState, storefrontNavigation } from '../config/productCategories'
import { useWishlist } from '../utils/wishlist'
import AnnouncementBar from './AnnouncementBar'
import Icon from './Icons'
import BrandLogo from './BrandLogo'

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const menuPanelRef = useRef(null)
  const { setShowSearch, setSearch, getCartCount, navigate, token, setToken, setCartItems, products, productsLoading, productsError, siteSettings, siteSettingsLoaded, siteSettingsError, openCartDrawer } = useContext(ShopContext)
  const { count: wishlistCount } = useWishlist()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('search') || '')
  const brand = siteSettings.brand
  const whatsappUrl = getWhatsAppSupportUrl(siteSettings.support.whatsapp)
  const availableCategories = storefrontNavigation(products, catalogueState({ productsLoading, productsError }))
  const activeCampaigns = campaigns.filter(campaign =>
    products.some(product => (product.collections || []).includes(campaign.collectionTag))
  )
  const cartCount = getCartCount()

  // Bounce the bag counter when the count goes up (not on first render).
  const [countBump, setCountBump] = useState(false)
  const previousCount = useRef(cartCount)
  useEffect(() => {
    if (cartCount > previousCount.current) setCountBump(true)
    previousCount.current = cartCount
  }, [cartCount])

  // A plain click opens the slide-out bag; modified clicks (new tab/window) still follow the /cart link.
  const openBag = event => {
    if (!openCartDrawer || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (pathname === '/cart' || pathname === '/place-order') return
    event.preventDefault()
    openCartDrawer()
  }

  useEffect(() => { setQuery(searchParams.get('search') || '') }, [searchParams])

  const logout = () => {
    navigate('/login')
    localStorage.removeItem('token')
    setToken('')
    setCartItems({})
  }

  const submitSearch = event => {
    event.preventDefault()
    const cleaned = query.trim()
    setSearch(cleaned)
    navigate(cleaned ? `/collection?search=${encodeURIComponent(cleaned)}` : '/collection')
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    const opener = menuButtonRef.current
    const focusable = () => [...(menuPanelRef.current?.querySelectorAll('a[href], button:not([disabled]), input') || [])]
    focusable()[0]?.focus()
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = event => { if (event.matches) setMenuOpen(false) }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
      desktop.removeEventListener('change', closeOnDesktop)
      opener?.focus()
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)
  const navClass = ({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`
  const newArrivalsActive = pathname === '/collection' && searchParams.get('sort') === 'newest'

  return (
    <header className='site-header'>
      <AnnouncementBar announcement={siteSettings.announcement} pending={!siteSettingsLoaded && !siteSettingsError} />
      <div className='header-main'>
        <button type='button' ref={menuButtonRef} onClick={() => setMenuOpen(true)} aria-label='Open menu'
          aria-haspopup='dialog' aria-expanded={menuOpen} className='header-icon-button header-menu-button'>
          <Icon name='menu' size={22} />
        </button>

        <Link to='/' onClick={closeMenu} className='brand-lockup min-w-0'>
          {brand.logoUrl ? (
            <>
              <img src={brand.logoUrl} alt='' className='brand-lockup__image' />
              <span className='brand-lockup__text'>
                <span className='brand-lockup__name'>{brand.publicName}</span>
                {brand.tagline && <span className='brand-lockup__place'>{brand.tagline.replace(/[.\s]+$/, '')}</span>}
              </span>
            </>
          ) : <BrandLogo className='brand-logo--header' />}
        </Link>

        <form className='header-search' role='search' onSubmit={submitSearch}>
          <label htmlFor='header-search-input' className='sr-only'>Search products</label>
          <Icon name='search' size={18} className='header-search__icon' />
          <input id='header-search-input' type='search' value={query} onChange={event => setQuery(event.target.value)}
            placeholder='Search sarees, fabrics and colours' autoComplete='off' />
          <button type='submit' className='header-search__submit'>Search</button>
        </form>

        <div className='header-actions'>
          {whatsappUrl && (
            <a href={whatsappUrl} target='_blank' rel='noreferrer' className='header-whatsapp'>
              <Icon name='whatsapp' size={18} /> <span>WhatsApp us</span>
            </a>
          )}
          <button type='button' onClick={() => { setShowSearch(true); navigate('/collection') }}
            aria-label='Search products' className='header-icon-button header-search-toggle'>
            <Icon name='search' size={21} />
          </button>
          <Link to='/wishlist' className='header-icon-button' aria-label={`Wishlist, ${wishlistCount} saved`}>
            <Icon name='heart' size={21} />
            {wishlistCount > 0 && <span className='header-count'>{wishlistCount}</span>}
          </Link>
          <button type='button' onClick={() => token ? navigate('/orders') : navigate('/login')}
            aria-label={token ? 'My orders' : 'Sign in'} className='header-icon-button'>
            <Icon name='user' size={21} />
          </button>
          {token && <button type='button' onClick={logout} className='header-signout'>Sign out</button>}
          <Link to='/cart' className='header-icon-button' aria-label={`Shopping bag, ${cartCount} items`}
            aria-haspopup='dialog' onClick={openBag}>
            <Icon name='bag' size={21} />
            <span className={`header-count cart-count ${countBump ? 'cart-count--bump' : ''}`}
              onAnimationEnd={() => setCountBump(false)}>{cartCount}</span>
          </Link>
        </div>
      </div>

      <nav aria-label='Main navigation' className='header-nav'>
        <NavLink to='/collection?sort=newest' className={() => `nav-link nav-link--accent ${newArrivalsActive ? 'nav-link--active' : ''}`}>New Arrivals</NavLink>
        <NavLink to='/collection' end className={({ isActive }) => `nav-link ${isActive && !newArrivalsActive ? 'nav-link--active' : ''}`}>Shop all</NavLink>
        {availableCategories.slice(0, 6).map(category => category.status === 'upcoming' ? (
          <span key={category.slug} className='nav-link nav-link--upcoming'>
            {category.label}<span className='sr-only'> – </span><span className='coming-soon-badge'>Coming soon</span>
          </span>
        ) : (
          <NavLink key={category.slug} to={`/category/${category.slug}`} className={navClass}>{category.label}</NavLink>
        ))}
        {activeCampaigns.map(campaign => (
          <NavLink key={campaign.slug} to={`/collections/${campaign.slug}`} className={navClass}>{campaign.name}</NavLink>
        ))}
        <NavLink to='/about' className={navClass}>Our Story</NavLink>
      </nav>

      {menuOpen && (
        <div className='mobile-menu-backdrop' role='presentation' onClick={closeMenu}>
          <div ref={menuPanelRef} role='dialog' aria-modal='true' aria-label='Site menu'
            className='mobile-menu' onClick={event => event.stopPropagation()}>
            <div className='mobile-menu__top'>
              <span className='brand-lockup__name'>{brand.publicName}</span>
              <button type='button' onClick={closeMenu} className='header-icon-button' aria-label='Close menu'>
                <Icon name='close' size={22} />
              </button>
            </div>
            <form className='mobile-menu__search' role='search' onSubmit={event => { submitSearch(event); closeMenu() }}>
              <label htmlFor='mobile-search-input' className='sr-only'>Search products</label>
              <input id='mobile-search-input' type='search' value={query} onChange={event => setQuery(event.target.value)}
                placeholder='Search sarees, fabrics and colours' />
              <button type='submit' aria-label='Search'><Icon name='search' size={18} /></button>
            </form>
            <nav aria-label='Mobile navigation' className='mobile-menu__nav'>
              <NavLink onClick={closeMenu} to='/collection?sort=newest' className='mobile-menu__link'>New arrivals</NavLink>
              <NavLink onClick={closeMenu} to='/collection' className='mobile-menu__link'>Shop all products</NavLink>
              {availableCategories.map(category => category.status === 'upcoming' ? (
                <span key={category.slug} className='mobile-menu__link mobile-menu__link--upcoming'>
                  {category.label}<span className='sr-only'> – </span><span className='coming-soon-badge'>Coming soon</span>
                </span>
              ) : (
                <NavLink key={category.slug} onClick={closeMenu} to={`/category/${category.slug}`} className='mobile-menu__link'>
                  {category.label}
                </NavLink>
              ))}
              {activeCampaigns.map(campaign => (
                <NavLink key={campaign.slug} onClick={closeMenu} to={`/collections/${campaign.slug}`} className='mobile-menu__link'>
                  {campaign.name} collection
                </NavLink>
              ))}
              <NavLink onClick={closeMenu} to='/wishlist' className='mobile-menu__link'>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</NavLink>
              <NavLink onClick={closeMenu} to={token ? '/orders' : '/login'} className='mobile-menu__link'>{token ? 'My orders' : 'Sign in / Create account'}</NavLink>
              <NavLink onClick={closeMenu} to='/about' className='mobile-menu__link'>Our story</NavLink>
              <NavLink onClick={closeMenu} to='/contact' className='mobile-menu__link'>Contact</NavLink>
              {token && <button type='button' onClick={() => { logout(); closeMenu() }} className='mobile-menu__link mobile-menu__signout'>Sign out</button>}
              {whatsappUrl && <a href={whatsappUrl} target='_blank' rel='noreferrer' className='mobile-menu__whatsapp'><Icon name='whatsapp' size={18} /> WhatsApp support</a>}
            </nav>
          </div>
        </div>
      )}
    </header>
  )
}

export default Navbar
