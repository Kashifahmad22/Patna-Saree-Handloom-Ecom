import { Link } from 'react-router-dom'

// Legacy return URL from an older payment flow. Nothing is confirmed here, so send shoppers somewhere useful:
// their orders (where a completed payment shows up) or back to the bag to try again.
const Verify = () => (
    <main className='shopping-page'>
        <div className='catalogue-empty text-center'>
            <p className='eyebrow'>Payment</p>
            <h1>We couldn&apos;t confirm a payment on this page</h1>
            <p>If you completed a payment, your order will appear in My orders. Otherwise, go back to your bag and try again.</p>
            <div className='mt-5 flex flex-wrap justify-center gap-3'>
                <Link to='/orders' className='button button--wine'>View my orders</Link>
                <Link to='/cart' className='button'>Back to bag</Link>
            </div>
        </div>
    </main>
)

export default Verify
