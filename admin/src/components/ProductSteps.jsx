import PropTypes from 'prop-types'
import { PRODUCT_STEPS } from '../utils/productSteps'

export const Step = ({ number, current, children }) => (
  <div data-step={number} className={`product-step ${number === current ? 'is-current' : ''}`}>{children}</div>
)
Step.propTypes = { number: PropTypes.number.isRequired, current: PropTypes.number.isRequired, children: PropTypes.node }

// The progress line and the Back and Next buttons exist only on a phone. Saving is the same button everywhere.
const ProductSteps = ({ step, onStep, saving, editing, children }) => {
  const last = PRODUCT_STEPS.length
  const save = saving ? 'Saving…' : editing ? 'Save changes' : 'Save product'
  return (
    <>
      <div className='step-progress'>
        <p aria-live='polite'><strong>{PRODUCT_STEPS[step - 1]}</strong><span>Step {step} of {last}</span></p>
        <div>
          {PRODUCT_STEPS.map((title, index) => (
            <button key={title} type='button' aria-label={`Step ${index + 1}: ${title}`} aria-current={index + 1 === step ? 'step' : undefined}
              className={index < step ? 'is-done' : ''} onClick={() => onStep(index + 1)} />
          ))}
        </div>
      </div>
      {children}
      <div className='step-actions'>
        {step > 1 && <button type='button' className='admin-button admin-button--ghost step-actions__phone' onClick={() => onStep(step - 1)}>Back</button>}
        {/* Separate keys: a tap on Next must never become a tap on Save. */}
        {step < last && <button key='next' type='button' className='admin-button admin-button--primary step-actions__phone' onClick={() => onStep(step + 1)}>Next</button>}
        <button key='save' type='submit' disabled={saving}
          className={`admin-button ${step < last && editing ? 'admin-button--ghost step-actions__early' : 'admin-button--primary'} ${step < last && !editing ? 'step-actions__wide' : ''}`}>{save}</button>
      </div>
    </>
  )
}

ProductSteps.propTypes = {
  step: PropTypes.number.isRequired,
  onStep: PropTypes.func.isRequired,
  saving: PropTypes.bool.isRequired,
  editing: PropTypes.bool.isRequired,
  children: PropTypes.node
}

export default ProductSteps
