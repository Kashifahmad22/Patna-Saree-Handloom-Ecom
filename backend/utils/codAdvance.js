import { isRazorpayConfigured } from "./razorpayConfig.js";

// A cash order may need an advance: a share of the order paid online at checkout, with the courier collecting the rest.
// Such an order keeps paymentMethod "COD" and stores the advance in `codAdvancePaise`. Until the advance is
// captured it moves through the online payment states; once captured it is `cod_pending` like any cash order,
// and it becomes `paid` when the cash is recorded.

// What applies until the owner saves other values.
export const DEFAULT_COD_ADVANCE_PERCENT = 30;
export const DEFAULT_ONLINE_DISCOUNT_PERCENT = 5;

// Taken off the items after any coupon, not off shipping, when the whole order is paid online. A cash order never gets it.
export const onlineDiscountPaise = (settings, subtotalPaise) => isRazorpayConfigured()
    ? Math.round(subtotalPaise * (settings?.onlineDiscountPercent ?? DEFAULT_ONLINE_DISCOUNT_PERCENT) / 100)
    : 0;

// What the store asks for on a cash order of this size. With no online payment there is no way to take an advance.
export const codAdvanceTerms = (settings, totalPaise) => {
    const percent = settings?.codAdvancePercent ?? DEFAULT_COD_ADVANCE_PERCENT;
    if (percent <= 0 || !isRazorpayConfigured()) return { codAvailable: true, codAdvancePaise: 0 };
    // Whole rupees, and never below the one rupee Razorpay can charge.
    const advance = Math.max(100, Math.round(totalPaise * percent / 10000) * 100);
    // Nothing would be left to collect, so the order is simply an online one.
    if (totalPaise <= advance) return { codAvailable: false, codAdvancePaise: 0 };
    return { codAvailable: true, codAdvancePaise: advance };
};

export const COD_TOO_SMALL_MESSAGE = "This order is too small for cash on delivery. Please pay online.";

export const hasCodAdvance = order => order?.paymentMethod === "COD" && order.codAdvancePaise > 0;

// Orders with a Razorpay payment to track: fully prepaid ones and cash orders with an advance.
export const usesRazorpay = order => order?.paymentMethod === "Razorpay" || hasCodAdvance(order);
export const RAZORPAY_ORDER_FILTER = Object.freeze({
    $or: [{ paymentMethod: "Razorpay" }, { paymentMethod: "COD", codAdvancePaise: { $gt: 0 } }]
});

// The exact amount Razorpay must capture for this order.
export const onlineAmountPaise = order => hasCodAdvance(order) ? order.codAdvancePaise : order.totalPaise;

// The payment state once Razorpay has captured that amount.
export const capturedStatus = order => hasCodAdvance(order) ? "cod_pending" : "paid";
export const isOnlinePaymentHeld = order =>
    order.paymentStatus === "paid" || (hasCodAdvance(order) && order.paymentStatus === "cod_pending");
export const isOnlinePaymentSettled = order => isOnlinePaymentHeld(order) || order.paymentStatus === "refunded";

// Cash the courier collects, and everything the store has received so far.
export const balancePaise = order => order.totalPaise - (hasCodAdvance(order) ? order.codAdvancePaise : 0);
export const cashCollectedPaise = order => hasCodAdvance(order) && !order.paidAt ? 0 : balancePaise(order);
export const receivedPaise = order => hasCodAdvance(order) ? order.codAdvancePaise + cashCollectedPaise(order) : order.totalPaise;
