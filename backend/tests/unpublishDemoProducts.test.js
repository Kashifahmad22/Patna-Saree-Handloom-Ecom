import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import productModel from "../models/productModel.js";
import { DEMO_PRODUCT_IDS, unpublishDemoProducts } from "../utils/unpublishDemoProducts.js";

afterEach(() => mock.restoreAll());

test("only the listed products that are published become drafts, and each only once", async () => {
    const write = mock.method(productModel.collection, "updateMany", async () => ({ modifiedCount: 13 }));
    assert.equal(await unpublishDemoProducts(), 13);
    const [filter, { $set }] = write.mock.calls[0].arguments;
    assert.deepEqual(filter._id.$in.map(String), DEMO_PRODUCT_IDS);
    assert.equal(new Set(DEMO_PRODUCT_IDS).size, 13);
    assert.equal(filter.status, "published");
    assert.deepEqual(filter.demoUnpublishedAt, { $exists: false });
    assert.equal($set.status, "draft");
    assert.ok($set.demoUnpublishedAt instanceof Date, "a product the owner publishes again stays published");
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(productModel.collection, "updateMany", async () => { throw new Error("down"); });
    assert.equal(await unpublishDemoProducts(), 0);
});
