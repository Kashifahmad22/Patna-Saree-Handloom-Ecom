import couponModel from "../models/couponModel.js";
import orderModel from "../models/orderModel.js";

const MAX_PERCENT = 90;
const MAX_RUPEES = 100000;
const MAX_COUNT = 1000000;
const CONFIRMED = ["cod_pending", "authorized", "paid", "refunded"];
const rupees = paise => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const badRequest = message => Object.assign(new Error(message), { status: 400 });
const unavailable = message => Object.assign(new Error(message), { status: 409, code: "COUPON_UNAVAILABLE" });

// "" for anything that cannot be a code, so request input never reaches a database filter.
export const normaliseCode = value => {
    const code = typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : "";
    return /^[A-Z0-9]{3,20}$/.test(code) ? code : "";
};

// Whole rupees, rounded in the customer's favour. At least one rupee of the items is always left to pay.
export const couponDiscountPaise = (coupon, subtotalPaise) => {
    const full = coupon.discountType === "percent"
        ? Math.ceil(subtotalPaise * coupon.discountValue / 10000) * 100
        : coupon.discountValue * 100;
    return Math.max(0, Math.min(full, coupon.maxDiscountPaise ?? full, subtotalPaise - 100));
};

export const evaluateCoupon = (coupon, { subtotalPaise, onSale = false, usage = null, now = Date.now() }) => {
    if (!coupon?.active || new Date(coupon.startsAt).getTime() > now) throw unavailable("This coupon code is not valid.");
    if (coupon.endsAt && new Date(coupon.endsAt).getTime() <= now) throw unavailable("This coupon has expired.");
    if (onSale && !coupon.allowWithSale) throw unavailable("This coupon cannot be used during a sale.");
    if (subtotalPaise < coupon.minOrderPaise) {
        throw unavailable(`Add items worth ${rupees(coupon.minOrderPaise - subtotalPaise)} more to use this coupon.`);
    }
    if (usage) {
        if (coupon.usageLimit && usage.total >= coupon.usageLimit) throw unavailable("This coupon has been fully used.");
        if (coupon.perCustomerLimit && usage.own >= coupon.perCustomerLimit) throw unavailable("You have already used this coupon.");
        if (coupon.firstOrderOnly && usage.orders > 0) throw unavailable("This coupon is only for your first order.");
    }
    const discountPaise = couponDiscountPaise(coupon, subtotalPaise);
    if (discountPaise < 100) throw unavailable("This order is too small for this coupon.");
    return discountPaise;
};

const live = { status: { $ne: "Cancelled" }, testPayment: { $ne: true } };
// Another shopper's unpaid checkout keeps its use while its items are reserved. A customer's own unpaid checkout does
// not count against them, so changing the payment method never locks them out of their coupon.
const loadUsage = async (coupon, userId, session) => {
    const count = filter => orderModel.countDocuments({ ...live, ...filter }).session(session);
    const own = userId ? await count({ userId, couponId: coupon._id, paymentStatus: { $in: CONFIRMED } }) : 0;
    const orders = userId && coupon.firstOrderOnly ? await count({ userId, paymentStatus: { $in: CONFIRMED } }) : 0;
    const total = coupon.usageLimit ? await count({
        couponId: coupon._id,
        $or: [
            { paymentStatus: { $in: CONFIRMED } },
            { reservationHeld: true, ...(userId ? { userId: { $ne: userId } } : {}) }
        ]
    }) : 0;
    return { total, own, orders };
};

const isOnSale = items => items.some(item => item.saleName || item.onSale);

// Read only, for the cart and the checkout summary.
export const checkCoupon = async ({ code, items, subtotalPaise, userId }) => {
    const normalised = normaliseCode(code);
    const coupon = normalised ? await couponModel.findOne({ code: normalised }).lean() : null;
    // The cheap rules first: they need no order counts.
    const context = { subtotalPaise, onSale: isOnSale(items) };
    evaluateCoupon(coupon, context);
    return {
        code: coupon.code,
        discountPaise: evaluateCoupon(coupon, { ...context, usage: await loadUsage(coupon, userId, null) })
    };
};

