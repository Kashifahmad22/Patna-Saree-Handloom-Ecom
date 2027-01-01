import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import { productLive } from "../controllers/liveBadgeController.js";
import { createViewerTracker, forgetBoughtCounts, liveBadgeFields } from "../utils/liveBadges.js";
import { parseProductPayload } from "../utils/catalogueValidation.js";

const ID = "665f1c2e8f1b2c00aaaaaaa1";
afterEach(() => { mock.restoreAll(); forgetBoughtCounts(); });
const call = async (product, viewerId = "viewer-0001", ip = "1.1.1.1") => {
    mock.method(productModel, "findOne", () => ({ select: () => ({ lean: async () => product }) }));
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
    await productLive({ params: { productId: ID }, body: { viewerId }, ip }, res);
    return res;
};

test("viewers are counted once each and forgotten when their page goes quiet", () => {
    let now = 0;
    const tracker = createViewerTracker({ clock: () => now, ttl: 100 });
    assert.equal(tracker.seen("p", "a", "1"), 1);
    assert.equal(tracker.seen("p", "a", "1"), 1);
    assert.equal(tracker.seen("p", "b", "2"), 2);
    assert.equal(tracker.seen("q", "b", "2"), 1);
    now = 90; tracker.seen("p", "a", "1");
    now = 120;
    assert.equal(tracker.seen("p", "a", "1"), 1);
});

test("one connection cannot inflate the number of viewers", () => {
    const tracker = createViewerTracker({ perClient: 3 });
    for (let index = 0; index < 50; index += 1) tracker.seen("p", `v${index}`, "1");
    assert.equal(tracker.seen("p", "other", "2"), 4);
});

test("a product shows only the badges that are switched on", async () => {
    const pipelines = [];
    mock.method(orderModel, "aggregate", async pipeline => { pipelines.push(pipeline); return [{ count: 7 }]; });
    assert.deepEqual((await call({ _id: ID })).body, { success: true, viewing: null, bought: null });
    assert.equal(pipelines.length, 0);
    const shown = (await call({ _id: ID, showViewing: true, boughtWindow: "24h" })).body;
    assert.deepEqual(shown, { success: true, viewing: 1, bought: { count: 7, window: "24h" } });
    const [{ $match }] = pipelines[0];
    assert.equal($match["items.productId"], ID);
    assert.ok(Math.abs(Date.now() - 86400000 - $match.date.$gte) < 5000);
    assert.deepEqual($match.paymentStatus.$in, ["cod_pending", "paid"]);
    assert.ok($match.status.$nin.includes("Cancelled"));
    assert.deepEqual([$match.testPayment.$ne, $match.razorpayMode.$ne], [true, "test"]);
    await call({ _id: ID, boughtWindow: "24h" });
    assert.equal(pipelines.length, 1, "the count is cached for a minute");
});

test("unknown products and malformed viewers are refused", async () => {
    assert.equal((await call(null)).statusCode, 404);
    assert.equal((await call({ _id: ID, showViewing: true }, { $gt: "" })).statusCode, 400);
});

test("the admin sets the badges, and older forms leave them as they are", () => {
    assert.deepEqual(liveBadgeFields({}), { showViewing: false, boughtWindow: "" });
    assert.deepEqual(liveBadgeFields({}, { showViewing: true, boughtWindow: "7d" }), { showViewing: true, boughtWindow: "7d" });
    assert.deepEqual(liveBadgeFields({ showViewing: false, boughtWindow: "" }, { showViewing: true, boughtWindow: "7d" }), { showViewing: false, boughtWindow: "" });
    for (const bad of [{ showViewing: 483 }, { boughtWindow: "685" }]) assert.throws(() => parseProductPayload(JSON.stringify({
        name: "Silk saree", description: "A silk saree", productType: "saree", category: "Sarees", pricePaise: 100000,
        details: { blousePieceIncluded: true }, variants: [{ sku: "S1", stockOnHand: 1 }], ...bad
    })), /viewing|bought/i);
});
