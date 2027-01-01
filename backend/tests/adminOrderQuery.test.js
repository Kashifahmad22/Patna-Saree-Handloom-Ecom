import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import orderModel from "../models/orderModel.js";
import { allOrders } from "../controllers/orderController.js";
import { buildOrderQuery } from "../utils/adminOrderQuery.js";
import { REFUND_DUE_FILTER } from "../utils/refunds.js";

afterEach(() => mock.restoreAll());

test("page and limit are bounded and default to the first 25 orders", () => {
    assert.deepEqual(buildOrderQuery({}), { filter: {}, page: 1, limit: 25 });
    assert.equal(buildOrderQuery({ limit: 5000 }).limit, 100);
    assert.equal(buildOrderQuery({ page: -3, limit: "x" }).page, 1);
    assert.equal(buildOrderQuery(undefined).limit, 25);
});

test("filters accept known values only", () => {
    assert.deepEqual(buildOrderQuery({ status: "Packed" }).filter, { $and: [{ status: "Packed" }] });
    assert.deepEqual(buildOrderQuery({ paymentStatus: "cod_pending" }).filter, { $and: [{ paymentStatus: "cod_pending" }] });
    assert.deepEqual(buildOrderQuery({ status: "all", paymentStatus: "all", search: "  " }).filter, {});
    assert.deepEqual(buildOrderQuery({ status: { $ne: "" }, paymentStatus: "bogus", search: { $gt: "" } }).filter, {});
    assert.deepEqual(buildOrderQuery({ attention: "refund" }).filter, { $and: [REFUND_DUE_FILTER] });
    assert.deepEqual(buildOrderQuery({ attention: "cancellation" }).filter, { $and: [{ "cancellationRequest.status": "open" }] });
});

test("search finds an order by reference, id, phone, name, tracking number and treats input as text", () => {
    const clause = search => JSON.stringify(buildOrderQuery({ search }).filter, (k, v) => v instanceof RegExp ? String(v) : v);
    assert.match(clause("PSH-26311FA177C1"), /26311fa177c1/);
    assert.match(clause("665f1c2e8f1b2c0012345678"), /665f1c2e8f1b2c0012345678/);
    assert.match(clause("+91 98765 43210"), /address\.phone.*9876543210/);
    assert.match(clause("Asha Devi"), /address\.firstName/);
    assert.match(clause("AWB99"), /shipping\.trackingNumber/);
    assert.match(clause("a.*b"), /a\\\\\.\\\\\*b/);
    assert.ok(clause("x".repeat(500)).length < 3000);
});

test("the admin list is newest first, one page at a time, with a total", async () => {
    const seen = {};
    const chain = {
        sort(v) { seen.sort = v; return this; }, skip(v) { seen.skip = v; return this; },
        limit(v) { seen.limit = v; return this; }, then: (a, b) => Promise.resolve([]).then(a, b)
    };
    mock.method(orderModel, "find", () => chain);
    mock.method(orderModel, "countDocuments", async () => 61);
    const res = { status() { return this; }, json(body) { this.body = body; return this; } };
    await allOrders({ body: { page: 2 } }, res);
    assert.deepEqual(seen, { sort: { date: -1, _id: -1 }, skip: 25, limit: 25 });
    assert.deepEqual(res.body.pagination, { page: 2, limit: 25, total: 61, pages: 3 });
});
