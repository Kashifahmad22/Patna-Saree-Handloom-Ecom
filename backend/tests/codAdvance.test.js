import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import productVariantModel from "../models/productVariantModel.js";
import couponModel from "../models/couponModel.js";
import saleModel from "../models/saleModel.js";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import notificationEventModel from "../models/notificationEventModel.js";
import { placeOrder, quoteOrder } from "../controllers/orderController.js";
import { createRazorpayOrder, processCapturedPayment, razorpayGateway } from "../controllers/razorpayController.js";
import { codAdvanceTerms, onlineAmountPaise, onlineDiscountPaise } from "../utils/codAdvance.js";
import { applyCodRefund, codRefundProblem } from "../utils/codRefunds.js";
import { releaseCancelledOrder } from "../utils/orderCancellation.js";
import { allowedNextStatuses } from "../utils/orderFulfillment.js";
import { markCodCollected } from "../utils/orderPayments.js";
import { customerCancelMode } from "../utils/orderRequests.js";
import { serializeAdminOrder, serializeCustomerOrder } from "../utils/orderSerializers.js";
import { reviewState } from "../utils/paymentReview.js";
import { validateWebhookPayment } from "../utils/paymentSecurity.js";
import { applyPaymentAttempt, getPaymentBlock } from "../utils/paymentStateMachine.js";
import { applyRefund, validateRefundRequest } from "../utils/refunds.js";
import { buildEmail, buildWhatsappParams } from "../utils/notifications/templates.js";
import { defaultStorefrontSettings, parseStorefrontSettings, toPublicStorefrontSettings } from "../utils/storefrontSettings.js";

const USER_ID = "665f1c2e8f1b2c0087654321";
const ORDER_ID = "665f1c2e8f1b2c0012345678";
const PRODUCT_ID = "665f1c2e8f1b2c00aaaaaaa1";
const VARIANT_ID = "665f1c2e8f1b2c00bbbbbbb1";
const KEY = "0b7a9a40-1c1e-4b0e-9f0e-5b7f9d5f3a11";
const RAZORPAY_ENV = {
    RAZORPAY_MODE: "test", RAZORPAY_KEY_ID: "rzp_test_fake", RAZORPAY_KEY_SECRET: "s", RAZORPAY_WEBHOOK_SECRET: "w"
};
// 30% of a 2,550 rupee order is 765 rupees, which leaves 1,785 rupees for the courier to collect.
const TOTAL = 255000;
const ADVANCE = 76500;
const BALANCE = TOTAL - ADVANCE;

const query = value => ({
    session() { return this; }, select() { return this; }, lean() { return this; },
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject)
});
const response = () => ({
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});
const makeOrder = (overrides = {}) => {
    const order = {
        _id: ORDER_ID, userId: USER_ID, paymentMethod: "COD", paymentStatus: "pending", status: "Order Placed",
        payment: false, codAdvancePaise: ADVANCE, subtotalPaise: 250000, shippingPaise: 5000, totalPaise: TOTAL,
        razorpayOrderId: "order_A", razorpayPaymentId: "", razorpaySetupStatus: "ready",
        reservationHeld: true, reservationExpiresAt: new Date(Date.now() + 60000),
        fulfillmentHold: false, paymentReviewRequired: false, paymentReviewReason: "",
        refundedPaise: 0, refunds: [], capturedPayments: [], statusHistory: [],
        duplicatePaymentIds: Object.assign([], { addToSet(id) { this.push(id); } }),
        address: { firstName: "Asha", email: "asha@example.com", phone: "9876543210" },
        items: [{ variantId: VARIANT_ID, name: "Silk Saree", quantity: 1, unitPricePaise: 250000 }],
        ...overrides
    };
    order.save = async () => order;
    return order;
};
const advancePaid = overrides => makeOrder({
    paymentStatus: "cod_pending", razorpayPaymentId: "pay_1", advancePaidAt: new Date(), reservationHeld: false, ...overrides
});
const collected = overrides => advancePaid({
    paymentStatus: "paid", payment: true, paidAt: new Date(), status: "Delivered", ...overrides
});
const payment = overrides => ({ id: "pay_1", order_id: "order_A", amount: ADVANCE, currency: "INR", status: "captured", ...overrides });
const gatewayRefund = (amount, overrides) => ({ id: "rfnd_1", payment_id: "pay_1", amount, currency: "INR", status: "processed", ...overrides });

