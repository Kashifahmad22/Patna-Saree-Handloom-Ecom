import { useContext, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { ShopContext } from '../context/ShopContext'
import ProductGallery from '../components/ProductGallery'
import ProductDeclarations from '../components/ProductDeclarations'
import ProductPrice from '../components/ProductPrice'
import SalePrice from '../components/SalePrice'
import RelatedProducts from '../components/RelatedProducts'
import ProductReviews from '../components/ProductReviews'
import LiveBadges from '../components/LiveBadges'
import MerchandisingBadges from '../components/MerchandisingBadges'
import ProductTrustInfo from '../components/ProductTrustInfo'
import QuantitySelector from '../components/QuantitySelector'
import DeliveryChecker from '../components/DeliveryChecker'
import WishlistButton from '../components/WishlistButton'
import Icon from '../components/Icons'
import EmptyState from '../components/EmptyState'
import { trustItems } from '../utils/trustItems'
import { getWhatsAppProductUrl } from '../config/support'
import { imagesForVariant, isVariantAvailable, remainingQuantity, validatePurchaseQuantity } from '../utils/productDisplay'
import { applyPageMeta, buildProductJsonLd, buildProductMeta, normaliseSiteUrl, setJsonLd } from '../utils/seo'

const detailLabels = {
  fabric: 'Fabric',
  composition: 'Composition',
  variety: 'Fabric variety',
  weavingTechnique: 'Weaving technique',
  texture: 'Texture',
  fabricFinish: 'Fabric finish',
  weightCategory: 'Weight',
  opacity: 'Transparency',
  drape: 'Drape',
  fabricFeel: 'Fabric feel',
  seasonalSuitability: 'Seasonal suitability',
  origin: 'Origin',
  colour: 'Colour',
  pattern: 'Pattern',
  border: 'Border',
  pallu: 'Pallu',
  zariType: 'Zari type',
  decorativeWork: 'Decorative work',
  printTechnique: 'Print technique',
  designStyle: 'Design style',
  occasion: 'Occasion',
  sareeLength: 'Saree length',
  careInstructions: 'Care instructions',
  whatsIncluded: 'Included in the package',
  blousePieceType: 'Blouse-piece type',
  blouseFabric: 'Blouse fabric',
  blouseColour: 'Blouse colour',
  blouseLength: 'Blouse length',
  blousePattern: 'Blouse pattern',
  blouseStitching: 'Blouse stitching'
}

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
  const [footerVisible, setFooterVisible] = useState(false)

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

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    setFooterVisible(false)
    const footer = document.querySelector('.site-footer')
    if (!footer) return
    const observer = new IntersectionObserver(([entry]) => {
      setFooterVisible(entry.isIntersecting)
    }, { rootMargin: '0px 0px 80px 0px' })
    observer.observe(footer)
    return () => observer.disconnect()
  }, [productId])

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
  const specifications = Object.entries(product?.details || {}).flatMap(([key, value]) => {
    if (key === 'specifications' || key === 'blousePieceIncluded' || key === 'careInstructions' ||
      key.startsWith('blouse') && !product?.details?.blousePieceIncluded) return []
    if (typeof value !== 'string' || !value.trim()) return []
    return [[detailLabels[key] || key.replace(/([A-Z])/g, ' $1'), value]]
  })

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

  if (loading) return <p className='py-20 text-center text-sm text-stone-600'>Loading product details…</p>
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
  const perks = siteSettingsLoaded ? trustItems(siteSettings).filter(item => item.icon !== 'loom' && item.icon !== 'sparkle').slice(0, 3) : []
  const careInstructions = typeof product.details?.careInstructions === 'string' ? product.details.careInstructions.trim() : ''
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

  return (
    <main className='product-page'>
      <div className='product-layout'>
        <ProductGallery key={`${product._id}-${selectedVariant?.sku || ''}`} images={productImages} productName={product.name} />

        <section className='product-info pb-20 md:pb-0'>
          <p className='product-kicker'>
            {product.productType === 'saree' ? 'Saree' : product.category}
          </p>
          <div className='product-title-row'>
            <h1 className='product-title'>{product.name}</h1>
            <WishlistButton productId={product._id} productName={product.name} className='product-title-row__wish' />
          </div>
          <MerchandisingBadges product={product} />
          <div className={`product-price-block ${regularPrice ? 'product-price-block--sale' : ''}`}>
            {regularPrice
              ? <SalePrice price={price} regularPrice={regularPrice} priorPrice={priorPrice} mrp={product.mrp} />
              : <>
                  <ProductPrice price={price} priorPrice={priorPrice} />
                  <p className='product-price-block__note'>Inclusive of all taxes</p>
                </>}
            {priorPrice > price && (
              <p className='product-price-block__note'>The crossed-out price is our lowest price in the 30 days before this reduction.</p>
            )}
          </div>
          <LiveBadges productId={product._id} showViewing={product.showViewing} boughtWindow={product.boughtWindow} />
          {showVariantPicker && (
            <fieldset className='variant-options mt-6'>
              <legend className='text-sm font-semibold text-stone-900'>
                {Object.keys(product.variants[0].options || {}).join(' / ') || 'Product option'}
              </legend>
              <div className='mt-3 flex flex-wrap gap-2'>
                {sortVariantsBySize(activeVariants).map(variant => {
                  const optionLabel = Object.values(variant.options || {}).join(' / ') || variant.sku
                  const available = isVariantAvailable(variant)
                  return (
                    <button
                      type='button'
                      key={variant._id}
                      disabled={!available}
                      onClick={() => selectVariant(variant)}
                      aria-pressed={variant._id === variantId}
                      className={`variant-option min-h-11 border px-3 py-2 text-sm ${variant._id === variantId ? 'variant-option--selected' : ''} disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {optionLabel}{!available ? ' · Out of stock' : ''}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <p className={`product-availability mt-4 text-sm font-medium ${isAvailable ? 'product-availability--available' : 'text-stone-600'}`}>
            {!isAvailable ? 'Currently out of stock' : product.lowStock === true ? 'Low stock' : 'In stock'}
          </p>

          {isAvailable && (
            <div className='mt-4'>
              <QuantitySelector
                value={quantity}
                max={remaining}
                onChange={setQuantity}
                error={!quantityCheck.valid && remaining > 0 ? quantityCheck.error : ''}
                note={inCart > 0 ? `${inCart} already in your cart.` : ''} />
            </div>
          )}

          <DeliveryChecker backendUrl={backendUrl} />

          <button
            type='button'
            disabled={!canAdd || addingToCart}
            onClick={addToBag}
            className='product-cta product-cta--primary mt-5 hidden w-full sm:flex'
          >
            <Icon name='bag' size={18} />
            {addingToCart ? 'Adding…' : !isAvailable ? 'Unavailable' : remaining < 1 ? 'Maximum quantity in cart' : 'Add to cart'}
          </button>
          {isAvailable && (
            <button type='button' disabled={addingToCart} onClick={buyNow}
              className='product-cta product-cta--secondary mt-3 hidden w-full sm:flex'>
              Buy now
            </button>
          )}

          {stylistUrl && (
            <a href={stylistUrl} target='_blank' rel='noopener noreferrer' className='product-whatsapp'>
              <span className='product-whatsapp__icon'><Icon name='whatsapp' size={20} /></span>
              <span className='product-whatsapp__text'>
                <strong>Ask a stylist on WhatsApp</strong>
                <span>Request more photos or a live video of this piece</span>
              </span>
              <span className='sr-only'> (opens WhatsApp)</span>
            </a>
          )}

          {perks.length > 0 && (
            <ul className='product-perks' aria-label='Shopping with us'>
              {perks.map(item => (
                <li key={item.title}>
                  <span className='product-perks__icon'><Icon name={item.icon} size={18} /></span>
                  <span><strong>{item.title}</strong>{item.text}</span>
                </li>
              ))}
            </ul>
          )}

          {typeof product.details?.blousePieceIncluded === 'boolean' && (
            <p className={`blouse-note ${product.details.blousePieceIncluded ? 'blouse-note--included' : ''}`}>
              <Icon name={product.details.blousePieceIncluded ? 'sparkle' : 'returns'} size={16} />
              <span><strong>Blouse piece:</strong> {product.details.blousePieceIncluded ? 'Included' : 'Not included'}</span>
            </p>
          )}

          {product.description && (
            <details className='product-specifications mt-7' open>
              <summary>Description <span aria-hidden='true'>＋</span></summary>
              <p className='product-description mt-3 whitespace-pre-line'>{product.description}</p>
            </details>
          )}

          {(specifications.length > 0 || product.details?.specifications?.length > 0) && (
            <details className={`product-specifications ${product.description ? 'mt-4' : 'mt-7'}`} open>
              <summary>{product.productType === 'saree' ? 'Saree details' : 'Product details'} <span aria-hidden='true'>＋</span></summary>
              <dl className='mt-3 text-sm'>
                {specifications.map(([label, value]) => (
                  <div key={label} className='grid grid-cols-[minmax(7rem,0.8fr)_1.2fr] gap-3 py-2.5'>
                    <dt className='font-medium text-stone-700'>{label}</dt>
                    <dd className='whitespace-pre-line text-stone-600'>{value}</dd>
                  </div>
                ))}
                {(product.details?.specifications || []).filter(spec => spec.label?.trim() && spec.value?.trim()).map(spec => (
                  <div key={`${spec.label}-${spec.value}`} className='grid grid-cols-[minmax(7rem,0.8fr)_1.2fr] gap-3 py-2.5'>
                    <dt className='font-medium text-stone-700'>{spec.label}</dt>
                    <dd className='whitespace-pre-line text-stone-600'>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}

          <ProductDeclarations product={product} support={siteSettings.support} />

          {careInstructions && (
            <details className='product-specifications mt-4'>
              <summary>Wash &amp; care <span aria-hidden='true'>＋</span></summary>
              <p className='product-description mt-3 whitespace-pre-line'>{careInstructions}</p>
            </details>
          )}

          <details className='product-specifications mt-4'>
            <summary>Colour note <span aria-hidden='true'>＋</span></summary>
            <p className='product-description mt-3'>
              Colours can look slightly different from screen to screen and in different light.
              {stylistUrl ? ' If the exact shade matters to you, ask us on WhatsApp for a live photo before you order.' : ''}
            </p>
          </details>

          <ProductTrustInfo settings={siteSettings} loaded={Boolean(siteSettingsLoaded)} error={siteSettingsError || ''} />
          {selectedVariant?.sku && <p className='product-sku mt-5'>SKU: {selectedVariant.sku}</p>}
        </section>
      </div>

      {!footerVisible && (
        <div className='product-sticky-cart fixed inset-x-0 bottom-0 z-30 p-3 sm:hidden'>
          <div className='mx-auto flex max-w-7xl items-center justify-between gap-2'>
            <ProductPrice price={price} priorPrice={priorPrice} onSale={Boolean(regularPrice)} compact />
            <div className='flex flex-1 justify-end gap-2'>
              <button type='button' disabled={!canAdd || addingToCart} onClick={addToBag}
                className='product-cta product-cta--primary product-cta--compact flex-1'>
                {addingToCart ? 'Adding…' : !isAvailable ? 'Out of stock' : remaining < 1 ? 'In cart' : 'Add to cart'}
              </button>
              {isAvailable && (
                <button type='button' disabled={addingToCart} onClick={buyNow}
                  className='product-cta product-cta--secondary product-cta--compact flex-1'>
                  Buy now
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ProductReviews productId={product._id} />

      <RelatedProducts product={product} />
    </main>
  )
}

export default Product
