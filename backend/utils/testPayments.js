import { isOnlinePaymentHeld, usesRazorpay } from "./codAdvance.js";
import { recordFulfilmentStatus } from "./orderFulfillment.js";
import { restoreDeductedStock } from "./orderStock.js";
import { STOCK_NOT_DEDUCTED_REASONS, effectiveReviewReason, recordPaymentNote } from "./paymentStateMachine.js";
import { IN_FLIGHT_STATUSES } from "./refunds.js";

const CLOSABLE = ["Order Placed", "Processing", "Packing", "Packed", "Cancelled", "Returned"];
const refuse = (code, message) => Object.assign(new Error(message), { status: 409, code });

export const testPaymentProblem = order => {
    if (!usesRazorpay(order) || !order.razorpayPaymentId || !isOnlinePaymentHeld(order)) {
        return refuse("NO_PAYMENT", "This order has no recorded online payment to close.");
    }
    if (order.razorpayMode === "live") return refuse("LIVE_PAYMENT", "This order was paid with real money. Refund it instead.");
    if (!CLOSABLE.includes(order.status)) return refuse("ORDER_SHIPPED", "This order has been shipped. Record the parcel as returned first.");
    return null;
};

// Runs in a transaction, after Razorpay has confirmed that it does not know the payment.
export const closeAsTestPayment = async (order, session) => {
    const open = !["Cancelled", "Returned"].includes(order.status);
    const stockTaken = !(order.fulfillmentHold && STOCK_NOT_DEDUCTED_REASONS.includes(effectiveReviewReason(order)));
    if (open && stockTaken) await restoreDeductedStock(order.items, session);
    for (const record of order.refunds || []) {
        if (!IN_FLIGHT_STATUSES.includes(record.status)) continue;
        record.status = "failed";
        record.failureReason = "The payment was made in test mode, so there was no money to refund.";
        record.updatedAt = new Date();
    }
    order.paymentStatus = "expired";
    recordPaymentNote(order, "Closed as a test payment: no real money was taken.", "admin");
    order.testPayment = true;
    order.payment = false;
    order.paidAt = undefined;
    order.advancePaidAt = undefined;
    order.fulfillmentHold = false;
    order.paymentReviewRequired = false;
    order.paymentReviewReason = "";
    if (order.cancellationRequest?.status === "open") {
        order.cancellationRequest.status = "completed";
        order.cancellationRequest.decidedAt = new Date();
    }
    if (open) recordFulfilmentStatus(order, "Cancelled", "admin", "Test order closed.");
};