let savedEnv;
let order;
let created;
let staged;
let stockUpdates;
let settings;
let sales;
let gatewayOrders;

beforeEach(() => {
    savedEnv = Object.fromEntries(Object.keys(RAZORPAY_ENV).map(key => [key, process.env[key]]));
    Object.assign(process.env, RAZORPAY_ENV);
    created = []; staged = []; stockUpdates = []; gatewayOrders = [];
    sales = [];
    settings = structuredClone(defaultStorefrontSettings);
    order = makeOrder();
    mock.method(console, "error", () => {});
    mock.method(mongoose, "startSession", async () => ({ withTransaction: fn => fn(), endSession: async () => {} }));
    mock.method(orderModel, "findOne", filter => query(filter.razorpayOrderId === order.razorpayOrderId ? order : null));
    mock.method(orderModel, "create", async ([doc]) => {
        const saved = makeOrder({ razorpayOrderId: undefined, razorpaySetupStatus: undefined, ...doc });
        created.push(saved);
        return [saved];
    });
    mock.method(userModel, "findById", () => query({ _id: USER_ID }));
    mock.method(userModel, "updateOne", async () => ({ modifiedCount: 1 }));
    mock.method(productModel, "find", () => query([{ _id: PRODUCT_ID, name: "Silk Saree", pricePaise: 250000, images: [] }]));
    mock.method(productVariantModel, "find", () => query([{ _id: VARIANT_ID, productId: PRODUCT_ID, sku: "S1", stockOnHand: 5, reserved: 0 }]));
    mock.method(productVariantModel, "exists", () => query(true));
    mock.method(productVariantModel, "updateOne", async (filter, update) => { stockUpdates.push(update.$inc); return { modifiedCount: 1 }; });
    mock.method(storefrontSettingsModel, "findOne", () => query(settings));
    mock.method(saleModel, "find", () => ({ session() { return this; }, lean: async () => sales }));
    mock.method(notificationEventModel, "updateOne", async (filter, update) => { staged.push(update.$setOnInsert); return { upsertedCount: 1 }; });
    mock.method(notificationEventModel, "find", () => ({ sort() { return this; }, limit() { return this; }, lean: async () => [] }));
    mock.method(razorpayGateway, "client", () => ({
        orders: { create: async body => { gatewayOrders.push(body); return { id: "order_NEW", ...body }; } }
    }));
});

afterEach(() => {
    mock.restoreAll();
    for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
});

const checkout = body => ({
    auth: { userId: USER_ID },
    body: {
        idempotencyKey: KEY,
        address: {
            firstName: "Asha", lastName: "Verma", email: "asha@example.com", phone: "9876543210",
            street: "12 Gandhi Road", city: "Patna", state: "Bihar", zipcode: "800001", country: "India"
        },
        items: [{ productId: PRODUCT_ID, variantId: VARIANT_ID, quantity: 1 }], ...body
    }
});

// Settings
test("a store that never set them asks for a 30% advance and gives 5% off online payments", () => {
    const saved = new storefrontSettingsModel({});
    assert.equal(saved.codAdvancePercent, 30);
    assert.equal(saved.onlineDiscountPercent, 5);
    for (const none of [null, {}]) {
        assert.equal(codAdvanceTerms(none, TOTAL).codAdvancePaise, ADVANCE);
        assert.equal(onlineDiscountPaise(none, 250000), 12500);
    }
});

