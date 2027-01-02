import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { ShopContext } from '../context/ShopContext'
import ProductGallery from '../components/ProductGallery'
import ProductPoster from '../components/ProductPoster'
import ProductPrice from '../components/ProductPrice'
import SalePrice from '../components/SalePrice'
import RelatedProducts from '../components/RelatedProducts'
import ProductReviews from '../components/ProductReviews'
import LiveBadges from '../components/LiveBadges'
import MerchandisingBadges from '../components/MerchandisingBadges'
import ProductInfoBoxes from '../components/ProductInfoBoxes'
import ProductPromises from '../components/ProductPromises'
import OptimizedImage from '../components/OptimizedImage'
import { RatingStars } from '../components/RatingBadge'
import QuantitySelector from '../components/QuantitySelector'
import DeliveryChecker from '../components/DeliveryChecker'
import WishlistButton from '../components/WishlistButton'
import Icon from '../components/Icons'
import EmptyState from '../components/EmptyState'
import { getWhatsAppProductUrl } from '../config/support'
import { imagesForVariant, isVariantAvailable, remainingQuantity, validatePurchaseQuantity } from '../utils/productDisplay'
import { formatRupees } from '../utils/currency'
import { ratingLabel } from '../utils/ratings'
import { applyPageMeta, buildProductJsonLd, buildProductMeta, normaliseSiteUrl, setJsonLd } from '../utils/seo'

// Shoppers scan sizes smallest to largest; anything that is not a standard size keeps its admin order after them.
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL', 'FREE SIZE', 'FREE']
const sizeRank = variant => {
  const label = String(Object.values(variant.options || {})[0] || '').trim().toUpperCase()
  const index = SIZE_ORDER.indexOf(label)
  if (index >= 0) return index
  const numeric = Number.parseFloat(label)
  return Number.isFinite(numeric) ? 100 + numeric : Number.POSITIVE_INFINITY
}
const sortVariantsBySize = variants => variants
  .map((variant, index) => ({ variant, index, rank: sizeRank(variant) }))
  .sort((a, b) => (a.rank - b.rank) || (a.index - b.index))
  .map(entry => entry.variant)

