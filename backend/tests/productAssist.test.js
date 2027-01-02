import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import productModel from "../models/productModel.js";
import productRouter from "../routes/productRoute.js";
import adminAuth from "../middleware/adminAuth.js";
import { autofillProduct, formSuggestions } from "../controllers/productAssistController.js";
import { LABEL_FIELDS, buildAutofillRequest, cleanAutofill, cleanFacts } from "../utils/productAutofill.js";
import { collectSuggestions, collectSuppliers } from "../utils/productSuggestions.js";

const KEY = process.env.GEMINI_API_KEY;
beforeEach(() => { process.env.GEMINI_API_KEY = "secret-key"; });
afterEach(() => { mock.restoreAll(); if (KEY === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = KEY; });

const call = async (handler, req) => {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } };
    await handler({ body: {}, files: [], ...req }, res);
    return res;
};
const photo = { mimetype: "image/jpeg", buffer: Buffer.from("photo") };
const label = { mimetype: "image/jpeg", buffer: Buffer.from("label") };
const reply = (answer, status = 200) => new Response(JSON.stringify(status === 200
    ? { candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(answer) }] } }] }
    : { error: { message: "internal detail secret-key" } }), { status });
const noProducts = () => mock.method(productModel, "find", () => ({ select: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }) }));

test("both routes need an admin login, and suggestions are not mistaken for a product id", () => {
    const layers = productRouter.stack.filter(layer => layer.route);
    const at = path => layers.findIndex(layer => layer.route.path === path);
    for (const path of ["/admin/form-suggestions", "/autofill"]) assert.equal(layers[at(path)].route.stack[0].handle, adminAuth, path);
    assert.ok(at("/admin/form-suggestions") < at("/admin/:productId"));
});

test("suggestions merge spellings that differ only in case, most used first, and skip placeholders", () => {
    const products = [{ category: "Sarees", details: { colour: "Maroon" } }, { details: { colour: "maroon " } }, { details: { colour: "Maroon" } }, { details: { colour: "Blue", fabric: "N/A" } }, { details: null }];
    const result = collectSuggestions(products);
    assert.deepEqual(result.colour, ["Maroon", "Blue"]);
    assert.equal(result.fabric, undefined);
    assert.deepEqual(result.category, ["Sarees"]);
});

test("each supplier is offered once with the details of its latest product", () => {
    const maker = { makerRole: "manufacturer", makerName: "Surat Mills", makerAddress: "Ring Road, Surat 395002", countryOfOrigin: "India" };
    const suppliers = collectSuppliers([
        { declarations: { ...maker, hsnCode: "5407" } },
        { declarations: { ...maker, makerName: "SURAT MILLS", hsnCode: "5007" } },
        { declarations: { makerName: "No address" } }, {}
    ]);
    assert.equal(suppliers.length, 1);
    assert.equal(suppliers[0].hsnCode, "5407");
});

test("label facts are only asked for, and only accepted, when a label photo is sent", () => {
    const without = JSON.stringify(buildAutofillRequest({ photos: [photo], labels: [], productType: "saree" }));
    const withLabel = JSON.stringify(buildAutofillRequest({ photos: [photo], labels: [label], productType: "saree" }));
    assert.doesNotMatch(without, /hsnCode/);
    assert.match(withLabel, /hsnCode/);
    const answer = { colour: "Red", label: [{ field: "fabric", value: "Silk", printedText: "100% SILK" }] };
    assert.equal(cleanAutofill(answer, { hasLabel: false }).details.fabric, undefined);
    assert.equal(cleanAutofill(answer, { hasLabel: true }).details.fabric, "Silk");
    assert.ok(LABEL_FIELDS.fabric && LABEL_FIELDS.zariType && LABEL_FIELDS.weavingTechnique);
});

test("a label value that is not in the printed text is dropped, and so is a malformed HSN code", () => {
    const { details, declarations } = cleanAutofill({ label: [
        { field: "fabric", value: "Pure Silk", printedText: "Art Silk" },
        { field: "hsnCode", value: "54", printedText: "HSN 54" },
        { field: "netQuantity", value: "1 N", printedText: "Net Qty: 1 N" },
        { field: "pricePaise", value: "100", printedText: "100" }, null
    ] }, { hasLabel: true });
    assert.deepEqual(details, {});
    assert.deepEqual(declarations, { netQuantity: "1 N" });
});

const copy = {
    name: "Maroon Banarasi Silk Saree",
    hook: "For the evening everyone remembers. Made of pure silk for you.",
    highlights: ["Gold border: frames every pleat", "Banarasi silk: glows in photos", "The image shows a pallu: nice", "Paisley pallu: falls beautifully over the shoulder"],
    styling: "Wear it with jhumkas and a gajra."
};

test("the description is an opening, selling points and a styling tip", () => {
    const { description } = cleanAutofill(copy, {});
    assert.equal(description, "For the evening everyone remembers.\n\n• Gold border: frames every pleat\n• Paisley pallu: falls beautifully over the shoulder\n\nWear it with jhumkas and a gajra.");
});

