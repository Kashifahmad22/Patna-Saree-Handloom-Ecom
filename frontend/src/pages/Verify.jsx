import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'

// Legacy return URL from an older payment flow. Nothing is confirmed here, so send shoppers somewhere useful:
// their orders (where a completed payment shows up) or back to the bag to try again.
const Verify = () => (
  <main className='shopping-page'>
    <PageHeading eyebrow='Payment' title='We couldn’t confirm a payment here' />
    <EmptyState title='Check your orders'
      text='If you completed a payment, your order will appear in My orders. Otherwise, go back to your bag and try again.'>
      <Link to='/orders' className='button button--wine'>View my orders</Link>
      <Link to='/cart' className='button button--outline'>Back to bag</Link>
    </EmptyState>
  </main>
)

export default Verify