const Product = () => {
  const { productId } = useParams()
  const { backendUrl, getProductById, pricesVersion, updateQuantity, cartItems, navigate, siteSettings, siteSettingsLoaded, siteSettingsError, openCartDrawer } = useContext(ShopContext)
  const [quantity, setQuantity] = useState('1')
  const [product, setProduct] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const variantParam = (searchParams.get('variant') || '').toUpperCase()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [addingToCart, setAddingToCart] = useState(false)
  const [barHidden, setBarHidden] = useState(false)
  const buyRef = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getProductById(productId)
      .then(data => {
        if (!active) return
        setProduct(data)
      })
      .catch(requestError => {
        if (!active) return
        const message = requestError.response?.status === 404
          ? 'This product is no longer available.'
          : requestError.response?.data?.message || requestError.message || 'Unable to load this product.'
        setError(message)
        setProduct(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [productId, getProductById])

  // A sale began or ended while the page was open: show the new price without a loading screen.
  useEffect(() => {
    if (!pricesVersion) return undefined
    let active = true
    getProductById(productId).then(data => { if (active) setProduct(data) }).catch(() => {})
    return () => { active = false }
  }, [pricesVersion, productId, getProductById])

  // The bar at the bottom of a phone steps aside while the page's own buttons, or the footer, are on screen.
  const loadedId = product?._id
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !loadedId) return undefined
    const visible = new Set()
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      setBarHidden(visible.size > 0)
    })
    for (const target of [buyRef.current, document.querySelector('.site-footer')]) if (target) observer.observe(target)
    return () => observer.disconnect()
  }, [loadedId])

  const variantId = useMemo(() => {
    const variants = product?.variants || []
    const fromUrl = variantParam && variants.find(variant => variant.active !== false && String(variant.sku).toUpperCase() === variantParam)
    return (fromUrl || variants.find(isVariantAvailable) || variants.find(variant => variant.active !== false))?._id || ''
  }, [product, variantParam])
  const selectVariant = variant => setSearchParams(
    current => { const next = new URLSearchParams(current); next.set('variant', variant.sku); return next }
  )

  useEffect(() => { setQuantity('1') }, [variantId, productId])

  const selectedVariant = product?.variants?.find(variant => variant._id === variantId)
  const price = selectedVariant?.price ?? product?.price
  const priorPrice = selectedVariant?.priorPrice ?? null
  const regularPrice = selectedVariant?.regularPrice ?? null
  const isAvailable = isVariantAvailable(selectedVariant)
  const inCart = cartItems[product?._id]?.[variantId] || 0
  const remaining = remainingQuantity(selectedVariant, inCart)
  const quantityCheck = validatePurchaseQuantity(quantity, selectedVariant, inCart)
  const canAdd = isAvailable && quantityCheck.valid
  const productImages = useMemo(
    () => imagesForVariant(product?.images, selectedVariant?.sku),
    [product, selectedVariant?.sku]
  )
  useEffect(() => {
    if (!product) return
    const options = {
      siteUrl: normaliseSiteUrl(siteSettings.siteUrl) || window.location.origin,
      brandName: siteSettings.brand.publicName,
      saleEndsAt: siteSettings.sale?.endsAt
    }
    applyPageMeta(document, buildProductMeta(product, options), options.brandName)
    setJsonLd(document, 'psh-product-structured-data', buildProductJsonLd(product, options))
    return () => setJsonLd(document, 'psh-product-structured-data', null)
  }, [product, siteSettings.siteUrl, siteSettings.brand.publicName, siteSettings.sale?.endsAt])

  if (loading) return <p className='min-h-screen py-20 text-center text-sm text-stone-600'>Loading product details…</p>
  if (error || !product) {
    return (
      <main className='shopping-page'>
        <div role='alert'>
          <EmptyState title='This product is not available' text={error || 'Product not found.'}>
            <Link to='/collection' className='button button--wine'>Browse all products</Link>
          </EmptyState>
        </div>
      </main>
    )
  }

  const activeVariants = (product.variants || []).filter(variant => variant.active !== false)
  // A single option with no named attributes (a free-size saree) has nothing to choose, so no selector.
  const showVariantPicker = activeVariants.length > 1 ||
    activeVariants.some(variant => Object.keys(variant.options || {}).length > 0)
  const rating = product.ratingSummary?.count > 0 ? product.ratingSummary : null
  const { checkout, shipping } = siteSettings
  const onlineOffer = siteSettingsLoaded && checkout?.prepaidAvailable && checkout.onlineDiscountPercent > 0 ? checkout.onlineDiscountPercent : 0
  const deliveryNote = [
    shipping?.feePaise === 0 ? 'Free delivery' : Number.isSafeInteger(shipping?.feePaise) ? `${formatRupees(shipping.feePaise / 100)} delivery` : '',
    checkout?.codAvailable && 'Cash on delivery available'
  ].filter(Boolean).join(' · ')
  const productPageUrl = `${normaliseSiteUrl(siteSettings.siteUrl) || window.location.origin}/product/${product.slug || product._id}` +
    (selectedVariant?.sku ? `?variant=${encodeURIComponent(selectedVariant.sku)}` : '')
  const stylistUrl = getWhatsAppProductUrl(siteSettings.support?.whatsapp, {
    productName: product.name, sku: selectedVariant?.sku, pageUrl: productPageUrl
  })

  const addSelectedToCart = async () => {
    if (addingToCart) return false
    if (!selectedVariant || !isVariantAvailable(selectedVariant)) {
      toast.error('This option is currently unavailable.')
      return false
    }
    const check = validatePurchaseQuantity(quantity, selectedVariant, inCart)
    if (!check.valid) {
      toast.info(check.error)
      return false
    }
    setAddingToCart(true)
    try {
      const added = await updateQuantity(product._id, selectedVariant._id, inCart + check.quantity)
      if (added) setQuantity('1')
      return added
    } finally {
      setAddingToCart(false)
    }
  }

  // Adding keeps the shopper on the page and slides the bag open to confirm what was added.
  const addToBag = async () => {
    if (await addSelectedToCart()) openCartDrawer?.()
  }

  const buyNow = async () => {
    if (inCart > 0 && remaining < 1) {
      navigate('/place-order')
      return
    }
    if (await addSelectedToCart()) navigate('/place-order')
  }

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url: productPageUrl })
      else {
        await navigator.clipboard.writeText(productPageUrl)
        toast.success('Link copied.')
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') toast.error('The link could not be shared.')
    }
  }

  const photo = productImages[0]
  const addLabel = addingToCart ? 'Adding…' : !isAvailable ? 'Unavailable' : remaining < 1 ? 'Maximum quantity in cart' : 'Add to cart'

  return (
    <main className='product-page'>
      <div className='product-layout'>
        <ProductGallery key={`${product._id}-${selectedVariant?.sku || ''}`} images={productImages} productName={product.name} />

        <section className='product-info pb-20 md:pb-0'>
          <div className='product-kicker-row'>
            <p className='product-kicker'>{product.productType === 'saree' ? 'Saree' : product.category}</p>
            <MerchandisingBadges product={product} />
          </div>
          <div className='product-title-row'>
            <h1 className='product-title'>{product.name}</h1>
            <button type='button' className='product-title-row__wish' onClick={share} aria-label='Share this product'><Icon name='share' size={20} /></button>
            <WishlistButton productId={product._id} productName={product.name} className='product-title-row__wish' />
          </div>
          <div className='product-proof'>
            {rating && (
              <button type='button' className='product-proof__rating'
                onClick={() => document.getElementById('reviews-heading')?.scrollIntoView({ block: 'center' })}>
                <RatingStars value={rating.average} label={ratingLabel(rating.average, rating.count)} />
                <span aria-hidden='true'><strong>{rating.average.toFixed(1)}</strong> {rating.count} {rating.count === 1 ? 'review' : 'reviews'}</span>
              </button>
            )}
            <LiveBadges productId={product._id} showViewing={product.showViewing} boughtWindow={product.boughtWindow} />
          </div>
          <div className={`product-price-block ${regularPrice ? 'product-price-block--sale' : ''}`}>
            {regularPrice
              ? <SalePrice price={price} regularPrice={regularPrice} priorPrice={priorPrice} mrp={product.mrp} />
              : <>
                  <ProductPrice price={price} priorPrice={priorPrice} />
                  <p className='product-price-block__note'>
                    {product.mrp > price && `MRP ${formatRupees(product.mrp)} · `}Inclusive of all taxes
                  </p>
                </>}
            {priorPrice > price && (
              <p className='product-price-block__note'>The crossed-out price is our lowest price in the 30 days before this reduction.</p>
            )}
          </div>
          {onlineOffer > 0 && (
            <p className='product-offer'><Icon name='tag' size={20} /><span><strong>{onlineOffer}% off when you pay online</strong> Taken off at checkout</span></p>
          )}
          {showVariantPicker && (
            <fieldset className='variant-options mt-6'>
              <legend className='text-sm font-semibold text-stone-900'>
                {Object.keys(product.variants[0].options || {}).join(' / ') || 'Product option'}
              </legend>
              <div className='mt-3 flex flex-wrap gap-2'>
                {sortVariantsBySize(activeVariants).map(variant => {
                  const optionLabel = Object.values(variant.options || {}).join(' / ') || variant.sku
                  const available = isVariantAvailable(variant)
                  const own = product.images?.find(image => image.variantSku && image.variantSku === variant.sku)
                  return (
                    <button
                      type='button'
                      key={variant._id}
                      disabled={!available}
                      onClick={() => selectVariant(variant)}
                      aria-pressed={variant._id === variantId}
                      className={`variant-option min-h-11 border px-3 py-2 text-sm ${variant._id === variantId ? 'variant-option--selected' : ''} disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {own && <OptimizedImage className='variant-option__photo' src={own.url} widths={[120, 240]} sizes='72px' alt='' />}
                      {optionLabel}{!available ? ' · Out of stock' : ''}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          {!isAvailable && <p className='product-availability mt-4 text-sm font-medium text-stone-600'>Currently out of stock</p>}

          <div className='product-buy' ref={buyRef}>
            {isAvailable && (
              <QuantitySelector
                value={quantity}
                max={remaining}
                onChange={setQuantity}
                error={!quantityCheck.valid && remaining > 0 ? quantityCheck.error : ''}
                note={inCart > 0 ? `${inCart} already in your cart.` : ''} />
            )}
            <button type='button' disabled={!canAdd || addingToCart} onClick={addToBag} className='product-cta product-cta--outline'>
              <Icon name='bag' size={18} />{addLabel}
            </button>
            {isAvailable && (
              <button type='button' disabled={addingToCart} onClick={buyNow} className='product-cta product-cta--primary product-buy__now'>Buy now</button>
            )}
          </div>

          <DeliveryChecker backendUrl={backendUrl} note={siteSettingsLoaded ? deliveryNote : ''} />
          <ProductPoster poster={siteSettings.productPoster} label={siteSettings.sale ? `${siteSettings.sale.name}: shop now` : 'Current offer: shop now'} />
          {siteSettingsLoaded && <ProductPromises settings={siteSettings} />}
          <ProductInfoBoxes product={product} sku={selectedVariant?.sku} stylistUrl={stylistUrl}
            settings={siteSettings} loaded={Boolean(siteSettingsLoaded)} error={siteSettingsError || ''} />
        </section>
      </div>

      {!barHidden && (
        <div className='product-sticky-cart'>
          {photo && <OptimizedImage className='product-sticky-cart__photo' src={photo.url} widths={[120, 240]} sizes='48px' alt='' />}
          <ProductPrice price={price} priorPrice={priorPrice} onSale={Boolean(regularPrice)} compact />
          <button type='button' disabled={!canAdd || addingToCart} onClick={addToBag} className='product-cta product-cta--primary product-cta--compact'>
            {addingToCart ? 'Adding…' : !isAvailable ? 'Out of stock' : remaining < 1 ? 'In cart' : 'Add to cart'}
          </button>
        </div>
      )}

      <ProductReviews productId={product._id} />

      <RelatedProducts product={product} />
    </main>
  )
}

export default Product
