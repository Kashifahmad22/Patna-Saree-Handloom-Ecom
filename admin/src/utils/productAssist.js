// Ways to fill the product form without typing: an AI draft, a saved supplier, or a copy of an earlier product.
// Every value filled this way carries a mark until the admin edits it or confirms it. Marks are keyed by field
// path, for example "name", "details.colour" or "declarations.hsnCode".
export const MARK_LABELS = { ai: 'AI draft – check', copied: 'Copied – check', supplier: 'From supplier – check' }

const IDENTITY_FIELDS = ['makerRole', 'makerName', 'makerAddress', 'countryOfOrigin', 'importerName', 'importerAddress']
const isBlank = value => value === undefined || value === null || (typeof value === 'string' && value.trim() === '')

export const withoutMark = (marks, path) => {
  if (!marks[path]) return marks
  const next = { ...marks }
  delete next[path]
  return next
}

export const marksInside = (marks, paths) => paths.filter(path => marks[path]).length

// The form shows saree fields only for sarees and blouse fields only when a blouse piece is included.
export const visibleDraft = (product, draft) => ({
  ...draft,
  details: Object.fromEntries(Object.entries(draft.details || {}).filter(([field]) =>
    field === 'fabric' || field === 'colour' ||
    (product.productType === 'saree' && (!field.startsWith('blouse') || product.details.blousePieceIncluded === true))))
})

// Typed or confirmed values are never replaced. An unchecked AI or copied value may be, so the button can be used again.
export const applyDraft = (product, marks, draft) => {
  const next = { ...product, details: { ...product.details }, declarations: { ...product.declarations } }
  const nextMarks = { ...marks }
  let count = 0
  const fill = (target, field, path, value) => {
    if (isBlank(value)) return
    if (!isBlank(target[field]) && !['ai', 'copied'].includes(marks[path])) return
    target[field] = value
    nextMarks[path] = 'ai'
    count += 1
  }
  fill(next, 'name', 'name', draft.name)
  fill(next, 'description', 'description', draft.description)
  for (const group of ['details', 'declarations']) {
    for (const [field, value] of Object.entries(draft[group] || {})) fill(next[group], field, `${group}.${field}`, value)
  }
  return { product: next, marks: nextMarks, count }
}

// The maker and importer change together, so two suppliers can never be mixed. Size, HSN and GST only fill blanks.
export const applySupplier = (product, marks, supplier) => {
  const declarations = { ...product.declarations }
  const nextMarks = { ...marks }
  for (const [field, value] of Object.entries(supplier)) {
    const path = `declarations.${field}`
    const identity = IDENTITY_FIELDS.includes(field)
    if (!identity && (isBlank(value) || !isBlank(declarations[field]))) continue
    declarations[field] = value ?? ''
    if (isBlank(value)) delete nextMarks[path]
    else nextMarks[path] = 'supplier'
  }
  if (!('importerName' in supplier)) Object.assign(declarations, { importerName: '', importerAddress: '' })
  return { product: { ...product, declarations }, marks: nextMarks }
}

// Photos, SKU, stock, price, name and colour belong to one piece, so they start blank.
export const copyProduct = (found, blank) => {
  const marks = {}
  const copyGroup = (group, skip = []) => Object.fromEntries(Object.entries(blank[group]).map(([field, empty]) => {
    const value = found[group]?.[field]
    if (skip.includes(field) || isBlank(value) || (Array.isArray(value) && value.length === 0)) return [field, empty]
    marks[`${group}.${field}`] = 'copied'
    return [field, value]
  }))
  const product = {
    ...blank,
    description: found.description || '',
    productType: found.productType || blank.productType,
    category: found.category || blank.category,
    subCategory: found.subCategory || '',
    details: copyGroup('details', ['colour']),
    declarations: copyGroup('declarations')
  }
  if (product.description) marks.description = 'copied'
  return { product, marks }
}
