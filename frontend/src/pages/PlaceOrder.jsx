import { useContext, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import PageHeading from '../components/PageHeading'
import PaymentHelp from '../components/PaymentHelp'
import CheckoutSummary from '../components/CheckoutSummary'
import Icon from '../components/Icons'
import { trustItems } from '../utils/trustItems'
import { ShopContext } from '../context/ShopContext'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { openRazorpayCheckout } from '../utils/razorpayCheckout'
import { formatInr, isPaymentConfirmed } from '../utils/orderDisplay'
import { validateCheckoutAddress } from '../utils/checkoutValidation'
import {
    clearPendingCheckout, isRecoverableOrder, readPendingCheckout, savePendingCheckout
} from '../utils/pendingCheckout'

const Field = ({ label, name, error, hint, type = 'text', ...inputProps }) => (
    <div className='checkout-field'>
        <label htmlFor={`checkout-${name}`}>{label}</label>
        <input id={`checkout-${name}`} name={name} type={type}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `checkout-${name}-error` : hint ? `checkout-${name}-hint` : undefined}
            {...inputProps} />
        {!error && hint && <small id={`checkout-${name}-hint`}>{hint}</small>}
        {error && <small id={`checkout-${name}-error`} className='checkout-field__error'>{error}</small>}
    </div>
)

Field.propTypes = {
    label: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    error: PropTypes.string,
    hint: PropTypes.string,
    type: PropTypes.string
}

