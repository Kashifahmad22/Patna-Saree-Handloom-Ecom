import { isRazorpayConfigured } from "./razorpayConfig.js";

// A cash order may need an advance: a fixed amount paid online at checkout, with the courier collecting the rest.
// Such an order keeps paymentMethod "COD" and stores the advance in `codAdvancePaise`. Until the advance is
// captured it moves through the online payment states; once captured it is `cod_pending` like any cash order,
// and it becomes `paid` when the cash is recorded.

// What the store asks for on a cash order of this size. With no online payment there is no way to take an advance.
export const codAdvanceTerms = (settings, totalPaise) => {
    const advance = settings?.codAdvancePaise || 0;
    if (advance <= 0 || !isRazorpayConfigured()) return { codAvailable: true, codAdvancePaise: 0 };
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
