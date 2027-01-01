import assert from "node:assert/strict";
import test from "node:test";
import { orderTax } from "../utils/gst.js";
import { serializeAdminOrder, serializeCustomerOrder } from "../utils/orderSerializers.js";

const item = (unitPricePaise, gstRatePercent, quantity = 1) => ({ unitPricePaise, quantity, gstRatePercent, hsnCode: "5007" });

test("the tax inside an inclusive total is split out, and the parts add up exactly", () => {
    const tax = orderTax([item(105000, 5)], 105000);
    assert.deepEqual(tax.lines, [{ ratePercent: 5, hsnCode: "5007", grossPaise: 105000, taxablePaise: 100000, taxPaise: 5000 }]);
    assert.equal(tax.taxPaise, 5000);
    assert.equal(tax.taxablePaise, 100000);
});

test("shipping and the online discount are shared between the items by value", () => {
    const tax = orderTax([item(100000, 5), item(300000, 18)], 385000);
    assert.equal(tax.lines[0].grossPaise, 96250);
    assert.equal(tax.lines[1].grossPaise, 288750);
    assert.equal(tax.taxPaise + tax.taxablePaise, 385000);
    assert.equal(orderTax([item(3333, 5), item(3333, 5), item(3333, 5)], 10000).lines.reduce((sum, line) => sum + line.grossPaise, 0), 10000);
});

test("no tax figure is invented when a rate is missing", () => {
    assert.equal(orderTax([item(100000, 5), { unitPricePaise: 100, quantity: 1 }], 100100), null);
    assert.equal(orderTax([], 0), null);
    assert.equal(orderTax([item(0, 5)], 0).taxPaise, 0);
});

test("orders carry the tax for the customer's total and the admin's invoice", () => {
    const order = { _id: "64b7f3c2a1d4e5f601234abc", items: [item(105000, 5)], totalPaise: 105000 };
    assert.equal(serializeCustomerOrder(order).taxPaise, 5000);
    assert.equal(serializeAdminOrder(order).tax.taxablePaise, 100000);
    assert.equal(serializeCustomerOrder({ ...order, items: [{ unitPricePaise: 1, quantity: 1 }] }).taxPaise, null);
});
