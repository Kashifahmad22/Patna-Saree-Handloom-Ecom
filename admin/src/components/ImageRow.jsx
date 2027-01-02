import PropTypes from 'prop-types'
import { MAX_ALT_TEXT_LENGTH, altTextError } from '../utils/productImages'

const IMAGE_ROLES = [
  ['primary', 'Primary'], ['full-saree', 'Full saree'], ['border', 'Border'], ['pallu', 'Pallu'],
  ['blouse', 'Blouse'], ['detail', 'Detail'], ['lifestyle', 'Lifestyle'], ['other', 'Other']
]

// One photo of the product: order, main photo, description and the colour it belongs to.
const ImageRow = ({ kind, position, src, image, index, total, skus = [], onRole, onAlt, onVariant, onMove, onRemove }) => {
  const error = altTextError(position, image.altText)
  const isPrimary = image.role === 'primary'
  return (
    <div className='flex w-full min-w-0 flex-col gap-3 rounded-xl border p-3 sm:flex-row' data-testid='image-row'>
      <img className='h-32 w-24 shrink-0 bg-gray-100 object-cover' src={src} alt={image.altText || ''} />
      <div className='grid min-w-0 flex-1 gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <strong className='text-sm'>Image {position}{kind === 'upload' ? ' (new)' : ''}</strong>
          {isPrimary && <span className='border border-amber-600 bg-amber-50 px-2 py-0.5 text-xs text-amber-900'>Primary image</span>}
        </div>
        {error && <p role='alert' className='text-sm text-red-700'>{error}</p>}
        <div className='flex flex-wrap items-end gap-2'>
          {!isPrimary && (
            <button type='button' onClick={() => onRole(kind, index, 'primary')} className='admin-button admin-button--ghost'>
              Make primary
            </button>
          )}
          <button type='button' disabled={index === 0} onClick={() => onMove(index, index - 1)}
            aria-label={`Move up (image ${position})`} className='admin-button admin-button--ghost'>Move up</button>
          <button type='button' disabled={index === total - 1} onClick={() => onMove(index, index + 1)}
            aria-label={`Move down (image ${position})`} className='admin-button admin-button--ghost'>Move down</button>
          <button type='button' onClick={() => onRemove(index)} aria-label={`Remove (image ${position})`}
            className='admin-button admin-button--ghost'>Remove</button>
        </div>
        <details className='small-fold'>
          <summary>Photo options (optional)</summary>
          <div className='grid gap-2'>
            <label className='grid min-w-0 gap-1 text-sm'>Alt text (optional)
            <input value={image.altText || ''} maxLength={MAX_ALT_TEXT_LENGTH + 40}
              onChange={event => onAlt(index, event.target.value)} aria-invalid={Boolean(error)}
              placeholder='Describe what the image shows' className='w-full min-w-0 px-3 py-2' />
          </label>
            <div className='flex flex-wrap gap-2'>
              <label className='grid gap-1 text-sm'>Image type
                <select value={image.role || 'other'} onChange={event => onRole(kind, index, event.target.value)}
                  className='px-3 py-2'>
                  {IMAGE_ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className='grid gap-1 text-sm'>Colour / variant
                <select value={image.variantSku || ''} onChange={event => onVariant(kind, index, event.target.value)}
                  className='px-3 py-2'>
                  <option value=''>All variants (shared)</option>
                  {skus.map(sku => <option key={sku} value={sku}>{sku}</option>)}
                </select>
              </label>
            </div>
          </div>
        </details>
      </div>
    </div>
  )
}

ImageRow.propTypes = {
  kind: PropTypes.oneOf(['saved', 'upload']).isRequired,
  position: PropTypes.number.isRequired,
  src: PropTypes.string.isRequired,
  image: PropTypes.shape({ role: PropTypes.string, altText: PropTypes.string, variantSku: PropTypes.string }).isRequired,
  index: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  skus: PropTypes.arrayOf(PropTypes.string),
  onVariant: PropTypes.func.isRequired,
  onRole: PropTypes.func.isRequired,
  onAlt: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired
}

export default ImageRow
