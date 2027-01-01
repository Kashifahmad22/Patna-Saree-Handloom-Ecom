import productVariantModel from "../models/productVariantModel.js";
import { hasCodAdvance, usesRazorpay } from "./codAdvance.js";
import { restoreDeductedStock } from "./orderStock.js";
import {
    REVIEW_REASONS,
    STOCK_NOT_DEDUCTED_REASONS,
    effectiveReviewReason,
    flagReview,
    transitionPayment
} from "./paymentStateMachine.js";

const statusError = (message, status, code) => Object.assign(new Error(message), { status, code });

// Cancels an order with an online payment without leaving it payable and without discarding evidence of a payment.
// It never marks anything refunded: only a Razorpay-confirmed refund event does that.
const releasePrepaidOrder = async (order, session, actor) => {
    const stockNotDeducted = order.fulfillmentHold &&
        STOCK_NOT_DEDUCTED_REASONS.includes(effectiveReviewReason(order));
    const advanceHeld = hasCodAdvance(order) && order.paymentStatus === "cod_pending";
    if (advanceHeld && !stockNotDeducted) {
        // The store may keep or refund an advance, so cancelling does not wait for a refund.
        await restoreDeductedStock(order.items, session);
        return;
    }
    if (order.paymentStatus === "paid" || advanceHeld) {
        if (!stockNotDeducted) {
            throw statusError(
                "This order is paid. Refund the payment in full first, then cancel the order once the refund is processed.",
                409,
                "PAID_ORDER_REQUIRES_REFUND"
            );
        }
        // Paid, no stock was ever deducted: cancelling changes no stock and keeps the payment under review.
        flagReview(order, REVIEW_REASONS.ORDER_CANCELLED, {
            note: "Order cancelled while its payment was under review. The payment has not been refunded."
        });
        return;
    }
    if (order.paymentStatus === "refunded") {
        if (!stockNotDeducted) await restoreDeductedStock(order.items, session);
        return;
    }

    if (order.reservationHeld) {
        for (const item of order.items) {
            const result = await productVariantModel.updateOne({
                _id: item.variantId,
                reserved: { $gte: item.quantity }
            }, { $inc: { reserved: -item.quantity } }, { session });
            if (result.modifiedCount !== 1) {
                throw new Error("Unable to safely release stock for the cancelled prepaid order.");
            }
        }
        order.reservationHeld = false;
    }
    if (order.paymentStatus === "authorized") {
        // The gateway may still capture this payment, so the evidence stays visible and the order stays flagged.
        flagReview(order, REVIEW_REASONS.AUTHORIZED_ON_CLOSED_ORDER, {
            note: "Order cancelled while a payment was authorized; check Razorpay before any refund."
        });
    } else if (order.paymentStatus === "pending" || order.paymentStatus === "failed") {
        transitionPayment(order, "expired", { actor, note: "Order cancelled; payment no longer accepted." });
    }
};

// Gives back whatever stock the order holds. Callers run it in the transaction that sets the status to Cancelled.
export const releaseCancelledOrder = async (order, session, actor) => {
    if (usesRazorpay(order)) await releasePrepaidOrder(order, session, actor);
    else if (order.paymentMethod === "COD") await restoreDeductedStock(order.items, session);
};

export const closeCancellationRequest = (order, status) => {
    order.cancellationRequest.status = status;
    order.cancellationRequest.decidedAt = new Date();
};
