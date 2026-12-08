import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Icon from './Icons'
import ProductItem from './ProductItem'

// Section title in the "plain + highlighted word" style used across the storefront.
export const SectionHeading = ({ id, title, highlight, eyebrow, to, linkLabel, align = 'split' }) => (
  <div className={`shop-heading shop-heading--${align}`}>
    <div>
      {eyebrow && <p className='shop-heading__eyebrow'>{eyebrow}</p>}
      <h2 id={id}>{title}{highlight && <> <span>{highlight}</span></>}</h2>
    </div>
    {to && linkLabel && <Link to={to} className='shop-heading__link'>{linkLabel}</Link>}
  </div>
)

SectionHeading.propTypes = {
  id: PropTypes.string,
  title: PropTypes.string.isRequired,
  highlight: PropTypes.string,
  eyebrow: PropTypes.string,
  to: PropTypes.string,
  linkLabel: PropTypes.string,
  align: PropTypes.oneOf(['split', 'center'])
}

// Horizontally scrolling row with previous/next controls. The controls are hidden at either end, and the
// row stays a normal scroll area for touch, trackpad and keyboard users.
export const ScrollRail = ({ children, label, className = '' }) => {
  const trackRef = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const maxScroll = track.scrollWidth - track.clientWidth
    setEdges({ start: track.scrollLeft <= 4, end: track.scrollLeft >= maxScroll - 4 })
  }, [])

  useEffect(() => {
    measure()
    const track = trackRef.current
    if (!track) return undefined
    track.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      track.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [measure, children])

  const scroll = direction => {
    const track = trackRef.current
    if (track) track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: 'smooth' })
  }

  return (
    <div className={`scroll-rail ${className}`.trim()}>
      <button type='button' className='scroll-rail__button scroll-rail__button--prev' onClick={() => scroll(-1)}
        aria-label={`Scroll ${label} back`} hidden={edges.start}>
        <Icon name='chevronLeft' size={18} strokeWidth={2} />
      </button>
      <div ref={trackRef} className='scroll-rail__track' role='region' aria-label={label} tabIndex={0}>
        {children}
      </div>
      <button type='button' className='scroll-rail__button scroll-rail__button--next' onClick={() => scroll(1)}
        aria-label={`Scroll ${label} forward`} hidden={edges.end}>
        <Icon name='chevronRight' size={18} strokeWidth={2} />
      </button>
    </div>
  )
}

ScrollRail.propTypes = {
  children: PropTypes.node,
  label: PropTypes.string.isRequired,
  className: PropTypes.string
}

const ProductRail = ({ id, title, highlight, eyebrow, products, to = '/collection', linkLabel = 'View all' }) => {
  if (!products.length) return null
  return (
    <section className='shop-section' aria-labelledby={id}>
      <SectionHeading id={id} title={title} highlight={highlight} eyebrow={eyebrow} to={to} linkLabel={linkLabel} />
      <ScrollRail label={`${title} ${highlight || ''}`.trim()} className='scroll-rail--products'>
        {products.map(product => (
          <div key={product._id} className='scroll-rail__item'>
            <ProductItem product={product} />
          </div>
        ))}
      </ScrollRail>
    </section>
  )
}

ProductRail.propTypes = {
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlight: PropTypes.string,
  eyebrow: PropTypes.string,
  products: PropTypes.arrayOf(PropTypes.shape({ _id: PropTypes.string.isRequired })).isRequired,
  to: PropTypes.string,
  linkLabel: PropTypes.string
}

export default ProductRail