test("both percentages accept whole numbers within their limits, and zero turns them off", () => {
    const parse = change => parseStorefrontSettings({ ...structuredClone(defaultStorefrontSettings), ...change });
    for (const [field, max] of [["codAdvancePercent", 90], ["onlineDiscountPercent", 50]]) {
        for (const good of [0, 1, max]) assert.equal(parse({ [field]: good })[field], good);
        for (const bad of [-1, max + 1, 2.5, "5", null]) assert.throws(() => parse({ [field]: bad }), /whole number/);
    }
    const body = structuredClone(defaultStorefrontSettings);
    delete body.codAdvancePercent;
    delete body.onlineDiscountPercent;
    const parsed = parseStorefrontSettings(body);
    assert.equal("codAdvancePercent" in parsed || "onlineDiscountPercent" in parsed, false, "a page that omits them cannot erase them");
});

test("shoppers see the terms only while online payment works; the admin always sees the saved ones", () => {
    const on = toPublicStorefrontSettings(settings, { prepaidAvailable: true }).checkout;
    assert.deepEqual([on.codAdvancePercent, on.onlineDiscountPercent], [30, 5]);
    const off = toPublicStorefrontSettings(settings, { prepaidAvailable: false });
    assert.deepEqual([off.checkout.codAdvancePercent, off.checkout.onlineDiscountPercent], [0, 0]);
    assert.deepEqual([off.codAdvancePercent, off.onlineDiscountPercent], [30, 5]);
});

test("the advance is a share of the whole order, in whole rupees", () => {
    assert.deepEqual(codAdvanceTerms(settings, TOTAL), { codAvailable: true, codAdvancePaise: ADVANCE });
    assert.equal(codAdvanceTerms(settings, 264800).codAdvancePaise, 79400, "794.40 becomes 794");
    assert.equal(codAdvanceTerms(settings, 200).codAdvancePaise, 100, "never below the one rupee Razorpay minimum");
    assert.deepEqual(codAdvanceTerms(settings, 100), { codAvailable: false, codAdvancePaise: 0 });
    assert.deepEqual(codAdvanceTerms({ codAdvancePercent: 0 }, TOTAL), { codAvailable: true, codAdvancePaise: 0 });
    delete process.env.RAZORPAY_KEY_SECRET;
    assert.deepEqual(codAdvanceTerms(settings, TOTAL), { codAvailable: true, codAdvancePaise: 0 });
    assert.equal(onlineDiscountPaise(settings, 250000), 0);
});

// Online payment discount
test("paying the whole order online takes 5% off the items, not off shipping", async () => {
    const res = response();
    await createRazorpayOrder(checkout({ onlineDiscountPaise: 200000 }), res);
    assert.equal(res.statusCode, 201);
    assert.equal(created[0].onlineDiscountPaise, 12500);
    assert.equal(created[0].shippingPaise, 5000);
    assert.equal(created[0].totalPaise, 242500);
    assert.equal(gatewayOrders[0].amount, 242500);
});

test("cash orders never get the discount, with or without an advance", async () => {
    await createRazorpayOrder(checkout({ paymentMethod: "COD" }), response());
    settings.codAdvancePercent = 0;
    await placeOrder(checkout(), response());
    assert.equal(created.length, 2);
    for (const doc of created) {
        assert.equal(doc.onlineDiscountPaise || 0, 0);
        assert.equal(doc.totalPaise, TOTAL);
    }
});

test("free shipping is judged on the price of the items before the discount", async () => {
    settings.shipping = { ...settings.shipping, freeShippingThresholdPaise: 250000 };
    await createRazorpayOrder(checkout(), response());
    assert.equal(created[0].shippingPaise, 0);
    assert.equal(created[0].totalPaise, 237500);
});

test("the discount reaches the shopper, the admin and the email", () => {
    const paid = makeOrder({ paymentMethod: "Razorpay", codAdvancePaise: 0, paymentStatus: "paid", payment: true, onlineDiscountPaise: 12500, totalPaise: 242500 });
    assert.equal(serializeCustomerOrder(paid).onlineDiscountPaise, 12500);
    assert.equal(serializeAdminOrder(paid).onlineDiscountPaise, 12500);
    const email = buildEmail("payment_success", paid, {});
    assert.match(email.text, /Online payment discount: -₹125\.00/);
    assert.match(email.text, /Total: ₹2,425\.00/);
});

