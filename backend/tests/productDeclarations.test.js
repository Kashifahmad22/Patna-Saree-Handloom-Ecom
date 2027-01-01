import assert from "node:assert/strict";
import test from "node:test";
import { parseProductPayload, validatePublishableProduct } from "../utils/catalogueValidation.js";
import { buildProductUpdate } from "../utils/productUpdate.js";
import { assertPublishableDeclarations, parseDeclarations } from "../utils/productDeclarations.js";

const good = {
    makerRole: "manufacturer", makerName: " Example  Weaves ", makerAddress: "1 Mill Road, Surat, Gujarat 395001",
    netQuantity: "1 piece", dimensions: "5.5 m x 1.1 m", countryOfOrigin: "India", hsnCode: "5007", gstRatePercent: 5
};
const product = { productType: "saree", mrpPaise: 200000, pricePaise: 150000, status: "published", details: { blousePieceIncluded: true }, variants: [{ active: true }] };

test("declarations are trimmed, and unknown keys are dropped", () => {
    const parsed = parseDeclarations({ ...good, secret: "x" });
    assert.equal(parsed.makerName, "Example Weaves");
    assert.equal("secret" in parsed, false);
    assert.deepEqual(parseDeclarations(undefined), undefined);
});

test("wrong values are refused even on a draft", () => {
    for (const bad of [{ makerRole: "friend" }, { hsnCode: "50A7" }, { hsnCode: "500" }, { gstRatePercent: 7 }, { gstRatePercent: "5" }, { netQuantity: 1 }, { makerAddress: "x".repeat(301) }]) {
        assert.throws(() => parseDeclarations({ ...good, ...bad }), { status: 400 }, JSON.stringify(bad));
    }
    assert.equal(parseDeclarations({}).gstRatePercent, null, "a draft may be incomplete");
});

test("a product cannot be published until every legal detail is filled in, and the message names it", () => {
    assert.doesNotThrow(() => assertPublishableDeclarations({ ...product, declarations: good }));
    for (const [field, label] of [["makerName", /maker/i], ["makerAddress", /address/i], ["netQuantity", /quantity/i], ["dimensions", /size/i], ["countryOfOrigin", /country/i], ["hsnCode", /HSN/], ["makerRole", /maker/i]]) {
        assert.throws(() => assertPublishableDeclarations({ ...product, declarations: { ...good, [field]: "" } }), label);
    }
    assert.throws(() => assertPublishableDeclarations({ ...product, declarations: { ...good, gstRatePercent: null } }), /GST/);
    assert.throws(() => assertPublishableDeclarations({ ...product, mrpPaise: null, declarations: good }), /MRP/);
    assert.throws(() => assertPublishableDeclarations({ ...product, declarations: undefined }), { status: 400 });
});

test("an imported product also needs its importer", () => {
    const imported = { ...good, countryOfOrigin: "China" };
    assert.throws(() => assertPublishableDeclarations({ ...product, declarations: imported }), /importer/i);
    assert.doesNotThrow(() => assertPublishableDeclarations({ ...product, declarations: { ...imported, importerName: "Example Imports", importerAddress: "2 Port Road, Mumbai" } }));
    assert.doesNotThrow(() => assertPublishableDeclarations({ ...product, declarations: { ...good, countryOfOrigin: "india" } }));
});

test("the publish check and the saved update both include the declarations", () => {
    const images = [{ role: "primary" }];
    assert.throws(() => validatePublishableProduct(product, images), /maker/i);
    assert.doesNotThrow(() => validatePublishableProduct({ ...product, declarations: good }, images));
    const payload = parseProductPayload({ name: "A", description: "B", category: "Sarees", ...product, variants: [{ sku: "A1", stockOnHand: 1 }], declarations: good });
    assert.equal(payload.declarations.makerName, "Example Weaves");
    assert.equal(buildProductUpdate({ payload, product: {}, images, status: "draft" }).$set.declarations.hsnCode, "5007");
    delete payload.declarations;
    assert.equal("declarations" in buildProductUpdate({ payload, product: {}, images, status: "draft" }).$set, false, "an older admin page cannot erase them");
});
