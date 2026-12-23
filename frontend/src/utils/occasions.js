import { getProductImage } from './productDisplay.js'

const PREFERRED_ORDER = ['Wedding', 'Festive', 'Haldi & Mehendi', 'Party', 'Office', 'Casual']

// Occasions come only from the `occasion` detail of published products, so every tile leads to real stock.
export const occasionsFromProducts = products => {
  const byOccasion = new Map()
  for (const product of products || []) {
    const occasion = typeof product.details?.occasion === 'string' ? product.details.occasion.trim() : ''
    if (!occasion) continue
    const entry = byOccasion.get(occasion) || { name: occasion, count: 0, product: null }
    entry.count += 1
    if (!entry.product && getProductImage(product)) entry.product = product
    byOccasion.set(occasion, entry)
  }
  const rank = name => {
    const index = PREFERRED_ORDER.indexOf(name)
    return index === -1 ? PREFERRED_ORDER.length : index
  }
  return [...byOccasion.values()]
    .filter(entry => entry.product)
    .sort((a, b) => rank(a.name) - rank(b.name) || b.count - a.count)
    .slice(0, 6)
}
