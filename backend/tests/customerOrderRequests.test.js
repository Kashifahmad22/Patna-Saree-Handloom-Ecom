import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import productVariantModel from "../models/productVariantModel.js";
import notificationEventModel from "../models/notificationEventModel.js";
import { updateStatus } from "../controllers/orderController.js";
import { cancelOrder, declineCancellation, requestReturn } from "../controllers/orderRequestController.js";
import { recordCodRefund } from "../controllers/codRefundController.js";
import { serializeCustomerOrder } from "../utils/orderSerializers.js";
import { allowedNextStatuses } from "../utils/orderFulfillment.js";

// Orders are real Mongoose documents held in memory; only the database calls are replaced.
const USER = "665f1c2e8f1b2c0087654321";
const KEY = "0b7a9a40-1c1e-4b0e-9f0e-5b7f9d5f3a11";
const HOUR = 3600 * 1000;
let stored;
let stock;
let events;

const make = overrides => new orderModel({
    userId: USER, status: "Order Placed", paymentMethod: "COD", paymentStatus: "cod_pending",
    items: [{ productId: "p1", variantId: "v1", sku: "S1", name: "Silk Saree", quantity: 2, unitPricePaise: 250000 }],
    subtotalPaise: 500000, shippingPaise: 5000, totalPaise: 505000,
    address: { firstName: "Asha", email: "asha@example.com", phone: "9876543210" },
    ...overrides
});
const prepaid = overrides => make({ paymentMethod: "Razorpay", paymentStatus: "paid", payment: true, razorpayPaymentId: "pay_1", ...overrides });
const deliveredAt = (ago, overrides) => make({
    status: "Delivered",
    statusHistory: [{ kind: "fulfilment", from: "Out for delivery", to: "Delivered", at: new Date(Date.now() - ago), actor: "admin" }],
    ...overrides
});
const response = () => ({
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});
const call = async (handler, body, userId = USER) => {
    const res = response();
    await handler({ body: { orderId: String(stored._id), ...body }, auth: { userId } }, res);
    return res;
};

beforeEach(() => {
    stock = 5;
    events = [];
    mock.method(console, "error", () => {});
    mock.method(mongoose, "startSession", async () => ({ withTransaction: fn => fn(), async endSession() {} }));
    const find = match => ({ session() { return this; }, then: (a, b) => Promise.resolve(match ? stored : null).then(a, b) });
    mock.method(orderModel, "findById", id => find(String(id) === String(stored._id)));
    mock.method(orderModel, "findOne", filter => find(String(filter._id) === String(stored._id) && (filter.userId === undefined || filter.userId === stored.userId)));
    mock.method(orderModel.prototype, "save", async function save() { await this.validate(); return this; });
    mock.method(productVariantModel, "updateOne", async (filter, update) => {
        stock += update.$inc.stockOnHand || 0;
        return { modifiedCount: 1 };
    });
    mock.method(notificationEventModel, "updateOne", async (filter, update) => {
        events.push(update.$setOnInsert.type);
        return { upsertedCount: 1 };
    });
    mock.method(notificationEventModel, "find", () => ({ sort() { return this; }, limit() { return this; }, lean: async () => [] }));
});
afterEach(() => mock.restoreAll());

test("a customer cancels a cash-on-delivery order before dispatch and the stock comes back", async () => {
    for (const status of ["Order Placed", "Processing", "Packing", "Packed"]) {
        stored = make({ status });
        stock = 5;
        const res = await call(cancelOrder, { reason: "Ordered the wrong colour" });
        assert.equal(res.statusCode, 200, status);
        assert.equal(stored.status, "Cancelled");
        assert.equal(stock, 7);
        const entry = stored.statusHistory.at(-1);
        assert.equal(entry.actor, "customer");
        assert.match(entry.note, /wrong colour/);
    }
    assert.ok(events.includes("order_cancelled"));
});

