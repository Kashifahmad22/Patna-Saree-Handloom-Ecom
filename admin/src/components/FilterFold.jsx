import { useId, useState } from 'react'
import PropTypes from 'prop-types'
import AdminIcon from './AdminIcon'

// On a phone the filters wait behind a button, so the list itself comes first. Wider screens always show them.
const FilterFold = ({ children }) => {
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type='button' className='admin-button admin-button--ghost filter-fold__button' aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? 'Hide filters' : 'Filter and sort'} <AdminIcon name={open ? 'up' : 'down'} size={16} />
      </button>
      <div id={id} className={`filter-fold ${open ? 'is-open' : ''}`}>{children}</div>
    </>
  )
}

FilterFold.propTypes = { children: PropTypes.node }

export default FilterFold