// Checkout
test("the quote tells checkout how much is due now", async () => {
    const res = response();
    await quoteOrder(checkout(), res);
    assert.equal(res.body.totalPaise, TOTAL);
    assert.equal(res.body.codAvailable, true);
    assert.equal(res.body.codAdvancePaise, ADVANCE);
    assert.equal(res.body.onlineDiscountPaise, 12500);
});

test("a cash order cannot skip the advance", async () => {
    const res = response();
    await placeOrder(checkout(), res);
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.code, "COD_ADVANCE_REQUIRED");
    assert.match(res.body.message, /₹765/);
    assert.equal(created.length, 0);
});

test("cash on delivery is unchanged while no advance is set", async () => {
    settings.codAdvancePercent = 0;
    const res = response();
    await placeOrder(checkout(), res);
    assert.equal(res.statusCode, 201);
    assert.equal(created[0].paymentStatus, "cod_pending");
});

test("an advance checkout reserves stock and charges only the advance, whatever the browser sends", async () => {
    const res = response();
    await createRazorpayOrder(checkout({ paymentMethod: "COD", codAdvancePaise: 100, amount: 100 }), res);
    assert.equal(res.statusCode, 201);
    assert.equal(gatewayOrders[0].amount, ADVANCE);
    assert.equal(created[0].razorpayMode, "test", "the order remembers which keys took its payment");
    assert.equal(res.body.amount, ADVANCE);
    assert.equal(res.body.balancePaise, BALANCE);
    assert.equal(created[0].paymentMethod, "COD");
    assert.equal(created[0].paymentStatus, "pending");
    assert.equal(created[0].codAdvancePaise, ADVANCE);
    assert.equal(created[0].totalPaise, TOTAL);
    assert.deepEqual(stockUpdates, [{ reserved: 1 }]);
    assert.equal(staged.length, 0, "nothing is confirmed to the customer before the advance is paid");
});

test("the quote, a cash order and an online order all use the sale price, and the other offers work on top of it", async () => {
    sales = [{ name: "Winter Sale", discountType: "percent", discountValue: 20, startsAt: new Date(Date.now() - 1000), endsAt: new Date(Date.now() + 60000) }];
    const quote = response();
    await quoteOrder(checkout(), quote);
    assert.equal(quote.body.subtotalPaise, 200000);
    assert.equal(quote.body.onlineDiscountPaise, 10000);
    const online = response();
    await createRazorpayOrder(checkout({ expectedTotalPaise: quote.body.totalPaise - 10000 }), online);
    assert.equal(online.statusCode, 201);
    assert.equal(gatewayOrders[0].amount, quote.body.totalPaise - 10000);
    const cash = response();
    await createRazorpayOrder(checkout({ paymentMethod: "COD", expectedTotalPaise: quote.body.totalPaise }), cash);
    assert.equal(gatewayOrders[1].amount, quote.body.codAdvancePaise);
    assert.equal(created[1].items[0].saleName, "Winter Sale");
});

test("when a sale ends during checkout, the old total is refused before any stock is held", async () => {
    for (const [pay, method] of [[createRazorpayOrder, "COD"], [createRazorpayOrder, "Razorpay"]]) {
        const res = response();
        await pay(checkout({ paymentMethod: method, expectedTotalPaise: 200000 }), res);
        assert.equal(res.statusCode, 409);
        assert.equal(res.body.code, "PRICE_CHANGED");
    }
    settings.codAdvancePercent = 0;
    const res = response();
    await placeOrder(checkout({ expectedTotalPaise: 200000 }), res);
    assert.equal(res.body.code, "PRICE_CHANGED");
    assert.equal(created.length, 0);
});

test("paying the whole order online takes no advance", async () => {
    const res = response();
    await createRazorpayOrder(checkout(), res);
    assert.equal(created[0].paymentMethod, "Razorpay");
    assert.equal(created[0].codAdvancePaise, 0);
});

