import { useContext } from 'react'
import { ShopContext } from '../context/ShopContext'

// How online payment works, how it is kept safe and who to ask. Shown only where online payment is offered.
const PaymentHelp = () => {
  const { siteSettings } = useContext(ShopContext)
  if (!siteSettings.checkout?.prepaidAvailable) return null
  return (
    <details className='payment-help'>
      <summary>Payment safety and help</summary>
      <ul>
        <li><strong>Ways to pay:</strong> UPI, cards or netbanking. There is no extra fee for any of them.</li>
        <li><strong>Safety:</strong> you pay in Razorpay&apos;s secure window. We never see your card number, CVV or UPI PIN, and nobody from our shop will ask you for an OTP.</li>
        <li><strong>Money left your account but the order is not confirmed?</strong> Check My orders first, then contact us with the payment reference.</li>
        <li><strong>Charge-back:</strong> if a payment was wrong or not made by you, you can also ask your bank or card company to reverse it.</li>
        <li><strong>Razorpay:</strong> for a problem with the payment itself, see <a href='https://razorpay.com/support/' target='_blank' rel='noreferrer'>Razorpay support</a>.</li>
      </ul>
    </details>
  )
}

export default PaymentHelp
