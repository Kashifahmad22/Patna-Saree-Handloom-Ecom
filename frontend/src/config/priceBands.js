import { getPriceSummary, getProductImage } from '../utils/productDisplay.js'

// "Shop by price" entry points. Bounds are whole rupees, matching the catalogue's minPrice/maxPrice URL filters.
export const PRICE_BANDS = [
  { key: 'under-1500', title: 'Under ₹1,500', note: 'Everyday drapes', max: 1499 },
  { key: '1500-3999', title: '₹1,500 – ₹3,999', note: 'Festive favourites', min: 1500, max: 3999 },
  { key: '4000-9999', title: '₹4,000 – ₹9,999', note: 'Occasion wear', min: 4000, max: 9999 },
  { key: '10000-plus', title: '₹10,000 & above', note: 'Heirloom & bridal', min: 10000 }
]

export const priceBandPath = band => {
  const params = new URLSearchParams()
  if (band.min !== undefined) params.set('minPrice', String(band.min))
  if (band.max !== undefined) params.set('maxPrice', String(band.max))
  params.set('sort', 'price-asc')
  return `/collection?${params}`
}

const inBand = (price, band) =>
  Number.isFinite(price) && (band.min === undefined || price >= band.min) && (band.max === undefined || price <= band.max)

// Only bands that would open onto real products are offered, each led by a photo of one of those products.
export const bandsWithProducts = (products = []) => PRICE_BANDS.map(band => {
  const matches = products.filter(product => inBand(getPriceSummary(product).price, band))
  return { ...band, path: priceBandPath(band), product: matches.find(product => getProductImage(product)) || null, count: matches.length }
}).filter(band => band.count > 0)