// Inside the order's transaction. The write makes orders for one coupon run one after the other, so its limits hold.
export const claimCoupon = async ({ code, items, subtotalPaise, userId, session }) => {
    if (code == null || code === "") return { couponDiscountPaise: 0 };
    const normalised = normaliseCode(code);
    const coupon = normalised
        ? await couponModel.findOneAndUpdate({ code: normalised }, { $inc: { claims: 1 } }, { session, returnDocument: "after" }).lean()
        : null;
    const usage = coupon && await loadUsage(coupon, userId, session);
    return {
        couponId: coupon?._id,
        couponDiscountPaise: evaluateCoupon(coupon, { subtotalPaise, onSale: isOnSale(items), usage }),
        couponCode: coupon.code
    };
};

const openOffers = now => ({ active: true, listed: true, startsAt: { $lte: now }, $or: [{ endsAt: null }, { endsAt: { $gt: now } }] });

// The coupons every shopper may see. Nothing about private codes, notes or limits leaves the server.
export const publicOffers = async () => {
    const coupons = await couponModel.find(openOffers(new Date())).sort({ createdAt: -1 }).limit(10).lean();
    const offers = [];
    for (const coupon of coupons) {
        if (coupon.usageLimit && (await loadUsage(coupon, null, null)).total >= coupon.usageLimit) continue;
        const { code, discountType, discountValue, maxDiscountPaise, minOrderPaise, endsAt, firstOrderOnly, allowWithSale } = coupon;
        offers.push({ code, discountType, discountValue, maxDiscountPaise, minOrderPaise, endsAt, firstOrderOnly, allowWithSale });
    }
    return offers;
};

const whole = (value, label, { min = 1, max, optional = true }) => {
    if (optional && value == null) return null;
    if (!Number.isSafeInteger(value) || value < min || value > max) throw badRequest(`${label} must be a whole number.`);
    return value;
};
const date = (value, label) => {
    const parsed = typeof value === "string" ? new Date(value) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) throw badRequest(`Choose when the coupon ${label}.`);
    return parsed;
};

export const parseCoupon = (body, now = Date.now()) => {
    const code = normaliseCode(body?.code);
    if (!code || /\s/.test(String(body.code).trim())) throw badRequest("The code must be 3 to 20 letters and numbers, without spaces.");
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 80) : "";
    const { discountType, discountValue } = body;
    if (!["percent", "flat"].includes(discountType)) throw badRequest("Choose a percentage or a flat rupee discount.");
    const max = discountType === "percent" ? MAX_PERCENT : MAX_RUPEES;
    if (!Number.isSafeInteger(discountValue) || discountValue < 1 || discountValue > max) {
        throw badRequest(discountType === "percent" ? `Enter a whole percentage from 1 to ${MAX_PERCENT}.` : "Enter a whole rupee amount.");
    }
    const maxDiscount = discountType === "percent" ? whole(body.maxDiscountRupees, "The maximum discount", { max: MAX_RUPEES }) : null;
    const minOrder = whole(body.minOrderRupees ?? 0, "The minimum order", { min: 0, max: 10 * MAX_RUPEES, optional: false });
    if (discountType === "flat" && minOrder <= discountValue) throw badRequest("The minimum order must be more than the discount.");
    for (const field of ["firstOrderOnly", "allowWithSale", "listed"]) {
        if (typeof body[field] !== "boolean") throw badRequest("Answer every coupon option with yes or no.");
    }
    const startsAt = body.startsAt == null ? new Date(now) : date(body.startsAt, "starts");
    const endsAt = body.endsAt == null ? null : date(body.endsAt, "ends");
    if (endsAt && (endsAt <= startsAt || endsAt.getTime() <= now)) throw badRequest("The end must be in the future and after the start.");
    return {
        code, note, discountType, discountValue, startsAt, endsAt,
        maxDiscountPaise: maxDiscount && maxDiscount * 100,
        minOrderPaise: minOrder * 100,
        usageLimit: whole(body.usageLimit, "The number of uses", { max: MAX_COUNT }),
        perCustomerLimit: whole(body.perCustomerLimit, "Uses for each customer", { max: MAX_COUNT }),
        firstOrderOnly: body.firstOrderOnly, allowWithSale: body.allowWithSale, listed: body.listed
    };
};

export const countedOrders = { ...live, paymentStatus: { $in: CONFIRMED } };