test("an advance checkout is refused when no advance applies to the order", async () => {
    settings.codAdvancePercent = 0;
    const off = response();
    await createRazorpayOrder(checkout({ paymentMethod: "COD" }), off);
    assert.equal(off.statusCode, 409);
    // A one rupee order leaves nothing for the courier to collect.
    settings.codAdvancePercent = 30;
    settings.shipping = { ...settings.shipping, feePaise: 0 };
    mock.method(productModel, "find", () => query([{ _id: PRODUCT_ID, name: "Silk Saree", pricePaise: 100, images: [] }]));
    for (const handler of [createRazorpayOrder, placeOrder]) {
        const res = response();
        await handler(checkout({ paymentMethod: "COD" }), res);
        assert.equal(res.statusCode, 409);
        assert.match(res.body.message, /pay online/i);
    }
    assert.equal(created.length, 0);
});

// Settlement
test("a captured advance confirms the order, takes the stock and leaves the balance due", async () => {
    await processCapturedPayment(payment());
    assert.equal(order.paymentStatus, "cod_pending");
    assert.equal(order.payment, false);
    assert.ok(order.advancePaidAt);
    assert.equal(order.paidAt, undefined);
    assert.equal(order.razorpayPaymentId, "pay_1");
    assert.deepEqual(stockUpdates, [{ stockOnHand: -1, reserved: -1 }]);
    assert.match(staged[0].dedupeKey, /payment_success/);

    await processCapturedPayment(payment());
    assert.equal(stockUpdates.length, 1, "a repeat confirmation must not take stock twice");
    await processCapturedPayment(payment({ id: "pay_2" }));
    assert.equal(order.paymentReviewReason, "duplicate_payment");
    assert.equal(stockUpdates.length, 1);
});

test("a payment of any other amount never counts as the advance", async () => {
    await assert.rejects(processCapturedPayment(payment({ amount: TOTAL })), /does not match/);
    await assert.rejects(processCapturedPayment(payment({ amount: 100 })), /does not match/);
    assert.equal(order.paymentStatus, "pending");
    const failed = payment({ status: "failed" });
    assert.ok(validateWebhookPayment(failed, order, "payment.failed"));
    assert.ok(!validateWebhookPayment({ ...failed, amount: TOTAL }, order, "payment.failed"));
});

test("a paid advance cannot be paid again or undone by a late failure", () => {
    const paid = advancePaid();
    assert.equal(getPaymentBlock(paid).code, "ORDER_ALREADY_PAID");
    assert.equal(applyPaymentAttempt(paid, payment(), "failed"), "ignored");
    assert.equal(paid.paymentStatus, "cod_pending");
});

// Fulfilment
test("the parcel cannot be packed or shipped until the advance is paid", () => {
    for (const paymentStatus of ["pending", "authorized", "failed", "expired"]) {
        assert.deepEqual(allowedNextStatuses(makeOrder({ paymentStatus })), ["Order Placed", "Cancelled"]);
    }
    assert.ok(allowedNextStatuses(advancePaid()).includes("Packed"));
    assert.ok(!allowedNextStatuses(advancePaid({ fulfillmentHold: true })).includes("Packed"));
    assert.ok(allowedNextStatuses(makeOrder({ codAdvancePaise: 0, paymentStatus: "cod_pending" })).includes("Packed"));
});

test("an advance taken without stock can be released for fulfilment after review", () => {
    const held = advancePaid({ fulfillmentHold: true, paymentReviewRequired: true, paymentReviewReason: "stock_unavailable" });
    assert.equal(reviewState(held).release.allowed, true);
});

test("collecting the cash completes the payment", () => {
    const delivered = advancePaid({ status: "Delivered" });
    assert.deepEqual(markCodCollected(delivered), { applied: true });
    assert.equal(delivered.paymentStatus, "paid");
    assert.ok(delivered.paidAt);
});

// Cancellation
test("a customer whose advance is paid asks to cancel; an unpaid one cancels at once", () => {
    assert.equal(customerCancelMode(makeOrder()), "cancel");
    assert.equal(customerCancelMode(advancePaid()), "request");
    assert.equal(customerCancelMode(makeOrder({ codAdvancePaise: 0, paymentStatus: "cod_pending" })), "cancel");
});

