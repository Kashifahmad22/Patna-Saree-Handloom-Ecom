import test from "node:test";
import assert from "node:assert/strict";
import productModel from "../models/productModel.js";
import { listCatalogueFacets } from "../controllers/productController.js";

test("public facets expose only fabric, colour and occasion values, never categories or product types", async () => {
    const distinctFields = [];
    const original = productModel.distinct;
    productModel.distinct = async (field, filter) => {
        distinctFields.push([field, filter]);
        if (field === "category") return ["Suit Pants", "Silk Sarees", "Suit Piece", "sarees", "Sarees"];
        if (field === "productType") return ["saree", "other"];
        return ["Silk", " Cotton ", "", null];
    };
    try {
        const res = { json(body) { res.body = body; return res; }, status() { return res; } };
        await listCatalogueFacets({}, res);
        assert.equal(res.body.success, true);
        assert.deepEqual(Object.keys(res.body.facets).sort(), ["colours", "fabrics", "occasions"]);
        assert.equal(distinctFields.some(([field]) => field === "category" || field === "productType"), false);
        assert.ok(distinctFields.every(([, filter]) => filter.status === "published"));
        assert.deepEqual(res.body.facets.fabrics, ["Cotton", "Silk"]);
    } finally {
        productModel.distinct = original;
    }
});

test("facets are scoped to the shopper's context, ignore their own filter and merge case variants", async () => {
    const calls = {};
    const original = productModel.distinct;
    productModel.distinct = async (field, filter) => {
        calls[field] = filter;
        return field === "details.colour" ? ["Red", "red ", "Blue"] : [];
    };
    try {
        const res = { json(body) { res.body = body; return res; }, status() { return res; } };
        await listCatalogueFacets({ query: { canonicalCategory: "lehengas", fabric: "Silk", colour: "Red", page: "2", sort: "price-asc" } }, res);
        assert.equal(res.body.success, true);
        const colourFilter = JSON.stringify(calls["details.colour"]);
        const fabricFilter = JSON.stringify(calls["details.fabric"]);
        assert.match(colourFilter, /details\.fabric/, "colour options respect the chosen fabric");
        assert.doesNotMatch(colourFilter, /details\.colour/, "colour options ignore the chosen colour");
        assert.match(fabricFilter, /details\.colour/);
        assert.doesNotMatch(fabricFilter, /details\.fabric/);
        assert.ok(calls["details.occasion"].$and, "every facet keeps the category scope");
        assert.ok(Object.values(calls).every(filter => filter.status === "published"));
        assert.deepEqual(res.body.facets.colours, ["Blue", "Red"]);
    } finally {
        productModel.distinct = original;
    }
});
