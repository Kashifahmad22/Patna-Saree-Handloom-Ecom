import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import CartTotal from '../components/CartTotal'
import CouponBox from '../components/CouponBox'
import OptimizedImage from '../components/OptimizedImage'
import useCartLines from '../hooks/useCartLines'
import { useCartCoupon } from '../hooks/useCartCoupon'
import { availableQuantity, getProductImage, isVariantAvailable } from '../utils/productDisplay'
import { formatRupees } from '../utils/currency'

const Cart = () => {
  const { productsLoading, productsError, updateQuantity, navigate } = useContext(ShopContext)
  const [pendingLine, setPendingLine] = useState('')
  const changeQuantity = async (item, quantity) => {
    const key = `${item.productId}-${item.variantId}`
    if (pendingLine) return
    setPendingLine(key)
    try {
      await updateQuantity(item.productId, item.variantId, quantity)
    } finally {
      setPendingLine('')
    }
  }
  const { lines: cartData, canCheckout } = useCartLines()
  const coupon = useCartCoupon(canCheckout)

  if (productsLoading && cartData.length === 0) {
    return <main className='shopping-page'><p className='py-20 text-center'>Loading your cart…</p></main>
  }

  return (
    <main className='shopping-page'>
      <PageHeading eyebrow='PSH Sarees & Ethnic Wear' title='Your shopping bag'
        intro='Review your pieces before you check out.' />

      {productsError && (
        <p role='alert' className='notice notice--error'>
          Product availability could not be refreshed. You can still remove items from your cart.
        </p>
      )}

      {cartData.length === 0 ? (
        <EmptyState title='Your cart is empty' text='Browse the catalogue and choose an available product option.'>
          <button type='button' onClick={() => navigate('/collection')} className='button button--wine'>
            Shop sarees &amp; ethnic wear
          </button>
        </EmptyState>
      ) : (
        <div className='shopping-layout'>
          <section aria-label='Cart items' className='cart-lines'>
            {cartData.map(item => {
              const { product, variant } = item
              const image = getProductImage(product, variant?.sku)
              // "Size: M" reads better than a bare value; a single-option item with no attributes shows nothing extra.
              const optionLabel = variant
                ? Object.entries(variant.options || {})
                  .map(([key, value]) => `${key.charAt(0).toUpperCase()}${key.slice(1)}: ${value}`).join(' · ')
                : 'Unavailable option'
              const available = isVariantAvailable(variant)
              const maxQuantity = availableQuantity(variant)
              const overStock = available && item.quantity > maxQuantity
              const unitPaise = variant ? (variant.priceOverridePaise ?? product?.pricePaise) : null
              const lineTotal = Number.isSafeInteger(unitPaise) ? unitPaise * item.quantity / 100 : null
              const lineKey = `${item.productId}-${item.variantId}`
              const busy = pendingLine === lineKey
              const name = product?.name || 'unavailable item'
              return (
                <article key={lineKey} className='cart-line' aria-busy={busy}>
                  <Link to={product ? `/product/${product.slug || product._id}` : '/collection'} className='cart-line__image'
                    aria-label={`View ${name}`}>
                    {image?.url
                      ? <OptimizedImage src={image.url} alt={image.altText || product.name}
                          widths={[120, 240]} sizes='96px' />
                      : <span aria-hidden='true'>Image unavailable</span>}
                  </Link>
                  <div className='cart-line__details'>
                    <h2>{product?.name || 'Product no longer available'}</h2>
                    {optionLabel && <p className='cart-line__variant'>{optionLabel}</p>}
                    {variant && (
                      <p className='cart-line__price'>
                        {variant.regularPrice
                          ? <><span className='cart-line__sale'>{formatRupees(variant.price)}</span>{variant.priorPrice > variant.price && <> <s>{formatRupees(variant.priorPrice)}</s></>}</>
                          : formatRupees(variant.price)}
                      </p>
                    )}
                    {!available && <p className='cart-line__stock cart-line__stock--unavailable' role='alert'>
                      Currently unavailable. Remove this item to continue.
                    </p>}
                    {overStock && (
                      <p className='cart-line__stock cart-line__stock--unavailable' role='alert'>
                        There is not enough stock for this quantity.{' '}
                        <button type='button' className='underline' disabled={busy}
                          onClick={() => changeQuantity(item, maxQuantity)}>Reduce to the available quantity</button>
                      </p>
                    )}
                    <div className='cart-line__actions'>
                      <div className='qty-stepper' role='group' aria-label={`Quantity for ${name}`}>
                        <button type='button' aria-label={`Decrease quantity of ${name}`}
                          disabled={!available || busy || item.quantity <= 1}
                          onClick={() => changeQuantity(item, item.quantity - 1)}>−</button>
                        <input type='number' inputMode='numeric' min='1' step='1'
                          max={available ? maxQuantity : undefined}
                          aria-label={`Quantity of ${name}`}
                          value={item.quantity} disabled={!available || busy}
                          onChange={event => {
                            const next = Number(event.target.value)
                            if (Number.isSafeInteger(next) && next >= 1) changeQuantity(item, next)
                          }} />
                        <button type='button' aria-label={`Increase quantity of ${name}`}
                          disabled={!available || busy || item.quantity >= maxQuantity}
                          onClick={() => changeQuantity(item, item.quantity + 1)}>+</button>
                      </div>
                      <button type='button' disabled={busy} onClick={() => changeQuantity(item, 0)}
                        className='cart-line__remove' aria-label={`Remove ${name} from cart`}>
                        Remove
                      </button>
                    </div>
                  </div>
                  {lineTotal !== null && (
                    <p className='cart-line__total' aria-label={`Line total ${formatRupees(lineTotal)}`}>
                      {formatRupees(lineTotal)}
                    </p>
                  )}
                </article>
              )
            })}
          </section>

          <aside className='cart-summary'>
            <h2>Order summary</h2>
            <CouponBox {...coupon} />
            <CartTotal coupon={coupon.applied} />
            <button type='button' disabled={!canCheckout} onClick={() => navigate('/place-order')}
              className='button button--wine mt-5 w-full disabled:cursor-not-allowed disabled:opacity-50'>
              Continue to secure checkout
            </button>
            {!canCheckout && <p className='mt-3 text-xs leading-5 text-stone-600'>Remove unavailable items or adjust quantities before checkout.</p>}
            <Link to='/collection' className='cart-summary__continue'>Continue shopping</Link>
          </aside>
        </div>
      )}
    </main>
  )
}

export default Cart
