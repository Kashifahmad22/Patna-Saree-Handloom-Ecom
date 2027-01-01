import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { afterEach, mock } from "node:test";
import { v2 as cloudinary } from "cloudinary";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import storefrontSettingsRouter from "../routes/storefrontSettingsRoute.js";
import { removeProductPoster, setProductPoster } from "../controllers/storefrontSettingsController.js";
import { defaultStorefrontSettings, parseStorefrontSettings, toPublicStorefrontSettings } from "../utils/storefrontSettings.js";

afterEach(() => mock.restoreAll());
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const poster = { imageUrl: "https://res.cloudinary.com/x/image/upload/v1/p.jpg", width: 1200, height: 400 };

test("the poster is uploaded, saved at once and its temporary file removed", async () => {
    const file = path.join(os.tmpdir(), `poster-${process.pid}.jpg`);
    await fs.writeFile(file, "x");
    mock.method(cloudinary.uploader, "upload", async () => ({ secure_url: poster.imageUrl, width: 1200, height: 400 }));
    const write = mock.method(storefrontSettingsModel, "updateOne", async () => ({}));
    const res = response();
    await setProductPoster({ file: { path: file } }, res);
    assert.deepEqual(res.body, { success: true, productPoster: poster });
    assert.deepEqual(write.mock.calls[0].arguments[1].$set, { productPoster: poster });
    assert.equal(write.mock.calls[0].arguments[1].$setOnInsert.brand.publicName, defaultStorefrontSettings.brand.publicName, "a new shop still gets complete settings");
    await assert.rejects(fs.access(file));
});

test("without an image nothing is saved, and a failed upload keeps the old poster", async () => {
    mock.method(console, "error", () => {});
    const write = mock.method(storefrontSettingsModel, "updateOne", async () => ({}));
    const res = response();
    await setProductPoster({}, res);
    assert.equal(res.statusCode, 400);
    mock.method(cloudinary.uploader, "upload", async () => { throw new Error("down"); });
    const failed = response();
    await setProductPoster({ file: { path: "/nowhere/x.jpg" } }, failed);
    assert.equal(failed.statusCode, 500);
    assert.equal(write.mock.callCount(), 0);
});

test("removing the poster leaves nothing to show", async () => {
    const write = mock.method(storefrontSettingsModel, "updateOne", async () => ({}));
    const res = response();
    await removeProductPoster({}, res);
    assert.deepEqual(res.body, { success: true, productPoster: null });
    assert.deepEqual(write.mock.calls[0].arguments[1].$set, { productPoster: null });
});

test("shoppers get the poster or null, and saving the other settings never touches it", () => {
    assert.equal(toPublicStorefrontSettings(defaultStorefrontSettings).productPoster, null);
    assert.deepEqual(toPublicStorefrontSettings({ ...defaultStorefrontSettings, productPoster: { ...poster, extra: 1 } }).productPoster, poster);
    assert.equal("productPoster" in parseStorefrontSettings({ ...defaultStorefrontSettings, productPoster: null }), false);
});

test("only the admin can change the poster", () => {
    const layers = storefrontSettingsRouter.stack.filter(layer => layer.route.path === "/admin/poster");
    assert.deepEqual(layers.map(layer => Object.keys(layer.route.methods)[0]).sort(), ["delete", "put"]);
    for (const layer of layers) assert.equal(layer.route.stack[0].handle.name, "adminAuth");
});
