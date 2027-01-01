import { randomUUID } from "node:crypto";
import { recordPaymentStatus } from "./orderFulfillment.js";
import { receivedPaise } from "./codAdvance.js";
import { cashRefundTotals, formatPaise } from "./refunds.js";
import { recordPaymentNote } from "./paymentStateMachine.js";

export const COD_REFUND_METHODS = Object.freeze({ upi: "UPI", bank: "Bank transfer", cash: "Cash" });

// Cash orders have no gateway payment, so the store sends the money itself and records what it sent.
export const codRefundProblem = (order, amountPaise) => {
    if (order.paymentMethod !== "COD") return "Only cash-on-delivery refunds are recorded here.";
    if (order.paymentStatus === "refunded") return "This order has already been fully refunded.";
    if (order.paymentStatus !== "paid") return "No cash was recorded as collected for this order, so there is nothing to refund.";
    const remaining = cashRefundTotals(order).remainingPaise;
    return amountPaise > remaining ? `Only ${formatPaise(remaining)} can still be refunded.` : "";
};

export const applyCodRefund = (order, { amountPaise, method, reference, reason, idempotencyKey, now = new Date() }) => {
    const internalId = randomUUID();
    order.refunds.push({
        internalId, amountPaise, currency: "INR", status: "processed", reason, reference,
        method, initiatedBy: "admin", idempotencyKey, requestedAt: now, updatedAt: now, processedAt: now
    });
    order.refundedPaise = (order.refundedPaise || 0) + amountPaise;
    recordPaymentNote(order, `Refund of ${formatPaise(amountPaise)} sent by ${COD_REFUND_METHODS[method]}.`, "admin");
    if (order.refundedPaise === receivedPaise(order)) recordPaymentStatus(order, "refunded", "admin");
    return internalId;
};
