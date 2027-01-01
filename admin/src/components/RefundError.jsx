import PropTypes from 'prop-types'

// Why a refund was refused, with the way out when the payment was only a test.
const RefundError = ({ error, canCloseTest, busy, onCloseTest }) => error && (
  <div role='alert' className='grid justify-items-start gap-2 text-red-700'>
    <p>{error}</p>
    {canCloseTest && (
      <button type='button' className='admin-button admin-button--ghost' disabled={busy} onClick={onCloseTest}>
        It was a test payment: close this order
      </button>
    )}
  </div>
)

RefundError.propTypes = {
  error: PropTypes.string,
  canCloseTest: PropTypes.bool,
  busy: PropTypes.bool,
  onCloseTest: PropTypes.func.isRequired
}

export default RefundError
