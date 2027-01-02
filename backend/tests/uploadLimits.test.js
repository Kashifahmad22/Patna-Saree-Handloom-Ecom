import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import express from "express";
import upload, { autofillUpload } from "../middleware/multer.js";
import { reviewImages } from "../middleware/reviewUpload.js";

test("the upload library is the maintained version", () => {
    const { version } = JSON.parse(readFileSync(new URL("../node_modules/multer/package.json", import.meta.url), "utf8"));
    assert.ok(Number(version.split(".")[0]) >= 2, version);
});

const send = async (path, files, fields = {}) => {
    const app = express();
    const done = async (req, res) => {
        await Promise.all((req.files || []).map(file => file.path && fs.unlink(file.path)));
        res.json({ files: (req.files || []).map(file => ({ inMemory: Boolean(file.buffer), path: file.path || "" })), body: req.body });
    };
    app.post("/product", upload.array("images", 12), done);
    app.post("/autofill", autofillUpload.array("images", 15), done);
    app.post("/review", reviewImages, done);
    app.use((error, req, res, next) => (error ? res.status(400).json({ code: error.code }) : next()));
    const server = app.listen(0);
    try {
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) form.append(name, value);
        for (const { name = "photo.jpg", type = "image/jpeg", size = 100 } of files) form.append("images", new Blob([new Uint8Array(size)], { type }), name);
        const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: "POST", body: form });
        return { status: response.status, body: await response.json() };
    } finally {
        server.close();
    }
};

test("product photos and the form's text arrive, and the file name cannot choose the folder", async () => {
    const { status, body } = await send("/product", [{ name: "../../etc/saree.JPG" }, {}], { product: "{\"name\":\"Saree\"}" });
    assert.equal(status, 200);
    assert.equal(body.files.length, 2);
    assert.equal(body.body.product, "{\"name\":\"Saree\"}");
    for (const file of body.files) assert.ok(!file.path.includes("etc") && !file.path.includes(".."), file.path);
});

test("files that are not photos, too many and too large are refused", async () => {
    assert.equal((await send("/product", [{ name: "x.html", type: "text/html" }])).body.code, "LIMIT_UNEXPECTED_FILE");
    assert.equal((await send("/product", [{ size: 8 * 1024 * 1024 + 1 }])).body.code, "LIMIT_FILE_SIZE");
    assert.equal((await send("/product", Array(13).fill({}))).status, 400);
    assert.equal((await send("/autofill", [{ size: 1024 * 1024 + 1 }])).body.code, "LIMIT_FILE_SIZE");
    assert.equal((await send("/autofill", [{}])).body.files[0].inMemory, true);
});

test("a review photo that is too large gets a clear answer", async () => {
    const answer = await send("/review", [{ size: 5 * 1024 * 1024 + 1 }]);
    assert.equal(answer.status, 400);
    assert.match(answer.body.message, /5 MB or smaller/);
});
