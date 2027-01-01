import { isOnlinePaymentHeld, usesRazorpay } from "./codAdvance.js";

// What a customer may ask for on their own order, following the published returns and cancellation policy.
const CANCELLABLE_STATUSES = ["Order Placed", "Processing", "Packing", "Packed"];
export const RETURN_WINDOW_DAYS = 7;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const RETURN_REASONS = Object.freeze({
    damaged: "Arrived damaged",
    defective: "Defective",
    wrong_item: "Wrong item delivered",
    not_as_described: "Not as described",
    late_delivery: "Delivered later than promised"
});

// "cancel": takes effect at once. "request": money was taken online, so the store refunds first, then cancels.
export const customerCancelMode = order => {
    if (!CANCELLABLE_STATUSES.includes(order.status) || order.cancellationRequest?.status) return "";
    if (!usesRazorpay(order)) return "cancel";
    if (order.paymentStatus === "refunded") return "";
    return isOnlinePaymentHeld(order) || order.paymentStatus === "authorized" || order.fulfillmentHold ? "request" : "cancel";
};

const deliveredTime = order => {
    const entry = (order.statusHistory || []).findLast(item => item.kind === "fulfilment" && item.to === "Delivered");
    const time = entry ? new Date(entry.at).getTime() : NaN;
    return Number.isFinite(time) ? time : null;
};

// The end of the return window while a return can still be requested, otherwise null.
export const returnDeadline = (order, now = Date.now()) => {
    if (order.status !== "Delivered" || order.returnRequest?.requestedAt) return null;
    const delivered = deliveredTime(order);
    if (delivered === null || now > delivered + RETURN_WINDOW_MS) return null;
    return new Date(delivered + RETURN_WINDOW_MS);
};

// Plain single-line text, or null when it is not usable.
export const cleanRequestText = (value, { min = 0, max }) => {
    if (value === undefined && min === 0) return "";
    if (typeof value !== "string") return null;
    const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
    return text.length >= min && text.length <= max ? text : null;
};
