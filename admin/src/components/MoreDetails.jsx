import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'

// Optional fields stay folded until wanted. The section opens by itself when something inside needs checking.
const MoreDetails = ({ unchecked, children }) => {
  const [open, setOpen] = useState(unchecked > 0)
  useEffect(() => { if (unchecked > 0) setOpen(true) }, [unchecked])
  return (
    <details className='more-details' open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className='admin-card'>
        <span className='font-medium'>More details (optional)</span>
        <span className='text-sm text-gray-600'>
          {unchecked > 0 ? `${unchecked} to check` : 'Saree details, collections, specifications and badges'}
        </span>
      </summary>
      <div className='more-details__body'>{children}</div>
    </details>
  )
}

MoreDetails.propTypes = { unchecked: PropTypes.number.isRequired, children: PropTypes.node.isRequired }

export default MoreDetails
