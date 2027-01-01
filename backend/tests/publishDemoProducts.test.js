import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import productModel from "../models/productModel.js";
import { DEMO_SAREE_IDS, publishDemoProducts } from "../utils/publishDemoProducts.js";

afterEach(() => mock.restoreAll());

test("only the eight demo sarees that are drafts are published, and each only once", async () => {
    const write = mock.method(productModel.collection, "updateMany", async () => ({ modifiedCount: 8 }));
    assert.equal(await publishDemoProducts(), 8);
    const [filter, { $set }] = write.mock.calls[0].arguments;
    assert.deepEqual(filter._id.$in.map(String), DEMO_SAREE_IDS);
    assert.equal(new Set(DEMO_SAREE_IDS).size, 8);
    assert.equal(filter.status, "draft");
    assert.deepEqual(filter.demoPublishedAt, { $exists: false });
    assert.equal($set.status, "published");
    assert.equal($set.showViewing, true);
    assert.equal($set.boughtWindow, "30d");
    assert.ok($set.demoPublishedAt instanceof Date, "one the owner unpublishes again stays unpublished");
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(productModel.collection, "updateMany", async () => { throw new Error("down"); });
    assert.equal(await publishDemoProducts(), 0);
});
