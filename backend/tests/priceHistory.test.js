import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import productVariantModel from "../models/productVariantModel.js";
import { toPublicProduct } from "../utils/catalogueValidation.js";
import { priorPricePaise, recordOfferedPrices } from "../utils/priceHistory.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 1, 1);
const history = (...entries) => entries.map(([pricePaise, daysAgo]) => ({ pricePaise, at: new Date(NOW - daysAgo * DAY) }));
afterEach(() => mock.restoreAll());

test("a new product has no earlier price, so no reduction is claimed", () => {
    assert.equal(priorPricePaise(undefined, NOW), null);
    assert.equal(priorPricePaise(history([100000, 5]), NOW), null);
});

test("a reduction is compared with the lowest price of the 30 days before it", () => {
    assert.equal(priorPricePaise(history([100000, 60], [80000, 2]), NOW), 100000);
    // Raised shortly before the sale: the lower price in force during the 30 days counts.
    assert.equal(priorPricePaise(history([100000, 60], [150000, 10], [90000, 2]), NOW), 100000);
    assert.equal(priorPricePaise(history([100000, 60], [150000, 10], [100000, 2]), NOW), null, "back to the usual price is no reduction");
    assert.equal(priorPricePaise(history([70000, 90], [100000, 50], [80000, 2]), NOW), 100000, "a price that ended before the 30 days is ignored");
});

test("a price rise shows nothing, and a reduction stops being news after 30 days", () => {
    assert.equal(priorPricePaise(history([80000, 60], [100000, 2]), NOW), null);
    assert.equal(priorPricePaise(history([100000, 90], [80000, 31]), NOW), null);
});

test("only a change in the price on offer is recorded, per variant", async () => {
    const saved = [];
    mock.method(productVariantModel, "find", () => ({ session: async () => [
        { _id: "same", priceHistory: [{ pricePaise: 100000, at: new Date() }] },
        { _id: "changed", priceOverridePaise: 90000, priceHistory: [{ pricePaise: 100000, at: new Date() }] },
        { _id: "new" }
    ] }));
    mock.method(productVariantModel, "updateOne", async (filter, update) => { saved.push([filter._id, update.$push.priceHistory.$each[0].pricePaise]); });
    await recordOfferedPrices({ _id: "p", pricePaise: 100000, status: "draft" });
    assert.deepEqual(saved, [], "a draft is not on offer");
    await recordOfferedPrices({ _id: "p", pricePaise: 100000, status: "published" });
    assert.deepEqual(saved, [["changed", 90000], ["new", 100000]]);
});

test("the storefront gets the prior price, never the history", () => {
    const at = days => new Date(Date.now() - days * DAY);
    const shaped = toPublicProduct({ pricePaise: 80000, mrpPaise: 150000, images: [] }, [
        { sku: "A", priceHistory: [{ pricePaise: 100000, at: at(40) }, { pricePaise: 80000, at: at(1) }] }
    ]);
    assert.equal(shaped.variants[0].priorPrice, 1000);
    assert.equal(shaped.mrp, 1500);
    assert.doesNotMatch(JSON.stringify(shaped), /priceHistory/);
});
