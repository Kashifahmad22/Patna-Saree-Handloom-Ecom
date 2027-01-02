import { rateLimit, ipKeyGenerator } from 'express-rate-limit'

export const WEBHOOK_PATH = '/api/order/razorpay/webhook'

// IPv6 clients control a whole /64 (often more), so they are grouped by /56 to stop address rotation.
const IPV6_SUBNET = 56

// Express routing is case-insensitive and ignores trailing slashes, so normalise the same way.
const isWebhookRequest = req => {
    const path = (req.originalUrl || '').split('?')[0].replace(/\/+$/, '').toLowerCase()
    return path === WEBHOOK_PATH.toLowerCase()
}

// Open product pages call this every 45 seconds, so it has its own budget and never uses up a shopper's.
const isLiveBadgeRequest = req => /^\/api\/product\/[0-9a-f]{24}\/live\/?$/i.test((req.originalUrl || '').split('?')[0])

// req.ip honours the configured trust-proxy hop count. A missing address falls into one shared
// bucket instead of bypassing the limiter.
export const clientKey = req => ipKeyGenerator(req.ip || 'unknown', IPV6_SUBNET)

const baseOptions = {
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: clientKey
}

// Indian mobile networks put many shoppers behind one address, so this only stops obvious flooding.
export const createGeneralApiLimiter = ({ limit = 1500 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    skip: req => isWebhookRequest(req) || isLiveBadgeRequest(req)
})

// Separate bucket so storefront traffic cannot throttle Razorpay deliveries and vice versa.
export const createWebhookLimiter = ({ limit = 120 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 60 * 1000,
    limit,
    message: { success: false, message: 'Too many webhook requests.' }
})

// Each check can call a courier API, so it gets its own tighter per-client budget.
export const createDeliveryLimiter = ({ limit = 30 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 10 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many delivery checks. Please try again shortly.' }
})

// Review submissions can trigger Cloudinary uploads, so they get a small per-client budget.
export const createReviewLimiter = ({ limit = 10 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 60 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many review submissions. Please try again later.' }
})

// Only failed sign-ins count, so customers sharing a mobile network do not lock each other out.
export const createAuthLimiter = ({ limit = 20 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    message: { success: false, message: 'Too many authentication attempts. Try again later.' }
})

export const createRegisterLimiter = ({ limit = 30 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 60 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many new accounts from this network. Try again later.' }
})

export const createPasswordResetLimiter = ({ limit = 10 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many password reset attempts. Try again in 15 minutes.' }
})

// Counts only failed attempts per client IP and expires after the window, so there is no
// permanent lockout and an attacker on another IP cannot lock the real admin out.
export const createAdminLoginLimiter = ({ limit = 5 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    message: { success: false, message: 'Too many failed admin sign-in attempts. Try again in 15 minutes.' }
})

// Each complaint sends two emails.
export const createComplaintLimiter = ({ limit = 10 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 60 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many complaints from this network. Please call or email us instead.' }
})

// Stops anyone guessing ticket numbers.
export const createComplaintTrackLimiter = ({ limit = 30 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' }
})

// Each autofill is a paid AI request.
export const createAutofillLimiter = ({ limit = 60 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 60 * 60 * 1000,
    limit,
    message: { success: false, message: 'Too many AI autofills in one hour. Fill in the form by hand, or try again later.' }
})

// Every finished picture costs money, so a mistake or a stolen sign-in cannot empty the account in one day.
export const createStudioLimiter = ({ limit = Number(process.env.STUDIO_DAILY_LIMIT) || 150 } = {}) => rateLimit({
    ...baseOptions,
    // One budget for the whole shop, whichever phone or computer asks.
    keyGenerator: () => 'shop',
    windowMs: 24 * 60 * 60 * 1000,
    limit,
    message: { success: false, message: 'The daily limit for shop photos has been reached. Try again tomorrow.' }
})

export const createLiveBadgeLimiter = ({ limit = 1500 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 15 * 60 * 1000,
    limit,
    skip: req => !isLiveBadgeRequest(req)
})

// Stops guessing of private coupon codes: only refused codes count, for each account or, signed out, each connection.
const createCouponLimiter = ({ limit = 30 } = {}) => rateLimit({
    ...baseOptions,
    windowMs: 10 * 60 * 1000,
    limit,
    keyGenerator: req => req.auth?.userId ? `user:${req.auth.userId}` : clientKey(req),
    skip: req => !req.body?.couponCode,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode < 400 && !res.locals.couponRefused,
    message: { success: false, message: 'Too many coupon attempts. Please try again in a few minutes.' }
})
// One shared budget for every route that accepts a code.
export const couponLimiter = createCouponLimiter()
