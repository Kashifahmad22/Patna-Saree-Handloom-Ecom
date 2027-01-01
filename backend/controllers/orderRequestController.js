import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import { historyEntry, recordFulfilmentStatus } from "../utils/orderFulfillment.js";
import { closeCancellationRequest, releaseCancelledOrder } from "../utils/orderCancellation.js";
import { RETURN_REASONS, RETURN_WINDOW_DAYS, cleanRequestText, customerCancelMode, returnDeadline } from "../utils/orderRequests.js";
import { serializeCustomerOrder } from "../utils/orderSerializers.js";
import { dispatchNotifications, stageNotification } from "../utils/notifications/index.js";

const fail = (message, status) => Object.assign(new Error(message), { status });

// Loads one order inside a transaction, applies the change and saves it. The customer filter is part of the
// query, so someone else's order is simply not found.
const changeOrder = async (res, filter, change) => {
    if (!mongoose.Types.ObjectId.isValid(filter._id)) {
        return res.status(400).json({ success: false, message: "Invalid order ID." });
    }
    let session;
    try {
        session = await mongoose.startSession();
        let body;
        await session.withTransaction(async () => {
            const order = await orderModel.findOne(filter).session(session);
            if (!order) throw fail("Order not found.", 404);
            body = await change(order, session);
            await order.save({ session });
        });
        dispatchNotifications();
        return res.json({ success: true, ...body() });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        console.error("Order request failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "Unable to update this order. Please try again." });
    } finally {
        if (session) await session.endSession();
    }
};

export const cancelOrder = (req, res) => {
    const { orderId, reason: rawReason } = req.body || {};
    const reason = cleanRequestText(rawReason, { max: 120 });
    if (reason === null) {
        return res.status(400).json({ success: false, message: "The reason must be text of up to 120 characters." });
    }
    return changeOrder(res, { _id: orderId, userId: req.auth.userId }, async (order, session) => {
        const mode = customerCancelMode(order);
        if (!mode) throw fail("This order can no longer be cancelled here. Please contact us for help.", 409);
        if (mode === "request") {
            order.cancellationRequest = { status: "open", reason, requestedAt: new Date() };
            order.statusHistory.push(historyEntry({
                kind: "payment", from: order.paymentStatus, to: order.paymentStatus, actor: "customer",
                note: `Cancellation requested${reason ? `: ${reason}` : "."}`
            }));
            return () => ({
                requested: true,
                message: "We have received your cancellation request. We will refund your payment and cancel the order.",
                order: serializeCustomerOrder(order)
            });
        }
        await releaseCancelledOrder(order, session, "customer");
        recordFulfilmentStatus(order, "Cancelled", "customer", `Cancelled by the customer${reason ? `: ${reason}` : "."}`);
        await stageNotification(order, "order_cancelled", { session });
        return () => ({ requested: false, message: "Your order has been cancelled.", order: serializeCustomerOrder(order) });
    });
};

export const requestReturn = (req, res) => {
    const { orderId, reason, details: rawDetails } = req.body || {};
    const details = cleanRequestText(rawDetails, { min: 5, max: 500 });
    if (typeof reason !== "string" || !Object.hasOwn(RETURN_REASONS, reason) || details === null) {
        return res.status(400).json({ success: false, message: "Choose a reason and describe the problem in 5 to 500 characters." });
    }
    return changeOrder(res, { _id: orderId, userId: req.auth.userId }, async order => {
        if (order.returnRequest?.requestedAt) throw fail("A return was already requested for this order. Please contact us for help.", 409);
        if (!returnDeadline(order)) {
            throw fail(`Returns can be requested here within ${RETURN_WINDOW_DAYS} days of delivery. Please contact us for help.`, 409);
        }
        order.returnRequest = { reason, details, requestedAt: new Date() };
        recordFulfilmentStatus(order, "Return Requested", "customer", `${RETURN_REASONS[reason]}: ${details}`.slice(0, 200));
        return () => ({
            message: "We have received your return request. Please keep the item unused, with its tags and packaging.",
            order: serializeCustomerOrder(order)
        });
    });
};

export const declineCancellation = (req, res) =>
    changeOrder(res, { _id: req.body?.orderId }, async order => {
        if (order.cancellationRequest?.status !== "open") throw fail("This order has no open cancellation request.", 409);
        closeCancellationRequest(order, "declined");
        order.statusHistory.push(historyEntry({
            kind: "payment", from: order.paymentStatus, to: order.paymentStatus, actor: "admin", note: "Cancellation request declined."
        }));
        return () => ({ message: "Cancellation request declined. The order can be shipped." });
    });
