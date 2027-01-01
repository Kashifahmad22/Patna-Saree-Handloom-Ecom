import assert from "node:assert/strict";
import test from "node:test";
import { couponDiscountPaise, evaluateCoupon, normaliseCode, parseCoupon } from "../utils/coupons.js";

const NOW = Date.parse("2027-01-10T06:00:00Z");
const coupon = extra => ({
    code: "WELCOME10", active: true, discountType: "percent", discountValue: 10, maxDiscountPaise: null, minOrderPaise: 0,
    startsAt: new Date(NOW - 1000), endsAt: null, usageLimit: null, perCustomerLimit: 1, firstOrderOnly: false, allowWithSale: true, ...extra
});
const form = extra => ({
    code: "welcome10", note: "Instagram", discountType: "percent", discountValue: 10, maxDiscountRupees: null, minOrderRupees: 0,
    startsAt: null, endsAt: null, usageLimit: null, perCustomerLimit: 1, firstOrderOnly: false, allowWithSale: true, listed: false, ...extra
});
const evaluate = (extra, context) => evaluateCoupon(coupon(extra), { subtotalPaise: 200000, onSale: false, now: NOW, ...context });
const refused = (extra, context, pattern) => assert.throws(() => evaluate(extra, context),
    error => error.status === 409 && error.code === "COUPON_UNAVAILABLE" && pattern.test(error.message));

test("a code is matched whatever its case and spaces", () => {
    assert.equal(normaliseCode("  welcome 10 "), "WELCOME10");
    for (const bad of [null, {}, ["A"], "", "AB", "A".repeat(21), "SAVE₹5", { $gt: "" }]) assert.equal(normaliseCode(bad), "");
});

test("the discount is whole rupees in the customer's favour, within the maximum, and never the whole order", () => {
    assert.equal(couponDiscountPaise(coupon(), 129900), 13000);
    assert.equal(couponDiscountPaise(coupon({ maxDiscountPaise: 10000 }), 500000), 10000);
    assert.equal(couponDiscountPaise(coupon({ discountType: "flat", discountValue: 200 }), 129900), 20000);
    assert.equal(couponDiscountPaise(coupon({ discountType: "flat", discountValue: 200 }), 15000), 14900);
    assert.equal(couponDiscountPaise(coupon({ discountValue: 90 }), 100), 0);
});

test("a coupon is refused with the reason", () => {
    assert.equal(evaluate(), 20000);
    assert.throws(() => evaluateCoupon(null, { subtotalPaise: 200000, now: NOW }), /not valid/);
    refused({ active: false }, {}, /not valid/);
    refused({ startsAt: new Date(NOW + 1000) }, {}, /not valid/);
    refused({ endsAt: new Date(NOW) }, {}, /expired/);
    refused({ minOrderPaise: 250000 }, {}, /₹500 more/);
    refused({ allowWithSale: false }, { onSale: true }, /during a sale/);
    refused({ usageLimit: 5 }, { usage: { total: 5, own: 0, orders: 0 } }, /fully used/);
    refused({}, { usage: { total: 1, own: 1, orders: 1 } }, /already used/);
    refused({ firstOrderOnly: true }, { usage: { total: 0, own: 0, orders: 1 } }, /first order/);
    assert.equal(evaluate({ perCustomerLimit: null }, { usage: { total: 9, own: 9, orders: 9 } }), 20000);
});

test("the admin form is checked on the server", () => {
    const values = parseCoupon(form({ maxDiscountRupees: 300, minOrderRupees: 999 }), NOW);
    assert.equal(values.code, "WELCOME10");
    assert.equal(values.maxDiscountPaise, 30000);
    assert.equal(values.minOrderPaise, 99900);
    assert.equal(values.startsAt.getTime(), NOW);
    for (const [change, pattern] of [
        [{ code: "a b" }, /code/i], [{ discountType: "free" }, /percentage or/], [{ discountValue: 91 }, /percentage/],
        [{ discountValue: 1.5 }, /percentage/], [{ discountType: "flat", discountValue: 500, minOrderRupees: 500 }, /minimum order/i],
        [{ usageLimit: 0 }, /whole number/], [{ perCustomerLimit: "2" }, /whole number/], [{ maxDiscountRupees: -1 }, /whole number/],
        [{ endsAt: new Date(NOW - 1).toISOString() }, /end/], [{ startsAt: "soon" }, /starts/], [{ listed: "yes" }, /yes or no/]
    ]) assert.throws(() => parseCoupon(form(change), NOW), error => error.status === 400 && pattern.test(error.message), JSON.stringify(change));
});
