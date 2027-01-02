import PropTypes from 'prop-types'
import StockAdjuster from './StockAdjuster'

// The codes, pieces in stock and options of one product. Stock of a saved code changes only through StockAdjuster.
const StockFields = ({ token, editId, variants, onVariant, onOption, onVariants, onStock }) => {
  const deactivateVariant = index => {
    const variant = variants[index]
    if (!window.confirm(`Deactivate SKU ${variant.sku}? It will stop being sold once you save. Order history and stock records are kept, and you can reactivate it later.`)) return
    onVariant(index, 'active', false)
  }

  return (
  <section className='admin-card grid gap-3'>
    <h2 className='font-medium'>Stock</h2>
    {variants.map((variant, index) => {
      const saved = Boolean(variant._id)
      const inactive = variant.active === false
      return (
      <div key={variant._id || index} className={`grid gap-2 rounded-xl border p-3 ${inactive ? 'bg-gray-50' : ''}`}>
      <div className='flex flex-wrap gap-3 items-end'>
        <label className='grid gap-1'>Product code (SKU)
          <input readOnly={saved} placeholder='Leave blank to create one' value={variant.sku} onChange={event => onVariant(index, 'sku', event.target.value)}
            className={`px-3 py-2 ${saved ? 'bg-gray-100 text-gray-600' : ''}`} />
        </label>
        {saved ? (
          <span className={`px-2 py-1 text-xs border ${inactive ? 'text-gray-600' : 'text-green-800'}`}>
            {inactive ? 'Inactive' : 'Active'}
          </span>
        ) : (
          <label className='grid gap-1'>Initial stock
            <input required min='0' step='1' type='number' value={variant.stockOnHand}
              onChange={event => onVariant(index, 'stockOnHand', event.target.value)} className='px-3 py-2' />
          </label>
        )}
        {saved ? (
          inactive ? (
            <button type='button' onClick={() => onVariant(index, 'active', true)}
              className='admin-button admin-button--ghost'>Reactivate SKU</button>
          ) : (
            <button type='button' onClick={() => deactivateVariant(index)}
              className='admin-button admin-button--ghost'>Deactivate SKU</button>
          )
        ) : variants.length > 1 && (
          <button type='button'
            onClick={() => onVariants(current => current.filter((_, i) => i !== index))}
            className='admin-button admin-button--ghost'>Remove new SKU</button>
        )}
      </div>
      <details className='small-fold' open={index > 0 || saved}>
        <summary>Colour, size or a different price (optional)</summary>
        <div className='flex flex-wrap items-end gap-3'>
          <label className='grid gap-1'>Price override (₹, optional)
            <input min='0' step='0.01' type='number' value={variant.priceOverride || ''}
              onChange={event => onVariant(index, 'priceOverride', event.target.value)} className='px-3 py-2' />
          </label>
          <label className='grid gap-1'>Option (optional)
            <input value={Object.keys(variant.options || {})[0] || ''}
              onChange={event => onOption(index, 'name', event.target.value)}
              className='px-3 py-2' placeholder='Colour / size' />
          </label>
          <label className='grid gap-1'>Option value
            <input value={Object.values(variant.options || {})[0] || ''}
              onChange={event => onOption(index, 'value', event.target.value)}
              className='px-3 py-2' placeholder='Red / Standard' />
          </label>
        </div>
      </details>
      {saved && editId && (
        <StockAdjuster token={token} productId={editId} variant={variant} onUpdated={onStock} />
      )}
      </div>
      )
    })}
    <button type='button' onClick={() => onVariants(current => [...current, { sku: '', stockOnHand: '', options: {} }])} className='admin-button admin-button--ghost w-fit'>Add SKU / variant</button>
  </section>
  )
}

StockFields.propTypes = {
  token: PropTypes.string.isRequired,
  editId: PropTypes.string,
  variants: PropTypes.arrayOf(PropTypes.object).isRequired,
  onVariant: PropTypes.func.isRequired,
  onOption: PropTypes.func.isRequired,
  onVariants: PropTypes.func.isRequired,
  onStock: PropTypes.func.isRequired
}

export default StockFields
