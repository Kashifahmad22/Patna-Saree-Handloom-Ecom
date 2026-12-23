import { getProductImage } from './productDisplay.js'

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
