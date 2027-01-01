import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import productModel from "../models/productModel.js";
import productVariantModel from "../models/productVariantModel.js";
import saleModel from "../models/saleModel.js";
import { buildOrderItems } from "../controllers/orderController.js";
import { createSale, deleteSale, endSale, updateSale } from "../controllers/saleController.js";
import adminAuth from "../middleware/adminAuth.js";
import adminRouter from "../routes/adminRoute.js";
import { toPublicProduct } from "../utils/catalogueValidation.js";
import { priorPricePaise } from "../utils/priceHistory.js";
import { assertExpectedTotal, liveSale, parseSale, salePriceExpression, salePricePaise, saleStatus, toPublicSale } from "../utils/sales.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 1, 1);
const at = days => new Date(NOW + days * DAY);
const sale = (rest = {}) => ({ _id: "665f1c2e8f1b2c0012345699", name: "Pre-Wedding Sale", discountType: "percent", discountValue: 20, startsAt: at(-1), endsAt: at(2), ...rest });
const flat = rupees => sale({ discountType: "flat", discountValue: rupees });
afterEach(() => mock.restoreAll());

test("a percentage or flat discount comes off the selling price, in whole rupees", () => {
    assert.equal(salePricePaise(129900, sale()), 103900);
    assert.equal(salePricePaise(129900, sale({ discountValue: 2 })), 127300);
    assert.equal(salePricePaise(129900, flat(200)), 109900);
    assert.equal(salePricePaise(129900, null), 129900);
    assert.equal(salePricePaise(20000, flat(200)), 20000, "a flat amount never makes an item free");
    assert.equal(salePricePaise(100, sale({ discountValue: 90 })), 100);
});

// Runs the MongoDB expression in plain JavaScript, so the catalogue filter can never disagree with the price shown.
const evaluate = (expr, vars) => {
    if (typeof expr === "string") return expr.startsWith("$$") ? vars[expr.slice(2)] : vars[expr.slice(1)];
    if (expr === null || typeof expr !== "object") return expr;
    const [[op, arg]] = Object.entries(expr);
    const list = () => arg.map(item => evaluate(item, vars));
    if (op === "$let") return evaluate(arg.in, { ...vars, ...Object.fromEntries(Object.entries(arg.vars).map(([k, v]) => [k, evaluate(v, vars)])) });
    if (op === "$cond") { const [test, yes, no] = list(); return test ? yes : no; }
    if (op === "$and") return list().every(Boolean);
    if (op === "$gte") { const [a, b] = list(); return a >= b; }
    if (op === "$lt") { const [a, b] = list(); return a < b; }
    if (op === "$floor") return Math.floor(evaluate(arg, vars));
    if (op === "$add") return list().reduce((a, b) => a + b);
    if (op === "$subtract") { const [a, b] = list(); return a - b; }
    if (op === "$multiply") return list().reduce((a, b) => a * b);
    if (op === "$divide") { const [a, b] = list(); return a / b; }
    throw new Error(op);
};
test("the catalogue sorts and filters by exactly the price that is shown", () => {
    for (const offer of [sale(), sale({ discountValue: 7 }), flat(200), null]) {
        for (const base of [100, 9950, 20000, 20100, 129900, 129950, 999999]) {
            assert.equal(evaluate(salePriceExpression("$base", offer), { base }), salePricePaise(base, offer), `${base} ${offer?.discountType}`);
        }
    }
});

test("only a sale inside its own dates is live", () => {
    assert.equal(saleStatus(sale(), NOW), "live");
    assert.equal(saleStatus(sale({ startsAt: at(1) }), NOW), "scheduled");
    assert.equal(saleStatus(sale({ endsAt: at(0) }), NOW), "ended");
    assert.equal(liveSale([sale({ endsAt: at(0) }), sale({ startsAt: at(1) })], NOW), null);
    assert.equal(liveSale([sale()], NOW).name, "Pre-Wedding Sale");
});

const entries = (...list) => list.map(([pricePaise, days]) => ({ pricePaise, at: at(days) }));
test("a sale crosses out the lowest price of the 30 days before it began", () => {
    assert.equal(priorPricePaise(entries([129900, -60]), NOW, [sale()]), 129900);
    assert.equal(priorPricePaise(entries([129900, -60], [149900, -3]), NOW, [sale()]), 129900, "raising the price first does not help");
    assert.equal(priorPricePaise(entries([129900, -60], [199900, -3]), NOW, [sale()]), null, "20% off a raised price can still be dearer");
    assert.equal(priorPricePaise(entries([129900, -0.5]), NOW, [sale()]), null, "first offered during the sale");
});
test("an earlier sale counts as a price the saree was sold at", () => {
    const earlier = sale({ discountValue: 30, startsAt: at(-10), endsAt: at(-5) });
    assert.equal(priorPricePaise(entries([129900, -60]), NOW, [earlier, sale({ discountValue: 40 })]), 90900);
    assert.equal(priorPricePaise(entries([129900, -60]), NOW, [earlier, sale()]), null, "20% after a 30% sale is no reduction");
    const old = sale({ discountValue: 30, startsAt: at(-50), endsAt: at(-45) });
    assert.equal(priorPricePaise(entries([129900, -60]), NOW, [old, sale()]), 129900);
    assert.equal(priorPricePaise(entries([129900, -60], [99900, -1]), NOW, [sale({ startsAt: at(-10), endsAt: at(-5), discountValue: 50 })]), null, "nor is a price cut after a cheaper sale");
});

