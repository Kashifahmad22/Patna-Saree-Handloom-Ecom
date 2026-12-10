import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import OptimizedImage from './OptimizedImage'

const SWIPE_THRESHOLD_PX = 40

const describe = (item, productName) =>
  item.altText || `${productName}${item.role ? ` - ${item.role.replace(/-/g, ' ')}` : ''}`

// Horizontal swipe detection that leaves vertical page scrolling alone (the surface uses touch-action: pan-y).
const useSwipe = (onPrev, onNext) => {
  const start = useRef(null)
  const swiped = useRef(false)
  const onPointerDown = event => {
    if (event.pointerType === 'mouse') return
    start.current = { x: event.clientX, y: event.clientY }
    swiped.current = false
  }
  const onPointerUp = event => {
    if (!start.current) return
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    start.current = null
    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swiped.current = true
      if (dx < 0) onNext()
      else onPrev()
    }
  }
  const onPointerCancel = () => { start.current = null }
  // A swipe must not also count as a tap that opens the enlarged view.
  const consumeSwipe = () => {
    const was = swiped.current
    swiped.current = false
    return was
  }
  return { handlers: { onPointerDown, onPointerUp, onPointerCancel }, consumeSwipe }
}

const ProductGallery = ({ images, productName }) => {
  const [selectedImage, setSelectedImage] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const triggerRef = useRef(null)
  const closeRef = useRef(null)
  const count = images.length
  const index = Math.min(selectedImage, Math.max(count - 1, 0))
  const image = images[index]

  const show = useCallback(next => setSelectedImage(((next % count) + count) % count), [count])
  const prev = useCallback(() => show(index - 1), [show, index])
  const next = useCallback(() => show(index + 1), [show, index])
  const mainSwipe = useSwipe(prev, next)
  const lightboxSwipe = useSwipe(prev, next)

  // Latest navigation handlers for the key listener, so changing image never re-runs the open/close effect
  // (which would move keyboard focus back to the close button).
  const navRef = useRef({ prev, next, count })
  navRef.current = { prev, next, count }

  useEffect(() => {
    if (!zoomed) return undefined
    const trigger = triggerRef.current
    const onKey = event => {
      const nav = navRef.current
      if (event.key === 'Escape') setZoomed(false)
      else if (event.key === 'ArrowLeft' && nav.count > 1) nav.prev()
      else if (event.key === 'ArrowRight' && nav.count > 1) nav.next()
    }
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      trigger?.focus()
    }
  }, [zoomed])

  if (!image) {
    return <div className='product-gallery__fallback' role='img' aria-label={`${productName} image unavailable`} />
  }

  // Desktop magnifier: the photo scales from the point under the cursor (transform only, so it stays smooth).
  const magnify = event => {
    if (event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--zoom-x', `${((event.clientX - rect.left) / rect.width) * 100}%`)
    event.currentTarget.style.setProperty('--zoom-y', `${((event.clientY - rect.top) / rect.height) * 100}%`)
  }

  return (
    <div className='product-gallery'>
      <div className='product-gallery__thumbs'>
        {images.map((item, itemIndex) => (
          <button
            type='button'
            key={`${item.url}-${itemIndex}`}
            onClick={() => show(itemIndex)}
            aria-label={`View ${item.role || 'product'} image ${itemIndex + 1}`}
            aria-pressed={index === itemIndex}
            className={`product-gallery__thumb ${index === itemIndex ? 'product-gallery__thumb--selected' : ''}`}
          >
            <OptimizedImage className='h-full w-full object-cover' src={item.url} widths={[120, 240]} sizes='80px'
              alt={item.altText || `${productName} ${item.role || 'detail'}`} />
          </button>
        ))}
      </div>
      <div className='product-gallery__main' {...mainSwipe.handlers}>
        <button
          ref={triggerRef}
          type='button'
          className='product-gallery__zoom-trigger'
          onClick={() => { if (!mainSwipe.consumeSwipe()) setZoomed(true) }}
          onPointerMove={magnify}
          aria-label={`View ${describe(image, productName)} larger`}
        >
          <OptimizedImage
            key={image.url}
            className='product-gallery__photo h-full w-full object-cover'
            src={image.url}
            widths={[480, 720, 960, 1280]}
            sizes='(min-width: 1024px) 50vw, 100vw'
            priority={index === 0}
            alt={describe(image, productName)}
          />
          <span className='product-gallery__hint'>
            <span className='product-gallery__hint--fine'>Hover to zoom · click to enlarge</span>
            <span className='product-gallery__hint--coarse'>{count > 1 ? 'Swipe for more · tap to enlarge' : 'Tap to enlarge'}</span>
          </span>
        </button>
        {count > 1 && (
          <>
            <button type='button' className='product-gallery__nav product-gallery__nav--prev' onClick={prev}
              aria-label='Previous image'>‹</button>
            <button type='button' className='product-gallery__nav product-gallery__nav--next' onClick={next}
              aria-label='Next image'>›</button>
            <p className='product-gallery__counter' aria-live='polite'>
              <span className='sr-only'>Image </span>{index + 1}<span aria-hidden='true'> / </span><span className='sr-only'> of </span>{count}
            </p>
          </>
        )}
      </div>
      {zoomed && (
        <div className='product-lightbox' role='dialog' aria-modal='true' aria-label={`${productName} product image`}
          onClick={() => { if (!lightboxSwipe.consumeSwipe()) setZoomed(false) }} {...lightboxSwipe.handlers}>
          <button ref={closeRef} type='button' className='product-lightbox__close' onClick={() => setZoomed(false)}
            aria-label='Close enlarged image'>×</button>
          <OptimizedImage key={image.url} className='product-lightbox__photo' src={image.url} alt={describe(image, productName)}
            widths={[960, 1600]} sizes='100vw' onClick={event => event.stopPropagation()} />
          {count > 1 && (
            <>
              <button type='button' className='product-lightbox__nav product-lightbox__nav--prev'
                onClick={event => { event.stopPropagation(); prev() }} aria-label='Previous image'>‹</button>
              <button type='button' className='product-lightbox__nav product-lightbox__nav--next'
                onClick={event => { event.stopPropagation(); next() }} aria-label='Next image'>›</button>
              <p className='product-lightbox__counter'>{index + 1} / {count}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

ProductGallery.propTypes = {
  images: PropTypes.arrayOf(PropTypes.shape({
    url: PropTypes.string.isRequired,
    role: PropTypes.string,
    altText: PropTypes.string,
    order: PropTypes.number
  })).isRequired,
  productName: PropTypes.string.isRequired
}

export default ProductGallery