test("cancelling gives back exactly the stock the order holds", async () => {
    const unpaid = makeOrder();
    await releaseCancelledOrder(unpaid, null, "customer");
    assert.deepEqual(stockUpdates.splice(0), [{ reserved: -1 }]);
    assert.equal(unpaid.paymentStatus, "expired");

    await releaseCancelledOrder(advancePaid(), null, "admin");
    assert.deepEqual(stockUpdates.splice(0), [{ stockOnHand: 1 }]);

    const held = advancePaid({ fulfillmentHold: true, paymentReviewRequired: true, paymentReviewReason: "stock_unavailable" });
    await releaseCancelledOrder(held, null, "admin");
    assert.deepEqual(stockUpdates, []);
    assert.equal(held.paymentReviewReason, "order_cancelled");

    const expired = makeOrder({ paymentStatus: "expired", reservationHeld: false });
    await releaseCancelledOrder(expired, null, "admin");
    assert.deepEqual(stockUpdates, [], "an expired order holds no stock");
});

test("a cancelled order says what is still to be refunded, at every step", () => {
    const view = target => {
        const { refundStatus, refundDuePaise } = serializeCustomerOrder(target);
        return [refundStatus, refundDuePaise, serializeAdminOrder(target).refundDuePaise];
    };
    assert.deepEqual(view(advancePaid()), ["none", 0, 0], "a live order owes nothing");
    const target = advancePaid({ status: "Cancelled" });
    assert.deepEqual(view(target), ["due", ADVANCE, ADVANCE]);
    applyRefund(target, gatewayRefund(ADVANCE, { status: "pending" }));
    assert.deepEqual(view(target), ["pending", 0, 0]);
    assert.equal(serializeCustomerOrder(target).refundPendingPaise, ADVANCE);
    applyRefund(target, gatewayRefund(ADVANCE));
    assert.deepEqual(view(target), ["refunded", 0, 0]);
    assert.ok(serializeCustomerOrder(target).refundedAt);

    const half = advancePaid({ status: "Cancelled" });
    applyRefund(half, gatewayRefund(ADVANCE - 500));
    assert.deepEqual(view(half), ["due", 500, 500]);
    assert.deepEqual(view(makeOrder({ status: "Cancelled", paymentStatus: "expired" })), ["none", 0, 0], "never paid");
    const failed = advancePaid({ status: "Cancelled" });
    applyRefund(failed, gatewayRefund(ADVANCE, { status: "failed" }));
    assert.deepEqual(view(failed), ["failed", ADVANCE, ADVANCE], "the store still has to send it");
});

test("a payment the bank approved but nobody collected is explained as such", () => {
    const target = makeOrder({
        status: "Cancelled", paymentStatus: "authorized", reservationHeld: false,
        paymentReviewRequired: true, fulfillmentHold: true, paymentReviewReason: "authorized_on_closed_order"
    });
    assert.equal(serializeCustomerOrder(target).paymentIssue, "uncollected");
    assert.equal(serializeCustomerOrder(target).refundStatus, "none");
});

// Refunds
const ask = (target, amountPaise) => validateRefundRequest(target, { amountPaise, reason: "Customer cancelled" });

test("an online refund is limited to the advance", () => {
    assert.equal(onlineAmountPaise(order), ADVANCE);
    assert.equal(ask(makeOrder(), ADVANCE).code, "NO_CAPTURED_PAYMENT");
    assert.equal(ask(advancePaid(), ADVANCE), null);
    assert.equal(ask(advancePaid(), ADVANCE + 1).code, "REFUND_EXCEEDS_CAPTURED");
    assert.equal(ask(collected(), TOTAL).code, "REFUND_EXCEEDS_CAPTURED");
    assert.equal(ask(makeOrder({ codAdvancePaise: 0, paymentStatus: "cod_pending" }), 100).code, "REFUND_NOT_SUPPORTED");
});

