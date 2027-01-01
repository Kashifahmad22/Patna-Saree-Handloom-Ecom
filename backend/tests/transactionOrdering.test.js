import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import { buildOrderItems } from "../controllers/orderController.js";
import productModel from "../models/productModel.js";
import productVariantModel from "../models/productVariantModel.js";
import saleModel from "../models/saleModel.js";

// MongoDB does not support parallel operations in one transaction. With the current driver, two reads sent
// together at the start of a transaction abort it, which would stop every order from being placed.
afterEach(() => mock.restoreAll());

test("order items are loaded one query at a time inside the transaction", async () => {
    const productId = "665f1c2e8f1b2c0012345678";
    const variantId = "665f1c2e8f1b2c0087654321";
    let running = 0;
    let mostRunning = 0;
    const slow = value => ({
        session() { return this; },
        lean() { return this; },
        then(resolve, reject) {
            running += 1;
            mostRunning = Math.max(mostRunning, running);
            return new Promise(done => setTimeout(done, 5)).then(() => { running -= 1; return value; }).then(resolve, reject);
        }
    });
    mock.method(productModel, "find", () => slow([{ _id: productId, name: "Saree", pricePaise: 1000, images: [] }]));
    mock.method(productVariantModel, "find", () => slow([{ _id: variantId, productId, sku: "S1" }]));
    mock.method(saleModel, "find", () => slow([]));

    const items = await buildOrderItems([{ productId, variantId, quantity: 1 }], {});
    assert.equal(items.length, 1);
    assert.equal(mostRunning, 1);
});