const PlaceOrder = () => {
    const {
        navigate, backendUrl, token, cartItems, setCartItems, refreshCart, products, siteSettings, refreshPrices, couponCode, applyCoupon
    } = useContext(ShopContext)
    const [submitting, setSubmitting] = useState(false)
    const prepaidAvailable = Boolean(siteSettings.checkout.prepaidAvailable)
    // Paying online is the default whenever it is offered; cash on delivery stays available as the second choice.
    const [paymentMethod, setPaymentMethodState] = useState(prepaidAvailable ? 'Razorpay' : 'COD')
    const paymentChosen = useRef(false)
    const setPaymentMethod = method => {
        paymentChosen.current = true
        if (method === paymentMethod) return
        // A request key belongs to one choice: reusing it would bring back an order for the other amount.
        checkoutRequestKey.current = null
        clearPendingCheckout()
        setPaymentMethodState(method)
    }
    // Store settings can arrive after the page mounts: follow them until the shopper picks a method.
    useEffect(() => {
        if (paymentChosen.current) return
        setPaymentMethodState(prepaidAvailable ? 'Razorpay' : 'COD')
    }, [prepaidAvailable])
    // Reassurance under the order button, built only from what Storefront Settings actually offer.
    const checkoutTrust = trustItems(siteSettings).filter(item => item.icon !== 'loom' && item.icon !== 'sparkle').slice(0, 3)
    const [quote, setQuote] = useState(null)
    const [pendingPaymentOrder, setPendingPaymentOrder] = useState(null)
    const [whatsappOptIn, setWhatsappOptIn] = useState(false)
    const [errors, setErrors] = useState({})
    const checkoutRequestKey = useRef(null)
    const codCheckoutRequestKey = useRef(null)
    const submitLock = useRef(false)
    // Like the payment method, a coupon belongs to one request key: a new choice never brings back the earlier order.
    const keyCoupon = useRef(couponCode)
    useEffect(() => {
        if (keyCoupon.current === couponCode) return
        keyCoupon.current = couponCode
        if (pendingPaymentOrder) return
        checkoutRequestKey.current = null
        codCheckoutRequestKey.current = null
        clearPendingCheckout()
    }, [couponCode, pendingPaymentOrder])
    const [summaryState, setSummaryState] = useState('loading')
    // The live quote decides what is due now and what paying online saves.
    const codAvailable = quote?.codAvailable !== false
    const advancePaise = pendingPaymentOrder?.paymentMethod === 'COD'
        ? pendingPaymentOrder.amount
        : quote?.codAdvancePaise || 0
    const balancePaise = pendingPaymentOrder?.paymentMethod === 'COD'
        ? pendingPaymentOrder.balancePaise
        : quote ? quote.totalPaise - advancePaise : null
    // Without live prices only the percentage is known; the server works out the amount.
    const advancePercent = siteSettings.checkout.codAdvancePercent || 0
    const codNeedsAdvance = quote || pendingPaymentOrder ? advancePaise > 0 : advancePercent > 0
    const advanceText = advancePaise > 0 ? formatInr(advancePaise) : `${advancePercent}%`
    const needsAdvance = paymentMethod === 'COD' && codNeedsAdvance
    const discountPercent = siteSettings.checkout.onlineDiscountPercent || 0
    const onlineSavingPaise = quote?.onlineDiscountPaise || 0
    // Sent with the order so the server refuses it if a sale started or ended since this total was shown.
    const expectedTotalPaise = quote ? quote.totalPaise - (paymentMethod === 'Razorpay' ? onlineSavingPaise : 0) : undefined
    // Without a live quote the chosen code is sent and the server decides.
    const usedCoupon = (quote ? quote.coupon?.code : couponCode) || undefined
    const paysNow = paymentMethod === 'Razorpay' || needsAdvance
    useEffect(() => {
        if (!codAvailable && !pendingPaymentOrder) setPaymentMethodState('Razorpay')
    }, [codAvailable, pendingPaymentOrder])
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        street: '',
        city: '',
        state: '',
        zipcode: '',
        country: 'India',
        phone: ''
    })

    useEffect(() => {
        if (!token) navigate('/login', { replace: true, state: { from: '/place-order' } })
    }, [navigate, token])

    // The server removes only purchased quantities, so reload the cart rather than emptying it.
    const syncCart = async () => {
        if (refreshCart) await refreshCart()
        else setCartItems({})
    }

    // After a refresh, rebuild the pending payment from server state; stored ids are never trusted.
    useEffect(() => {
        if (!token) return undefined
        const stored = readPendingCheckout()
        if (!stored) return undefined
        if (stored.idempotencyKey) checkoutRequestKey.current = stored.idempotencyKey
        if (!stored.orderId) return undefined
        let cancelled = false
        ;(async () => {
            try {
                const list = await axios.post(`${backendUrl}/api/order/userorders`, {}, { headers: { token } })
                const order = (list.data.orders || []).find(item => item._id === stored.orderId)
                if (!isRecoverableOrder(order)) {
                    clearPendingCheckout()
                    checkoutRequestKey.current = null
                    return
                }
                const retry = await axios.post(`${backendUrl}/api/order/razorpay/retry`,
                    { orderId: stored.orderId }, { headers: { token } })
                if (cancelled) return
                if (!retry.data.success) throw new Error('not payable')
                paymentChosen.current = true
                setPaymentMethodState(order.paymentMethod)
                setPendingPaymentOrder(retry.data)
            } catch (error) {
                if (error.response) {
                    clearPendingCheckout()
                    checkoutRequestKey.current = null
                }
            }
        })()
        return () => { cancelled = true }
    }, [backendUrl, token])

    const onChangeHandler = event => {
        const { name, value } = event.target
        setFormData(data => ({ ...data, [name]: value }))
        setErrors(current => {
            if (!current[name]) return current
            const next = { ...current }
            delete next[name]
            return next
        })
    }

    const getOrderItems = () => {
        const items = []
        for (const productId of Object.keys(cartItems)) {
            for (const variantId of Object.keys(cartItems[productId])) {
                const quantity = cartItems[productId][variantId]
                const product = products.find(item => item._id === productId)
                const variant = product?.variants?.find(item => item._id === variantId)
                if (!variant || !Number.isSafeInteger(quantity) || quantity < 1) {
                    throw new Error('Your cart has an unavailable item. Please review it before ordering.')
                }
                items.push({ productId, variantId, quantity })
            }
        }
        if (items.length === 0) throw new Error('Your cart is empty.')
        return items
    }

    const openPayment = async paymentOrder => {
        setSubmitting(true)
        try {
            await openRazorpayCheckout({
                paymentOrder,
                onSuccess: async payment => {
                    try {
                        const response = await axios.post(
                            `${backendUrl}/api/order/verifyRazorpay`,
                            { orderId: paymentOrder.orderId, ...payment },
                            { headers: { token } }
                        )
                        if (isPaymentConfirmed(response.data)) {
                            applyCoupon?.('')
                            await syncCart()
                            setPendingPaymentOrder(null)
                            checkoutRequestKey.current = null
                            clearPendingCheckout()
                            toast.success(response.data.message || 'Payment confirmed.')
                            navigate('/orders')
                            return
                        }
                        setPendingPaymentOrder(paymentOrder)
                        toast.info(response.data.message || 'Payment is still processing. Check your orders shortly.')
                    } catch (error) {
                        setPendingPaymentOrder(paymentOrder)
                        toast.error(error.response?.data?.message ||
                            'Payment status could not be confirmed. Check your orders before trying again.')
                    } finally {
                        setSubmitting(false)
                    }
                },
                onFailure: event => {
                    setSubmitting(false)
                    setPendingPaymentOrder(paymentOrder)
                    toast.error(event.error?.description || 'Payment did not complete. You can retry before the reservation expires.')
                },
                onDismiss: () => {
                    setSubmitting(false)
                    setPendingPaymentOrder(paymentOrder)
                }
            })
        } catch (error) {
            setSubmitting(false)
            setPendingPaymentOrder(paymentOrder)
            toast.error(error.message || 'Unable to open the secure payment window.')
        }
    }

    const resumePayment = async orderId => {
        setSubmitting(true)
        try {
            const response = await axios.post(
                `${backendUrl}/api/order/razorpay/retry`,
                { orderId },
                { headers: { token } }
            )
            if (!response.data.success) throw new Error(response.data.message || 'Unable to resume payment.')
            setPendingPaymentOrder(response.data)
            setSubmitting(false)
            await openPayment(response.data)
        } catch (error) {
            toast.error(error.response?.data?.message || error.message || 'Unable to resume payment.')
            setSubmitting(false)
        }
    }

    const onSubmitHandler = async event => {
        event.preventDefault()
        if (submitting || submitLock.current) return
        if (!token) {
            navigate('/login', { state: { from: '/place-order' } })
            return
        }

        if (paysNow && pendingPaymentOrder) {
            await resumePayment(pendingPaymentOrder.orderId)
            return
        }

        const validationErrors = validateCheckoutAddress(formData)
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors)
            const firstInvalid = Object.keys(validationErrors)[0]
            document.getElementById(`checkout-${firstInvalid}`)?.focus()
            return
        }
        setErrors({})

        let items
        try {
            items = getOrderItems()
        } catch (error) {
            toast.error(error.message)
            navigate('/cart')
            return
        }

        submitLock.current = true
        setSubmitting(true)
        try {
            if (paysNow) {
                if (!checkoutRequestKey.current) {
                    checkoutRequestKey.current = crypto.randomUUID()
                }
                savePendingCheckout({ idempotencyKey: checkoutRequestKey.current })
                const response = await axios.post(
                    `${backendUrl}/api/order/razorpay`,
                    { items, address: formData, paymentMethod, idempotencyKey: checkoutRequestKey.current, whatsappOptIn, expectedTotalPaise, couponCode: usedCoupon },
                    { headers: { token } }
                )
                if (!response.data.success) throw new Error(response.data.message || 'Unable to prepare online payment.')
                savePendingCheckout({ idempotencyKey: checkoutRequestKey.current, orderId: response.data.orderId })
                setPendingPaymentOrder(response.data)
                setSubmitting(false)
                await openPayment(response.data)
                return
            }

            const response = await axios.post(
                `${backendUrl}/api/order/place`,
                {
                    items,
                    address: formData,
                    whatsappOptIn,
                    expectedTotalPaise,
                    couponCode: usedCoupon,
                    idempotencyKey: codCheckoutRequestKey.current ||
                        (codCheckoutRequestKey.current = crypto.randomUUID())
                },
                { headers: { token } }
            )
            if (!response.data.success || !response.data.order?._id) {
                throw new Error(response.data.message || 'We could not confirm your order. Please check your orders before trying again.')
            }
            const placedOrder = response.data.order
            applyCoupon?.('')
            await syncCart()
            codCheckoutRequestKey.current = null
            toast.success('Order placed. Payment is due on delivery.')
            navigate(`/order-confirmation/${encodeURIComponent(placedOrder._id)}`, { state: { order: placedOrder } })
        } catch (error) {
            if (error.response?.status === 409 &&
                error.response?.data?.message?.includes('start a new checkout')) {
                checkoutRequestKey.current = null
                clearPendingCheckout()
            }
            if (['PRICE_CHANGED', 'COUPON_UNAVAILABLE'].includes(error.response?.data?.code)) refreshPrices()
            toast.error(error.response?.data?.message || error.message || 'Unable to place order.')
        } finally {
            submitLock.current = false
            setSubmitting(false)
        }
    }

    return (
        <main className='shopping-page'>
        <PageHeading eyebrow='Secure checkout' title={paymentMethod === 'Razorpay' ? 'Checkout: pay online' : 'Checkout: cash on delivery'}
            intro='Tell us where to deliver, then choose how you would like to pay.' />
        <form onSubmit={onSubmitHandler} noValidate className='checkout-form'>
            <div className='checkout-form__fields'>
                <h2 className='checkout-heading'>Delivery information</h2>
                <div className='checkout-row'>
                    <Field label='First name' name='firstName' value={formData.firstName} error={errors.firstName}
                        onChange={onChangeHandler} autoComplete='given-name' maxLength={80} />
                    <Field label='Last name' name='lastName' value={formData.lastName} error={errors.lastName}
                        onChange={onChangeHandler} autoComplete='family-name' maxLength={80} />
                </div>
                <Field label='Email address' name='email' type='email' value={formData.email} error={errors.email}
                    onChange={onChangeHandler} autoComplete='email' inputMode='email' maxLength={254} />
                <Field label='Mobile number' name='phone' type='tel' value={formData.phone} error={errors.phone}
                    onChange={onChangeHandler} autoComplete='tel' inputMode='tel' maxLength={15}
                    hint='10-digit Indian mobile number' />
                <Field label='Complete address' name='street' value={formData.street} error={errors.street}
                    onChange={onChangeHandler} autoComplete='street-address' maxLength={300} />
                <div className='checkout-row'>
                    <Field label='City' name='city' value={formData.city} error={errors.city}
                        onChange={onChangeHandler} autoComplete='address-level2' maxLength={100} />
                    <Field label='State' name='state' value={formData.state} error={errors.state}
                        onChange={onChangeHandler} autoComplete='address-level1' maxLength={100} />
                </div>
                <div className='checkout-row'>
                    <Field label='PIN code' name='zipcode' value={formData.zipcode} error={errors.zipcode}
                        onChange={onChangeHandler} autoComplete='postal-code' inputMode='numeric' maxLength={6} />
                    <Field label='Country' name='country' value={formData.country} readOnly onChange={onChangeHandler} />
                </div>
                <label className='flex items-start gap-3 text-sm text-stone-700'>
                    <input type='checkbox' checked={whatsappOptIn} disabled={Boolean(pendingPaymentOrder)}
                        onChange={event => setWhatsappOptIn(event.target.checked)} className='mt-1 h-5 w-5' />
                    <span>Send my order updates on WhatsApp to this mobile number (optional).</span>
                </label>
                <p className='text-sm text-stone-600'>
                    We use these details only to deliver and support your order. See our{' '}
                    <Link to='/privacy-policy' target='_blank' className='underline'>Privacy Policy</Link> and{' '}
                    <Link to='/terms-and-conditions' target='_blank' className='underline'>Terms &amp; Conditions</Link>.
                </p>
            </div>

            <aside className='checkout-summary'>
                <h2 className='checkout-heading'>Order summary</h2>
                <CheckoutSummary onStatusChange={setSummaryState} onQuote={setQuote} paysOnline={paymentMethod === 'Razorpay'} locked={Boolean(pendingPaymentOrder)} />
                <fieldset className='mt-8'>
                    <legend className='checkout-heading'>Payment method</legend>
                    {prepaidAvailable && (
                        <label className={`checkout-option ${paymentMethod === 'Razorpay' ? 'checkout-option--selected' : ''}`}>
                            <input type='radio' name='paymentMethod' value='Razorpay'
                                checked={paymentMethod === 'Razorpay'} disabled={Boolean(pendingPaymentOrder)}
                                onChange={() => setPaymentMethod('Razorpay')} />
                            <span>
                                <strong>Pay online <em className='checkout-option__tag'>{discountPercent > 0 ? `${discountPercent}% off` : 'Recommended'}</em></strong>
                                <small>Pay now through the secure Razorpay window. Nothing to pay at your door.</small>
                                {onlineSavingPaise > 0 && <small className='checkout-option__saving'>You save {formatInr(onlineSavingPaise)} instantly.</small>}
                                <small className='checkout-option__methods'>UPI · Cards · Netbanking</small>
                            </span>
                        </label>
                    )}
                    <label className={`checkout-option ${paymentMethod === 'COD' ? 'checkout-option--selected' : ''}`}>
                        <input type='radio' name='paymentMethod' value='COD'
                            checked={paymentMethod === 'COD'} disabled={Boolean(pendingPaymentOrder) || !codAvailable}
                            onChange={() => setPaymentMethod('COD')} />
                        <span>
                            <strong>Cash on delivery</strong>
                            {!codAvailable
                                ? <small>Not available for an order of this amount. Please pay online.</small>
                                : codNeedsAdvance
                                    ? (
                                        <small>
                                            Pay {advanceText} now{advancePaise > 0 && advancePercent > 0 && ` (${advancePercent}% of the total)`} to confirm your order, then {balancePaise === null
                                                ? 'the rest' : <strong className='checkout-option__amount'>{formatInr(balancePaise)}</strong>} in cash when it is delivered.
                                        </small>
                                    )
                                    : <small>Pay when your order is delivered.</small>}
                        </span>
                    </label>
                    {siteSettings.checkout.prepaidAvailable && paymentMethod === 'COD' && !pendingPaymentOrder && (
                        <div className='checkout-prepaid-nudge'>
                            <p>
                                <strong>{discountPercent > 0 ? `Get ${discountPercent}% off instantly.` : 'Skip the cash at your door.'}</strong> Pay securely online with UPI, cards or
                                netbanking through Razorpay, and there is nothing to pay when your order arrives.
                            </p>
                            <button type='button' onClick={() => setPaymentMethod('Razorpay')}>Pay online instead</button>
                        </div>
                    )}
                    {pendingPaymentOrder && paysNow && (
                        <p role='status' className='mt-3 text-sm text-amber-800'>
                            Your items are reserved until {new Date(pendingPaymentOrder.reservationExpiresAt).toLocaleTimeString('en-IN', {
                                hour: 'numeric', minute: '2-digit'
                            })}. Resume this payment to complete the order.
                        </p>
                    )}
                    {Object.keys(errors).length > 0 && (
                        <p role='alert' className='mt-4 text-sm text-red-800'>
                            Please correct the highlighted fields before continuing.
                        </p>
                    )}
                    <div className='mt-6'>
                        <button disabled={submitting || (summaryState === 'issues' && !pendingPaymentOrder)} type='submit' aria-busy={submitting}
                            className='button button--wine w-full disabled:cursor-not-allowed disabled:opacity-50'>
                            {submitting
                                ? 'Processing…'
                                : needsAdvance
                                    ? `Pay ${advanceText} advance`
                                    : paymentMethod === 'COD'
                                        ? 'Place COD order'
                                        : pendingPaymentOrder
                                            ? 'Resume online payment'
                                            : 'Continue to payment'}
                        </button>
                    </div>
                    {checkoutTrust.length > 0 && (
                        <ul className='checkout-trust' aria-label='Shopping with us'>
                            {checkoutTrust.map(item => (
                                <li key={item.title}><Icon name={item.icon} size={16} /> {item.title}</li>
                            ))}
                        </ul>
                    )}
                    <PaymentHelp />
                </fieldset>
            </aside>
        </form>
        </main>
    )
}

export default PlaceOrder