test("the advance cannot be refunded while the courier is collecting the balance", () => {
    for (const status of ["Shipped", "Out for delivery", "Delivered"]) {
        assert.equal(ask(advancePaid({ status }), ADVANCE).code, "CASH_NOT_SETTLED", status);
    }
    assert.equal(ask(advancePaid({ status: "Returned" }), ADVANCE), null);
    assert.equal(ask(advancePaid({ status: "Cancelled" }), ADVANCE), null);
});

test("refunding the whole advance before delivery closes the payment", () => {
    const target = advancePaid();
    const result = applyRefund(target, gatewayRefund(ADVANCE));
    assert.equal(result.fullyRefunded, true);
    assert.equal(target.paymentStatus, "refunded");
    assert.ok(!allowedNextStatuses(target).includes("Packed"));
});

test("after delivery the advance goes back online and the balance by hand, each within its own limit", () => {
    const target = collected();
    assert.match(codRefundProblem(target, BALANCE + 1), /Only ₹1785\.00/);
    applyCodRefund(target, { amountPaise: BALANCE, method: "upi", reference: "UTR1", reason: "Damaged", idempotencyKey: KEY });
    assert.equal(target.paymentStatus, "paid", "the advance is still with the store");
    assert.match(codRefundProblem(target, 1), /Only ₹0\.00/);

    const view = serializeAdminOrder(target);
    assert.equal(view.refundSummary.capturedPaise, ADVANCE);
    assert.equal(view.refundSummary.remainingPaise, ADVANCE, "a cash refund must not use up the online limit");
    assert.equal(view.cashRefundSummary.remainingPaise, 0);

    assert.equal(ask(target, ADVANCE), null);
    assert.equal(applyRefund(target, gatewayRefund(ADVANCE)).fullyRefunded, true);
    assert.equal(target.refundedPaise, TOTAL);
    assert.equal(target.paymentStatus, "refunded");
});

test("the two refunds can also be made in the other order", () => {
    const target = collected();
    applyRefund(target, gatewayRefund(ADVANCE));
    assert.equal(target.paymentStatus, "paid");
    assert.equal(codRefundProblem(target, BALANCE), "");
    applyCodRefund(target, { amountPaise: BALANCE, method: "cash", reference: "", reason: "Damaged", idempotencyKey: KEY });
    assert.equal(target.paymentStatus, "refunded");
});

test("no cash can be refunded before any was collected", () => {
    assert.match(codRefundProblem(advancePaid({ status: "Returned" }), 100), /nothing to refund/);
});

// What people are told
test("customers and the admin see the advance and the balance", () => {
    const before = serializeCustomerOrder(makeOrder());
    assert.equal(before.codAdvancePaise, ADVANCE);
    assert.equal(before.advancePaid, false);
    assert.equal(before.balancePaise, BALANCE);
    const after = serializeCustomerOrder(advancePaid());
    assert.equal(after.advancePaid, true);
    const plain = serializeCustomerOrder(makeOrder({ codAdvancePaise: undefined, paymentStatus: "cod_pending" }));
    assert.equal(plain.codAdvancePaise, 0);
    assert.equal(plain.balancePaise, TOTAL);
});

test("the confirmation message states what was paid and what is due", () => {
    const { text } = buildEmail("payment_success", advancePaid());
    assert.match(text, /advance of ₹765\.00/);
    assert.match(text, /₹1,785\.00 in cash/);
    assert.match(text, /To pay on delivery: ₹1,785\.00/);
    assert.doesNotMatch(text, /Payment status: To be paid on delivery/);
    assert.equal(buildWhatsappParams("payment_success", advancePaid())[2], "₹765.00");

    const cancelled = buildEmail("order_cancelled", advancePaid({ status: "Cancelled" })).text;
    assert.match(cancelled, /We will refund ₹765\.00 to the payment method you used/);
    assert.doesNotMatch(cancelled, /nothing to pay\./i);
    assert.doesNotMatch(cancelled, /To pay on delivery/);

    const refunded = advancePaid();
    applyRefund(refunded, gatewayRefund(ADVANCE));
    assert.match(buildEmail("refund_processed", refunded).text, /original payment method/);
});