test("fabric claims guessed from a photo never reach the name, description or details", () => {
    const guessed = cleanAutofill({ ...copy, pattern: "Floral", border: "Handwoven zari border", price: 5 }, {});
    assert.equal(guessed.name, "Maroon Saree");
    assert.doesNotMatch(guessed.description, /silk|banarasi/i);
    assert.deepEqual(guessed.details, { pattern: "Floral" });
    assert.equal(guessed.price, undefined);
    const printed = cleanAutofill({ ...copy, label: [{ field: "fabric", value: "Silk", printedText: "Silk" }] }, { hasLabel: true });
    assert.equal(printed.name, "Maroon Silk Saree");
});

test("a fabric the admin typed may be used in the text, and only that one", () => {
    const facts = cleanFacts(JSON.stringify({ fabric: " Banarasi Silk ", blousePieceIncluded: true, price: "5", composition: "x".repeat(999) }));
    assert.deepEqual(facts, { fabric: "Banarasi Silk", blousePieceIncluded: true });
    const draft = cleanAutofill(copy, { facts });
    assert.equal(draft.name, "Maroon Banarasi Silk Saree");
    assert.match(draft.description, /Banarasi silk: glows/);
    assert.doesNotMatch(draft.description, /pure/);
    assert.match(JSON.stringify(buildAutofillRequest({ photos: [photo], labels: [], productType: "saree", facts })), /Banarasi Silk/);
    for (const bad of [undefined, "", "{", "[]", "null", "5"]) assert.deepEqual(cleanFacts(bad), {});
});

test("text that talks about a picture is dropped", () => {
    for (const hook of ["This is a red saree.", "This saree is shown with a blouse.", "The photo has a red saree.", "In the picture, a saree glows."]) {
        assert.equal(cleanAutofill({ hook }, {}).description, undefined, hook);
    }
});

test("values use the spelling already in the catalogue; placeholders, wrong types and overlong text are dropped", () => {
    const { details } = cleanAutofill({ colour: "maroon", pattern: "N/A", border: 5, pallu: "x".repeat(500) }, { known: { colour: ["Maroon"] } });
    assert.deepEqual(details, { colour: "Maroon" });
});

test("autofill explains missing setup and missing photos without calling Google", async () => {
    const fetched = mock.method(globalThis, "fetch", async () => reply({}));
    assert.equal((await call(autofillProduct, {})).statusCode, 400);
    delete process.env.GEMINI_API_KEY;
    const res = await call(autofillProduct, { files: [photo] });
    assert.equal(res.statusCode, 503);
    assert.match(res.body.message, /GEMINI_API_KEY/);
    assert.equal(fetched.mock.callCount(), 0);
});

test("autofill sends the photos and returns a draft; the key travels in a header, never the address", async () => {
    noProducts();
    const fetched = mock.method(globalThis, "fetch", async () => reply({ colour: "Red" }));
    const res = await call(autofillProduct, { files: [photo, label], body: { labelCount: "1", productType: "saree" } });
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.draft.details, { colour: "Red" });
    const [url, options] = fetched.mock.calls[0].arguments;
    assert.doesNotMatch(String(url), /secret-key/);
    assert.equal(options.headers["x-goog-api-key"], "secret-key");
    assert.match(options.body, new RegExp(photo.buffer.toString("base64")));
});

test("a busy Google is tried once more; other failures give a plain message and leak nothing", async () => {
    noProducts();
    const logged = mock.method(console, "error", () => {});
    let replies = [reply(null, 503), reply({ colour: "Red" })];
    const fetched = mock.method(globalThis, "fetch", async () => replies.shift());
    assert.equal((await call(autofillProduct, { files: [photo] })).body.success, true);
    const [first, second] = fetched.mock.calls.map(item => String(item.arguments[0]));
    assert.notEqual(first, second, "the second try uses another model");
    for (const [status, pattern] of [[429, /limit/i], [403, /key/i], [500, /busy/i]]) {
        replies = [reply(null, status), reply(null, status)];
        const res = await call(autofillProduct, { files: [photo] });
        assert.equal(res.body.success, false);
        assert.match(res.body.message, pattern);
        assert.doesNotMatch(JSON.stringify([res.body, logged.mock.calls.map(item => item.arguments)]), /secret-key/);
    }
});

test("the form learns whether AI autofill is set up", async () => {
    noProducts();
    assert.equal((await call(formSuggestions, {})).body.aiAvailable, true);
    delete process.env.GEMINI_API_KEY;
    assert.equal((await call(formSuggestions, {})).body.aiAvailable, false);
});

test("drafts are tidied for the shop: capital letters, and no sentence about what the photo does not show", () => {
    const draft = cleanAutofill({ name: "teal and gold paisley saree", hook: "Teal for the evening. The pallu is not clearly visible.", colour: "teal" });
    assert.equal(draft.name, "Teal and Gold Paisley Saree");
    assert.equal(draft.description, "Teal for the evening.");
    assert.equal(draft.details.colour, "Teal");
});