test("the storefront gets sale prices; the admin form keeps the normal ones", () => {
    const now = Date.now();
    const live = sale({ startsAt: new Date(now - DAY), endsAt: new Date(now + DAY) });
    const product = { pricePaise: 129900, mrpPaise: 403500, images: [] };
    const variants = [{ sku: "A", priceHistory: [{ pricePaise: 129900, at: new Date(now - 40 * DAY) }] }];
    const shown = toPublicProduct(product, variants, [live]);
    assert.deepEqual([shown.price, shown.variants[0].price, shown.variants[0].priceOverridePaise], [1039, 1039, 103900]);
    assert.deepEqual([shown.variants[0].priorPrice, shown.variants[0].regularPrice], [1299, 1299]);
    const admin = toPublicProduct(product, variants);
    assert.deepEqual([admin.price, admin.variants[0].priceOverridePaise, admin.variants[0].regularPrice], [1299, undefined, undefined]);
});

const input = (rest = {}) => ({ name: " Christmas  Sale ", discountType: "percent", discountValue: 5, startsAt: null, endsAt: at(3).toISOString(), ...rest });
test("a sale needs a name, a sensible discount and a real end", () => {
    const parsed = parseSale(input(), NOW);
    assert.deepEqual([parsed.name, parsed.startsAt.getTime()], ["Christmas Sale", NOW]);
    for (const bad of [{ name: "" }, { discountType: "bogo" }, { discountValue: 0 }, { discountValue: 91 }, { discountValue: 2.5 },
        { discountType: "flat", discountValue: -5 }, { endsAt: null }, { endsAt: at(-1).toISOString() }, { endsAt: at(31).toISOString() },
        { startsAt: at(-2).toISOString() }, { startsAt: "soon" }, { name: { $gt: "" } }]) {
        assert.throws(() => parseSale(input(bad), NOW), error => error.status === 400, JSON.stringify(bad));
    }
});

const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const ID = "665f1c2e8f1b2c0012345699";
test("two sales never run at the same time", async () => {
    mock.method(saleModel, "findOne", () => ({ lean: async () => sale() }));
    const create = mock.method(saleModel, "create", async () => assert.fail("must not save"));
    const res = response();
    await createSale({ body: input({ endsAt: new Date(Date.now() + DAY).toISOString() }) }, res);
    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /Pre-Wedding Sale/);
    assert.equal(create.mock.callCount(), 0);
});

test("a live sale can only be ended; a finished one stays as a record", async () => {
    const live = { ...sale({ startsAt: new Date(Date.now() - DAY), endsAt: new Date(Date.now() + DAY) }), save: async () => {} };
    mock.method(saleModel, "findById", async () => live);
    let res = response();
    await updateSale({ params: { id: ID }, body: input() }, res);
    assert.equal(res.statusCode, 409);
    res = response();
    await deleteSale({ params: { id: ID } }, res);
    assert.equal(res.statusCode, 409);
    res = response();
    await endSale({ params: { id: ID } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(saleStatus(live, Date.now() + 1), "ended");
    res = response();
    await endSale({ params: { id: ID } }, res);
    assert.equal(res.statusCode, 409);
});

test("an order is charged the sale price and remembers the sale", async () => {
    const query = value => ({ session() { return this; }, lean() { return this; }, then: (a, b) => Promise.resolve(value).then(a, b) });
    const productId = "665f1c2e8f1b2c0012345678", variantId = "665f1c2e8f1b2c0087654321";
    mock.method(productModel, "find", () => query([{ _id: productId, name: "Saree", pricePaise: 129900, images: [] }]));
    mock.method(productVariantModel, "find", () => query([{ _id: variantId, productId, sku: "S1" }]));
    mock.method(saleModel, "find", () => query([sale({ startsAt: new Date(Date.now() - DAY), endsAt: new Date(Date.now() + DAY) })]));
    const [item] = await buildOrderItems([{ productId, variantId, quantity: 1 }], {});
    assert.deepEqual([item.unitPricePaise, item.regularUnitPricePaise, item.saleName], [103900, 129900, "Pre-Wedding Sale"]);
});

test("nobody is charged a total they have not seen", () => {
    assert.doesNotThrow(() => assertExpectedTotal(undefined, 5000));
    assert.doesNotThrow(() => assertExpectedTotal(5000, 5000));
    assert.throws(() => assertExpectedTotal(4000, 5000), error => error.status === 409 && error.code === "PRICE_CHANGED");
});

test("shoppers see the live sale, and only the start time of the next one", () => {
    const next = sale({ name: "Secret Sale", startsAt: at(5), endsAt: at(6) });
    assert.deepEqual(toPublicSale([sale()], next, NOW), {
        sale: { name: "Pre-Wedding Sale", discount: "20%", startsAt: at(-1), endsAt: at(2) }, saleChangesAt: at(2), serverTime: NOW
    });
    const quiet = toPublicSale([], next, NOW);
    assert.equal(quiet.sale, null);
    assert.deepEqual(quiet.saleChangesAt, at(5));
    assert.doesNotMatch(JSON.stringify(quiet), /Secret/);
});

test("only the admin can reach the sale routes", () => {
    const stack = adminRouter.stack;
    const sales = stack.filter(layer => layer.route?.path.startsWith("/sales"));
    assert.equal(sales.length, 5);
    assert.equal(stack[0].handle, adminAuth);
});