test("a request key made for one payment choice never brings back the other amount", async () => {
    await createRazorpayOrder(checkout({ paymentMethod: "COD" }), response());
    mock.method(orderModel, "findOne", () => query(created[0]));
    const same = response();
    await createRazorpayOrder(checkout({ paymentMethod: "COD" }), same);
    assert.equal(same.body.amount, ADVANCE);
    const other = response();
    await createRazorpayOrder(checkout(), other);
    assert.equal(other.statusCode, 409);
    assert.match(other.body.message, /start a new checkout/, "the storefront resets its key on this wording");
    assert.equal(created.length, 1);
});

// Coupons
const withCoupon = (extra, used = {}) => {
    const coupon = {
        _id: "665f1c2e8f1b2c00ccccccc1", code: "WELCOME10", active: true, discountType: "percent", discountValue: 10, maxDiscountPaise: null,
        minOrderPaise: 0, startsAt: new Date(0), endsAt: null, usageLimit: 100, perCustomerLimit: 1, firstOrderOnly: false, allowWithSale: true, ...extra
    };
    const claims = [];
    const find = filter => ({ lean: async () => filter.code === coupon.code ? coupon : null });
    mock.method(couponModel, "findOne", find);
    mock.method(couponModel, "findOneAndUpdate", (filter, update, options) => { claims.push(options); return find(filter); });
    mock.method(orderModel, "countDocuments", filter => query((filter.$or ? used.total : used.own) || 0));
    return claims;
};

test("a coupon comes off first, then the online discount, and the order remembers both", async () => {
    withCoupon();
    const res = Object.assign(response(), { locals: {} });
    await quoteOrder(checkout({ couponCode: "welcome10" }), res);
    assert.deepEqual(res.body.coupon, { code: "WELCOME10", discountPaise: 25000 });
    assert.equal(res.body.totalPaise, 230000);
    assert.equal(res.body.onlineDiscountPaise, 11250);
    assert.equal(res.body.codAdvancePaise, 69000);
    const paid = response();
    await createRazorpayOrder(checkout({ couponCode: "welcome10", expectedTotalPaise: 218750 }), paid);
    assert.equal(paid.statusCode, 201);
    assert.equal(gatewayOrders[0].amount, 218750);
    assert.deepEqual([created[0].couponCode, created[0].couponDiscountPaise, created[0].onlineDiscountPaise], ["WELCOME10", 25000, 11250]);
    assert.equal(serializeCustomerOrder(created[0]).couponDiscountPaise, 25000);
    assert.match(buildEmail("order_placed", created[0], {}).text, /Coupon WELCOME10/);
});

test("a cash advance is worked out after the coupon", async () => {
    withCoupon();
    await createRazorpayOrder(checkout({ paymentMethod: "COD", couponCode: "WELCOME10" }), response());
    assert.equal(created[0].totalPaise, 230000);
    assert.equal(created[0].codAdvancePaise, 69000);
});

test("a used or unknown coupon keeps the normal price in the quote and never places an order", async () => {
    for (const [code, used, reason] of [["WELCOME10", { own: 1 }, /already used/], ["WELCOME10", { total: 100 }, /fully used/], ["NOPE", {}, /not valid/], [{ $gt: "" }, {}, /not valid/]]) {
        const claims = withCoupon({}, used);
        const res = Object.assign(response(), { locals: {} });
        await quoteOrder(checkout({ couponCode: code }), res);
        assert.match(res.body.couponMessage, reason);
        assert.deepEqual([res.body.coupon, res.body.totalPaise, res.locals.couponRefused], [null, TOTAL, true]);
        const order = response();
        await createRazorpayOrder(checkout({ couponCode: code }), order);
        assert.equal(order.statusCode, 409);
        assert.equal(order.body.code, "COUPON_UNAVAILABLE");
        settings.codAdvancePercent = 0;
        const cash = response();
        await placeOrder(checkout({ couponCode: code }), cash);
        assert.equal(cash.body.code, "COUPON_UNAVAILABLE");
        assert.ok(claims.every(options => options.session), "the claim is part of the order's transaction");
    }
    assert.equal(created.length, 0);
});
