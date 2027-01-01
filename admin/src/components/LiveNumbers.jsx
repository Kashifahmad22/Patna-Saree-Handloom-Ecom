import PropTypes from 'prop-types'
import { BOUGHT_OPTIONS, previewText } from '../utils/liveNumbers'

const LiveNumbers = ({ showViewing, boughtWindow, onChange }) => {
  const preview = previewText({ showViewing, boughtWindow })
  return (
    <section className='admin-card grid gap-3'>
      <h2 className='font-medium'>Bought and viewing numbers</h2>
      <label className='grid gap-1 sm:max-w-xs'>
        <span className='text-sm font-medium'>How many people bought this</span>
        <select value={boughtWindow} className='px-3 py-2' onChange={event => onChange({ boughtWindow: event.target.value })}>
          {BOUGHT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className='flex items-center gap-3 text-sm font-medium'>
        <input type='checkbox' checked={showViewing} onChange={event => onChange({ showViewing: event.target.checked })} />
        How many people are viewing it now
      </label>
      {preview.length > 0 && (
        <div>
          <p className='text-sm text-gray-600'>On the product page it looks like this (example numbers):</p>
          <p className='live-preview'>{preview.map(part => <span key={part}>{part}</span>)}</p>
        </div>
      )}
      <p className='text-sm text-gray-600'>
        The website fills in the real numbers itself, from open product pages and confirmed orders. The bought number appears after the first order.
      </p>
    </section>
  )
}

LiveNumbers.propTypes = {
  showViewing: PropTypes.bool.isRequired,
  boughtWindow: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired
}

export default LiveNumbers
