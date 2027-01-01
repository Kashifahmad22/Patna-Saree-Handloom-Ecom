import { useId } from 'react'
import PropTypes from 'prop-types'
import { MARK_LABELS } from '../utils/productAssist'

export const FieldMark = ({ mark }) => (mark ? <span className='field-mark'>{MARK_LABELS[mark]}</span> : null)
FieldMark.propTypes = { mark: PropTypes.string }

// A text field that offers values used on earlier products and shows when its value was filled in automatically.
const AssistField = ({ label, value, onChange, mark, suggestions = [], rows, children, ...rest }) => {
  const listId = useId()
  const className = `w-full min-w-0 px-3 py-2 ${mark ? 'field-unchecked' : ''}`
  return (
    <label className='grid min-w-0 content-start gap-1'>
      <span className='flex flex-wrap items-center gap-2'>{label}<FieldMark mark={mark} /></span>
      {rows
        ? <textarea value={value || ''} rows={rows} onChange={event => onChange(event.target.value)} className={className} {...rest} />
        : <input value={value || ''} list={suggestions.length ? listId : undefined}
          onChange={event => onChange(event.target.value)} className={className} {...rest} />}
      {suggestions.length > 0 && (
        <datalist id={listId}>{suggestions.map(item => <option key={item} value={item} />)}</datalist>
      )}
      {children}
    </label>
  )
}

AssistField.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  mark: PropTypes.string,
  suggestions: PropTypes.arrayOf(PropTypes.string),
  rows: PropTypes.number,
  children: PropTypes.node
}

export default AssistField
