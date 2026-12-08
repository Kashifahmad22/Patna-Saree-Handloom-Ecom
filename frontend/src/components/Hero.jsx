import { useCallback, useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Icon from './Icons'
import OptimizedImage from './OptimizedImage'
import { cloudinaryUrl } from '../utils/images'
import { getProductImage } from '../utils/productDisplay'

const ROTATE_MS = 6500

const isInternal = url => typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')

// Slides come from Storefront Settings. Until the store adds its own, the latest product photos are used.
export const buildHeroSlides = (configured, products, brand) => {
  if (Array.isArray(configured) && configured.length > 0) return configured.slice(0, 6)
  return (products || [])
    .map(product => ({ product, image: getProductImage(product) }))
    .filter(item => item.image)
    .slice(0, 3)
    .map(({ product, image }, index) => ({
      imageUrl: image.url,
      imageAlt: image.altText || product.name,
      eyebrow: index === 0 ? brand.tagline : 'From our collection',
      title: index === 0 ? 'Elegance' : product.name,
      highlight: index === 0 ? 'redefined' : '',
      text: index === 0 ? 'Sarees and ethnic wear chosen for every celebration.' : '',
      ctaLabel: index === 0 ? 'Shop the collection' : 'View this piece',
      ctaUrl: index === 0 ? '/collection' : `/product/${product.slug || product._id}`
    }))
}

const backdropUrl = url => cloudinaryUrl(url, 'f_auto,q_auto,w_900,e_blur:1200') || url

const SlideCta = ({ slide }) => {
  if (!slide.ctaLabel || !slide.ctaUrl) return null
  const content = <>{slide.ctaLabel}<Icon name='arrowRight' size={16} strokeWidth={2} /></>
  return isInternal(slide.ctaUrl)
    ? <Link to={slide.ctaUrl} className='hero-carousel__cta'>{content}</Link>
    : <a href={slide.ctaUrl} className='hero-carousel__cta' target='_blank' rel='noopener noreferrer'>{content}</a>
}

SlideCta.propTypes = {
  slide: PropTypes.shape({ ctaLabel: PropTypes.string, ctaUrl: PropTypes.string }).isRequired
}

const Hero = ({ slides: configuredSlides, products, brand }) => {
  const slides = useMemo(() => buildHeroSlides(configuredSlides, products, brand), [configuredSlides, products, brand])
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const count = slides.length

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!query) return undefined
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])

  useEffect(() => { if (active >= count) setActive(0) }, [active, count])

  const go = useCallback(step => setActive(current => (current + step + count) % count), [count])

  useEffect(() => {
    if (count < 2 || paused || hovered || reducedMotion) return undefined
    const timer = window.setTimeout(() => go(1), ROTATE_MS)
    return () => window.clearTimeout(timer)
  }, [active, count, paused, hovered, reducedMotion, go])

  if (count === 0) {
    return (
      <section className='hero-carousel hero-carousel--empty' aria-label='Welcome'>
        <div className='hero-carousel__copy'>
          <p className='hero-carousel__eyebrow'>{brand.tagline}</p>
          <h1 className='hero-carousel__title'>{brand.publicName}</h1>
          <Link to='/collection' className='hero-carousel__cta'>Explore the collection<Icon name='arrowRight' size={16} strokeWidth={2} /></Link>
        </div>
      </section>
    )
  }

  return (
    <section
      className='hero-carousel'
      aria-roledescription='carousel'
      aria-label='Featured collections'
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      {slides.map((slide, index) => {
        const isActive = index === active
        const Title = index === 0 ? 'h1' : 'h2'
        return (
          <div
            key={`${slide.imageUrl}-${index}`}
            className={`hero-carousel__slide ${isActive ? 'is-active' : ''}`}
            role='group'
            aria-roledescription='slide'
            aria-label={`${index + 1} of ${count}`}
            aria-hidden={!isActive}
            {...(!isActive ? { inert: '' } : {})}
          >
            <div className='hero-carousel__backdrop' style={{ backgroundImage: `url("${backdropUrl(slide.imageUrl)}")` }} aria-hidden='true' />
            <div className='hero-carousel__inner'>
              <div className='hero-carousel__copy'>
                {slide.eyebrow && <p className='hero-carousel__eyebrow'>{slide.eyebrow}</p>}
                <Title className='hero-carousel__title'>
                  {slide.title}{slide.highlight && <><br /><span>{slide.highlight}</span></>}
                </Title>
                {slide.text && <p className='hero-carousel__text'>{slide.text}</p>}
                <SlideCta slide={slide} />
              </div>
              <div className='hero-carousel__media'>
                <OptimizedImage src={slide.imageUrl} alt={slide.imageAlt || `${slide.title} ${slide.highlight}`.trim()}
                  priority={index === 0} widths={[420, 640, 860]} sizes='(min-width: 1024px) 34vw, 80vw' />
              </div>
            </div>
          </div>
        )
      })}

      {count > 1 && (
        <div className='hero-carousel__controls'>
          <button type='button' className='hero-carousel__arrow' onClick={() => go(-1)} aria-label='Previous slide'>
            <Icon name='chevronLeft' size={18} strokeWidth={2} />
          </button>
          <div className='hero-carousel__dots'>
            {slides.map((slide, index) => (
              <button key={index} type='button' className={`hero-carousel__dot ${index === active ? 'is-active' : ''}`}
                onClick={() => setActive(index)} aria-label={`Show slide ${index + 1} of ${count}`}
                aria-current={index === active ? 'true' : undefined} />
            ))}
          </div>
          <button type='button' className='hero-carousel__arrow' onClick={() => go(1)} aria-label='Next slide'>
            <Icon name='chevronRight' size={18} strokeWidth={2} />
          </button>
          {!reducedMotion && (
            <button type='button' className='hero-carousel__pause' onClick={() => setPaused(value => !value)}
              aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>
              {paused ? '▶' : '❚❚'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

const slideShape = PropTypes.shape({
  imageUrl: PropTypes.string.isRequired,
  imageAlt: PropTypes.string,
  eyebrow: PropTypes.string,
  title: PropTypes.string.isRequired,
  highlight: PropTypes.string,
  text: PropTypes.string,
  ctaLabel: PropTypes.string,
  ctaUrl: PropTypes.string
})

Hero.propTypes = {
  slides: PropTypes.arrayOf(slideShape),
  products: PropTypes.arrayOf(PropTypes.object),
  brand: PropTypes.shape({
    publicName: PropTypes.string.isRequired,
    tagline: PropTypes.string
  }).isRequired
}

export default Hero
