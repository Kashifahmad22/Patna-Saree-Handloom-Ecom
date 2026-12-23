import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import { COD_REFUND_METHODS, applyCodRefund, codRefundProblem } from "../utils/codRefunds.js";
import { cleanRequestText } from "../utils/orderRequests.js";
import { isValidIdempotencyKey } from "../utils/paymentSecurity.js";
import { adminRefundView } from "../utils/refunds.js";
import { dispatchNotifications, stageNotification } from "../utils/notifications/index.js";

const invalid = message => ({ status: 400, message });

const readRequest = body => {
    const { orderId, amountPaise, method, idempotencyKey } = body || {};
    if (!mongoose.Types.ObjectId.isValid(orderId)) return invalid("Invalid order ID.");
    if (!isValidIdempotencyKey(idempotencyKey)) return invalid("A valid refund request key is required.");
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) return invalid("Enter a refund amount above zero.");
    if (typeof method !== "string" || !Object.hasOwn(COD_REFUND_METHODS, method)) return invalid("Choose how the refund was sent.");
    const reason = cleanRequestText(body.reason, { min: 5, max: 120 });
    if (reason === null) return invalid("Enter a reason of 5 to 120 characters for this refund.");
    const reference = cleanRequestText(body.reference, { min: method === "cash" ? 0 : 4, max: 60 });
    if (reference === null) return invalid("Enter the UPI or bank reference number (4 to 60 characters).");
    return { value: { orderId, amountPaise, method, reason, reference, idempotencyKey } };
};

export const recordCodRefund = async (req, res) => {
    const { value, status, message } = readRequest(req.body);
    if (!value) return res.status(status).json({ success: false, message });
    let session;
    try {
        session = await mongoose.startSession();
        let order;
        let replayed = false;
        await session.withTransaction(async () => {
            replayed = false;
            order = await orderModel.findById(value.orderId).session(session);
            if (!order) throw Object.assign(new Error("Order not found."), { status: 404 });
            // A double click or a retry after a lost response must not record the same refund twice.
            if (order.refunds.some(refund => refund.idempotencyKey === value.idempotencyKey)) {
                replayed = true;
                return;
            }
            const problem = codRefundProblem(order, value.amountPaise);
            if (problem) throw Object.assign(new Error(problem), { status: 409 });
            const internalId = applyCodRefund(order, value);
            await order.save({ session });
            await stageNotification(order, "refund_processed", { session, suffix: internalId });
        });
        dispatchNotifications();
        return res.status(replayed ? 200 : 201).json({ success: true, replayed, message: "Refund recorded.", ...adminRefundView(order) });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        console.error("COD refund failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "Unable to record this refund." });
    } finally {
        if (session) await session.endSession();
    }
};