test("an unpaid online order is cancelled straight away and can no longer be paid", async () => {
    stored = prepaid({ paymentStatus: "pending", payment: false, razorpayPaymentId: undefined });
    const res = await call(cancelOrder, {});
    assert.equal(res.statusCode, 200);
    assert.equal(stored.status, "Cancelled");
    assert.equal(stored.paymentStatus, "expired");
    assert.equal(stock, 5);
    assert.equal(stored.statusHistory.find(entry => entry.kind === "payment").actor, "customer");
});

test("a paid online order becomes a cancellation request, because the refund has to be sent first", async () => {
    stored = prepaid();
    const res = await call(cancelOrder, { reason: "Changed my mind" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.requested, true);
    assert.equal(stored.status, "Order Placed");
    assert.equal(stored.paymentStatus, "paid");
    assert.equal(stored.cancellationRequest.status, "open");
    assert.equal(stored.cancellationRequest.reason, "Changed my mind");
    assert.equal(stock, 5);
    assert.equal((await call(cancelOrder, {})).statusCode, 409);
});

test("cancellation is refused after dispatch, for other people's orders and for invalid input", async () => {
    for (const status of ["Shipped", "Out for delivery", "Delivered", "Cancelled", "Returned"]) {
        stored = make({ status });
        assert.equal((await call(cancelOrder, {})).statusCode, 409, status);
        assert.equal(stored.status, status);
    }
    stored = make();
    assert.equal((await call(cancelOrder, {}, "665f1c2e8f1b2c0000000000")).statusCode, 404);
    assert.equal((await call(cancelOrder, { orderId: "nope" })).statusCode, 400);
    assert.equal((await call(cancelOrder, { reason: "x".repeat(121) })).statusCode, 400);
    assert.equal((await call(cancelOrder, { reason: { $gt: "" } })).statusCode, 400);
    assert.equal(stored.status, "Order Placed");
});

test("an order with an open cancellation request cannot be shipped until the store decides", async () => {
    const shipping = { courierName: "DTDC", trackingNumber: "T1" };
    stored = prepaid({ status: "Packed", shipping, cancellationRequest: { status: "open", reason: "", requestedAt: new Date() } });
    assert.equal(allowedNextStatuses(stored).includes("Shipped"), false);
    assert.equal((await call(updateStatus, { status: "Shipped" })).statusCode, 409);
    assert.equal(stored.status, "Packed");

    assert.equal((await call(declineCancellation, {})).statusCode, 200);
    assert.equal(stored.cancellationRequest.status, "declined");
    assert.equal((await call(declineCancellation, {})).statusCode, 409);
    assert.equal((await call(updateStatus, { status: "Shipped" })).statusCode, 200);
    assert.equal(stored.status, "Shipped");
});

test("cancelling a refunded order closes its cancellation request and tells the customer", async () => {
    stored = prepaid({ paymentStatus: "refunded", refundedPaise: 505000, cancellationRequest: { status: "open", requestedAt: new Date() } });
    assert.equal((await call(updateStatus, { status: "Cancelled" })).statusCode, 200);
    assert.equal(stored.cancellationRequest.status, "completed");
    assert.deepEqual(events, ["order_cancelled"]);
});

test("a return can be requested within 7 days of delivery", async () => {
    stored = deliveredAt((7 * 24 - 1) * HOUR);
    const res = await call(requestReturn, { reason: "damaged", details: "Tear near the border" });
    assert.equal(res.statusCode, 200);
    assert.equal(stored.status, "Return Requested");
    assert.equal(stored.returnRequest.reason, "damaged");
    assert.equal(stored.returnRequest.details, "Tear near the border");
    assert.equal(stored.statusHistory.at(-1).actor, "customer");
});

test("a return is refused late, twice, without a known reason or details, or before delivery", async () => {
    const good = { reason: "damaged", details: "Tear near the border" };
    stored = deliveredAt((7 * 24 + 1) * HOUR);
    const late = await call(requestReturn, good);
    assert.equal(late.statusCode, 409);
    assert.match(late.body.message, /7 days/);
    stored = make({ status: "Shipped" });
    assert.equal((await call(requestReturn, good)).statusCode, 409);
    stored = make({ status: "Delivered" });
    assert.equal((await call(requestReturn, good)).statusCode, 409, "no recorded delivery time");
    stored = deliveredAt(HOUR, { returnRequest: { reason: "damaged", details: "x", requestedAt: new Date() } });
    assert.equal((await call(requestReturn, good)).statusCode, 409, "already reviewed once");
    stored = deliveredAt(HOUR);
    for (const bad of [{ ...good, reason: "bored" }, { ...good, details: "" }, { ...good, details: "x".repeat(501) }, { ...good, details: ["a"] }]) {
        assert.equal((await call(requestReturn, bad)).statusCode, 400);
    }
    assert.equal(stored.status, "Delivered");
});

test("customers see which actions are open to them and nothing internal", () => {
    assert.equal(serializeCustomerOrder(make()).cancelMode, "cancel");
    assert.equal(serializeCustomerOrder(prepaid()).cancelMode, "request");
    assert.equal(serializeCustomerOrder(make({ status: "Shipped" })).cancelMode, "");
    const open = serializeCustomerOrder(prepaid({ cancellationRequest: { status: "open", reason: "r", requestedAt: new Date() } }));
    assert.equal(open.cancelMode, "");
    assert.equal(open.cancellationRequest, "open");
    assert.equal(serializeCustomerOrder(make()).cancellationRequest, "");
    assert.ok(serializeCustomerOrder(deliveredAt(HOUR)).returnUntil);
    assert.equal(serializeCustomerOrder(deliveredAt((7 * 24 + 1) * HOUR)).returnUntil, null);
    assert.equal(serializeCustomerOrder(make()).returnUntil, null);
});

const codPaid = overrides => make({ status: "Returned", paymentStatus: "paid", payment: true, ...overrides });
const refund = { amountPaise: 505000, method: "upi", reference: "UTR12345", reason: "Returned, damaged", idempotencyKey: KEY };

test("a refund sent for a collected COD order is recorded once and emailed", async () => {
    stored = codPaid();
    const res = await call(recordCodRefund, refund);
    assert.equal(res.statusCode, 201);
    assert.equal(stored.paymentStatus, "refunded");
    assert.equal(stored.refundedPaise, 505000);
    assert.equal(stored.refunds[0].status, "processed");
    assert.equal(stored.refunds[0].reference, "UTR12345");
    assert.deepEqual(events, ["refund_processed"]);
    assert.equal((await call(recordCodRefund, refund)).body.replayed, true);
    assert.equal(stored.refunds.length, 1);
    assert.equal(stored.refundedPaise, 505000);
});

test("partial COD refunds add up and can never exceed what was collected", async () => {
    stored = codPaid();
    assert.equal((await call(recordCodRefund, { ...refund, amountPaise: 100000 })).statusCode, 201);
    assert.equal(stored.paymentStatus, "paid");
    const over = await call(recordCodRefund, { ...refund, amountPaise: 405001, idempotencyKey: KEY.replace("0b", "1b") });
    assert.equal(over.statusCode, 409);
    assert.equal(stored.refundedPaise, 100000);
});

test("a COD refund needs collected cash, a cash-on-delivery order and complete details", async () => {
    stored = codPaid({ paymentStatus: "cod_pending", payment: false });
    assert.equal((await call(recordCodRefund, refund)).statusCode, 409);
    stored = prepaid();
    assert.equal((await call(recordCodRefund, refund)).statusCode, 409);
    stored = codPaid();
    for (const bad of [{ amountPaise: 0 }, { amountPaise: 10.5 }, { method: "crypto" }, { reference: "" }, { reason: "no" }, { idempotencyKey: "x" }]) {
        assert.equal((await call(recordCodRefund, { ...refund, ...bad })).statusCode, 400, JSON.stringify(bad));
    }
    assert.equal((await call(recordCodRefund, { ...refund, method: "cash", reference: "" })).statusCode, 201);
});

test("a parcel that came late is a reason to return it", async () => {
    stored = deliveredAt(HOUR);
    assert.equal((await call(requestReturn, { reason: "late_delivery", details: "Came after the wedding" })).statusCode, 200);
    assert.equal(stored.returnRequest.reason, "late_delivery");
});
