import { BLANK_DECLARATIONS, toDeclarationsPayload } from './declarations.js'
import { cleanAttributes } from './productAttributes.js'
import { imageProblems } from './productImages.js'
import { makeSku } from './productSteps.js'

export const MAX_IMAGES = 12

// Saved SKUs are tracked by id; stock figures change only through the stock endpoint, so they are not "edits".
export const formSnapshot = (product, collectionTags) => JSON.stringify({
  product: {
    ...product,
    variants: (product.variants || []).map(variant => {
      if (!variant._id) return variant
      const copy = { ...variant }
      delete copy.stockOnHand
      delete copy.reserved
      return copy
    })
  },
  collectionTags
})

export const blankProduct = () => ({
  name: '',
  slug: '',
  description: '',
  productType: 'saree',
  category: 'Sarees',
  subCategory: '',
  collections: [],
  price: '',
  mrp: '',
  status: 'draft',
  bestseller: false,
  fastSelling: false,
  showViewing: true,
  boughtWindow: '30d',
  declarations: { ...BLANK_DECLARATIONS },
  details: {
    fabric: '',
    composition: '',
    variety: '',
    weavingTechnique: '',
    texture: '',
    fabricFinish: '',
    weightCategory: '',
    opacity: '',
    drape: '',
    fabricFeel: '',
    seasonalSuitability: '',
    origin: '',
    colour: '',
    pattern: '',
    border: '',
    pallu: '',
    zariType: '',
    decorativeWork: '',
    printTechnique: '',
    designStyle: '',
    occasion: '',
    sareeLength: '',
    careInstructions: '',
    whatsIncluded: '',
    blousePieceIncluded: null,
    blousePieceType: '',
    blouseFabric: '',
    blouseColour: '',
    blouseLength: '',
    blousePattern: '',
    blouseStitching: '',
    specifications: []
  },
  variants: [{ sku: '', stockOnHand: '', options: {} }],
  images: []
})

const paiseFromRupees = value => {
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.round(amount * 100) : NaN
}

const rupeesFromPaise = paise => (paise / 100).toFixed(2)

// The stored product as the form shows it: prices in rupees and every field present.
export const productFromServer = found => ({
  ...blankProduct(),
  ...found,
  price: rupeesFromPaise(found.pricePaise),
  mrp: found.mrpPaise ? rupeesFromPaise(found.mrpPaise) : '',
  showViewing: found.showViewing === true,
  boughtWindow: found.boughtWindow || '',
  details: { ...blankProduct().details, ...found.details },
  declarations: { ...BLANK_DECLARATIONS, ...found.declarations, countryOfOrigin: found.declarations?.countryOfOrigin || 'India' },
  variants: found.variants?.map(variant => ({
    ...variant,
    priceOverride: variant.priceOverridePaise == null ? '' : rupeesFromPaise(variant.priceOverridePaise),
    options: variant.options || {}
  })) || [],
  images: found.images || []
})

// A variant has one option, for example Colour: Red. part is 'name' or 'value'.
export const changeOption = (variant, part, text) => {
  const [oldName, oldValue] = Object.entries(variant.options || {})[0] || ['', '']
  const name = part === 'name' ? text : oldName
  return { ...variant, options: name ? { [name]: part === 'value' ? text : oldValue } : {} }
}

const noOverride = variant => variant.priceOverride === '' || variant.priceOverride === undefined

// Checks the form and turns it into what the server expects: { payload }, or { error, step } where step is the part of
// the form in which the problem can be put right.
export const prepareProduct = ({ product, uploads, collectionTags, savedDetails, savedImages }) => {
  const problem = (step, error) => ({ step, error })
  const published = product.status === 'published'
  const images = [...product.images, ...uploads]

  const pricePaise = paiseFromRupees(product.price === '' ? NaN : product.price)
  const mrpPaise = product.mrp === '' ? null : paiseFromRupees(product.mrp)
  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0 ||
    (mrpPaise !== null && (!Number.isSafeInteger(mrpPaise) || mrpPaise < pricePaise))) {
    return problem(3, 'Enter a valid price and MRP in rupees.')
  }
  if (images.length === 0) return problem(1, 'Add at least one product image before saving.')
  if (images.length > MAX_IMAGES) return problem(1, `A product can have up to ${MAX_IMAGES} images.`)
  if (published && !images.some(image => image.role === 'primary')) {
    return problem(1, 'Select a primary product image before publishing.')
  }
  if (published && product.productType === 'saree' && typeof product.details.blousePieceIncluded !== 'boolean') {
    return problem(2, 'Specify whether the blouse piece is included before publishing.')
  }
  if (published && product.variants.every(variant => variant.active === false)) {
    return problem(3, 'At least one active SKU is required before publishing.')
  }

  const skus = product.variants.map(variant => variant.sku.trim().toUpperCase() || makeSku())
  if (skus.some(sku => !/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku))) {
    return problem(3, 'Each variant needs a SKU with 2–40 letters, numbers, dots, underscores, or hyphens.')
  }
  if (new Set(skus).size !== skus.length) return problem(3, 'Each product variant must have a unique SKU.')
  if (product.variants.some(variant =>
    !Number.isSafeInteger(Number(variant.stockOnHand)) || Number(variant.stockOnHand) < 0)) {
    return problem(3, 'Variant stock must be a non-negative whole number.')
  }
  if (product.variants.some(variant => {
    const option = Object.entries(variant.options || {})[0]
    return option && (!option[0].trim() || !option[1].trim())
  })) {
    return problem(3, 'Complete both the option name and value, or leave both blank.')
  }
  if (product.variants.some(variant => {
    if (noOverride(variant)) return false
    const override = paiseFromRupees(variant.priceOverride)
    return !Number.isSafeInteger(override) || override < 0 || (mrpPaise !== null && override > mrpPaise)
  })) {
    return problem(3, 'Enter a valid variant price no greater than the product MRP.')
  }

  const attributes = cleanAttributes(product.details, savedDetails)
  if (attributes.errors.length > 0) return problem(2, attributes.errors[0])
  const photoProblems = imageProblems(product.images, uploads, savedImages)
  if (photoProblems.length > 0) return problem(1, photoProblems[0])

  const payload = {
    ...product,
    collections: [...new Set(collectionTags.split(',').map(tag => tag.trim()).filter(Boolean))],
    pricePaise,
    mrpPaise,
    declarations: toDeclarationsPayload(product.declarations),
    details: {
      ...attributes.details,
      specifications: (product.details.specifications || []).filter(specification =>
        specification.label?.trim() && specification.value?.trim())
    },
    variants: product.variants.map((variant, index) => {
      const sent = {
        ...variant,
        sku: variant._id ? variant.sku : skus[index],
        stockOnHand: Number(variant.stockOnHand),
        priceOverridePaise: noOverride(variant) ? null : paiseFromRupees(variant.priceOverride)
      }
      delete sent.priceOverride
      return sent
    })
  }
  delete payload.price
  delete payload.mrp
  delete payload.lowStock
  return { payload }
}
