import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import OptimizedImage from './OptimizedImage'
import Icon from './Icons'
import useCartLines, { freeShippingProgress, lineUnitPaise } from '../hooks/useCartLines'
import { availableQuantity, getProductImage, isVariantAvailable } from '../utils/productDisplay'

const formatPaise = paise => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(paise / 100)

// Slide-out bag: opens after "Add to cart" and from the header bag icon, so shoppers keep their place.
// Prices shown here are the catalogue prices; the server recalculates the order total at checkout.
const CartDrawer = () => {
  const {
    cartDrawerOpen, closeCartDrawer, updateQuantity, getCartAmountPaise, siteSettings, navigate
  } = useContext(ShopContext)
  const { lines, canCheckout } = useCartLines()
  const [pendingLine, setPendingLine] = useState('')
  const closeRef = useRef(null)
  const { pathname } = useLocation()
  const open = Boolean(cartDrawerOpen)

  // Any navigation (a product link, checkout, the full bag page) closes the drawer.
  useEffect(() => { closeCartDrawer?.() }, [pathname, closeCartDrawer])

  useEffect(() => {
    if (!open) return undefined
    const returnFocusTo = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = event => { if (event.key === 'Escape') closeCartDrawer() }
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      if (returnFocusTo && typeof returnFocusTo.focus === 'function') returnFocusTo.focus()
    }
  }, [open, closeCartDrawer])

  const changeQuantity = async (line, quantity) => {
    const key = `${line.productId}-${line.variantId}`
    if (pendingLine) return
    setPendingLine(key)
    try {
      await updateQuantity(line.productId, line.variantId, quantity)
    } finally {
      setPendingLine('')
    }
  }

  const subtotalPaise = getCartAmountPaise()
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0)
  const progress = freeShippingProgress(subtotalPaise, siteSettings?.shipping?.freeShippingThresholdPaise)

  return (
    <div className={`cart-drawer ${open ? 'cart-drawer--open' : ''}`} aria-hidden={!open}>
      <div className='cart-drawer__backdrop' onClick={closeCartDrawer} />
      <aside className='cart-drawer__panel' role='dialog' aria-modal='true' aria-labelledby='cart-drawer-title'>
        <header className='cart-drawer__header'>
          <h2 id='cart-drawer-title'>
            Your bag {itemCount > 0 && <span className='cart-drawer__count'>({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>}
          </h2>
          <button ref={closeRef} type='button' className='cart-drawer__close' onClick={closeCartDrawer}
            aria-label='Close bag'>×</button>
        </header>

        {progress.enabled && lines.length > 0 && (
          <div className='cart-drawer__shipping' role='status'>
            <p>
              {progress.unlocked
                ? <><Icon name='truck' size={16} /> <strong>You have unlocked free shipping.</strong></>
                : <>Add <strong>{formatPaise(progress.remainingPaise)}</strong> more for <strong>free shipping</strong>.</>}
            </p>
            <div className='cart-drawer__progress' aria-hidden='true'>
              <span style={{ transform: `scaleX(${progress.ratio})` }} />
            </div>
          </div>
        )}

        {lines.length === 0 ? (
          <div className='cart-drawer__empty'>
            <Icon name='bag' size={34} />
            <p className='cart-drawer__empty-title'>Your bag is empty</p>
            <p>Find a drape you love and it will wait for you here.</p>
            <button type='button' className='button button--wine' onClick={() => { closeCartDrawer(); navigate('/collection') }}>
              Shop sarees &amp; ethnic wear
            </button>
          </div>
        ) : (
          <ul className='cart-drawer__lines'>
            {lines.map(line => {
              const { product, variant } = line
              const image = getProductImage(product, variant?.sku)
              const name = product?.name || 'Product no longer available'
              const optionLabel = variant ? Object.values(variant.options || {}).join(' / ') : ''
              const available = isVariantAvailable(variant)
              const maxQuantity = availableQuantity(variant)
              const unitPaise = lineUnitPaise(line)
              const key = `${line.productId}-${line.variantId}`
              const busy = pendingLine === key
              return (
                <li key={key} className='cart-drawer__line' aria-busy={busy}>
                  <Link to={product ? `/product/${product.slug || product._id}` : '/collection'} className='cart-drawer__image'
                    aria-label={`View ${name}`} tabIndex={-1}>
                    {image?.url && <OptimizedImage src={image.url} alt='' widths={[120, 240]} sizes='80px' />}
                  </Link>
                  <div className='cart-drawer__info'>
                    <Link to={product ? `/product/${product.slug || product._id}` : '/collection'} className='cart-drawer__name'>{name}</Link>
                    {optionLabel && <p className='cart-drawer__option'>{optionLabel}</p>}
                    {!available && <p className='cart-drawer__warning' role='alert'>Currently unavailable. Remove it to check out.</p>}
                    {available && line.quantity > maxQuantity && (
                      <p className='cart-drawer__warning' role='alert'>Not enough stock for this quantity.</p>
                    )}
                    <div className='cart-drawer__row'>
                      <div className='qty-stepper qty-stepper--small' role='group' aria-label={`Quantity for ${name}`}>
                        <button type='button' aria-label={`Decrease quantity of ${name}`}
                          disabled={!available || busy || line.quantity <= 1}
                          onClick={() => changeQuantity(line, line.quantity - 1)}>−</button>
                        <span aria-live='polite'>{line.quantity}</span>
                        <button type='button' aria-label={`Increase quantity of ${name}`}
                          disabled={!available || busy || line.quantity >= maxQuantity}
                          onClick={() => changeQuantity(line, line.quantity + 1)}>+</button>
                      </div>
                      {Number.isSafeInteger(unitPaise) && <p className='cart-drawer__price'>{formatPaise(unitPaise * line.quantity)}</p>}
                    </div>
                    <button type='button' className='cart-drawer__remove' disabled={busy}
                      onClick={() => changeQuantity(line, 0)} aria-label={`Remove ${name} from bag`}>Remove</button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {lines.length > 0 && (
          <footer className='cart-drawer__footer'>
            <div className='cart-drawer__subtotal'>
              <span>Subtotal</span>
              <strong>{formatPaise(subtotalPaise)}</strong>
            </div>
            <p className='cart-drawer__note'>Shipping and the final total are confirmed at checkout.</p>
            <button type='button' className='product-cta product-cta--primary cart-drawer__checkout' disabled={!canCheckout}
              onClick={() => { closeCartDrawer(); navigate('/place-order') }}>
              <Icon name='shield' size={18} /> Secure checkout
            </button>
            {!canCheckout && <p className='cart-drawer__note'>Remove unavailable items or adjust quantities to continue.</p>}
            <Link to='/cart' className='cart-drawer__view'>View full bag</Link>
          </footer>
        )}
      </aside>
    </div>
  )
}

export default CartDrawer
