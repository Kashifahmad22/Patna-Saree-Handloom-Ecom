import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import productRouter from "../routes/productRoute.js";
import adminAuth from "../middleware/adminAuth.js";
import { makeStudioPhoto } from "../controllers/productAssistController.js";
import { SCENES, SETS, buildStudioRequest } from "../utils/studioPhotos.js";

const KEY = process.env.GEMINI_API_KEY;
beforeEach(() => { process.env.GEMINI_API_KEY = "secret-key"; });
afterEach(() => { mock.restoreAll(); if (KEY === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = KEY; });

const call = async req => {
    const res = {
        statusCode: 200, headers: {}, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; },
        set(name, value) { this.headers[name] = value; return this; }, type(value) { this.contentType = value; return this; }, send(payload) { this.body = payload; return this; }
    };
    await makeStudioPhoto({ body: {}, files: [], ...req }, res);
    return res;
};
const photo = { mimetype: "image/jpeg", buffer: Buffer.from("raw-photo") };
const finished = (parts, status = 200) => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts } }] }), { status });
const picture = { inlineData: { mimeType: "image/png", data: Buffer.from("finished").toString("base64") } };
const quota = message => new Response(JSON.stringify({ error: { code: 429, message } }), { status: 429 });

test("only a signed-in admin can spend money on pictures, and there is a daily limit", () => {
    const route = productRouter.stack.find(layer => layer.route?.path === "/studio-photo").route;
    assert.equal(route.stack[0].handle, adminAuth);
    assert.equal(route.stack.length, 4);
});

test("every scene sends the raw photos first, then the house style picture, with the same house rules", async () => {
    const requests = await Promise.all(Object.keys(SCENES).map(scene => buildStudioRequest({ photos: [photo], scene, productType: "saree", note: "" })));
    for (const { contents, generationConfig } of requests) {
        const parts = contents[0].parts;
        const images = parts.filter(part => part.inlineData);
        assert.equal(images[0].inlineData.data, photo.buffer.toString("base64"));
        assert.ok(images.length === 2 && images[1].inlineData.data.length > 20_000, "a real style picture");
        const text = parts.map(part => part.text || "").join("\n");
        assert.match(text, /exact(?:ly)? .*(?:motif|border)/i);
        assert.match(text, /ignore .*saree/i);
        assert.deepEqual(generationConfig.imageConfig, { aspectRatio: "3:4", imageSize: "2K" });
    }
    assert.equal(new Set(requests.map(request => request.contents[0].parts.at(-1).text)).size, requests.length);
});

test("the chosen background is described in the pictures that show one, and never in the plain ones", async () => {
    const textOf = async (scene, set) => JSON.stringify((await buildStudioRequest({ photos: [photo], scene, set, productType: "saree", note: "" })).contents[0].parts.map(part => part.text));
    for (const set of Object.keys(SETS)) {
        for (const scene of ["main", "seated", "pallu"]) assert.ok((await textOf(scene, set)).includes(SETS[set].prompt), `${scene} in ${set}`);
        for (const scene of ["studio", "border"]) assert.ok(!(await textOf(scene, set)).includes(SETS[set].prompt), `${scene} has no background`);
    }
});

test("only the haveli uses the haveli style picture, so its arches cannot leak into another background", async () => {
    const styleOf = async (scene, set) => (await buildStudioRequest({ photos: [photo], scene, set, productType: "saree", note: "" })).contents[0].parts.filter(part => part.inlineData)[1].inlineData.data;
    const haveli = await styleOf("main", "haveli");
    for (const set of Object.keys(SETS).filter(name => name !== "haveli")) assert.notEqual(await styleOf("main", set), haveli);
});

test("a correction from the admin is passed on as a fact about the product", async () => {
    const request = await buildStudioRequest({ photos: [photo], scene: "studio", productType: "saree", note: "The border is silver" });
    assert.match(JSON.stringify(request), /The border is silver/);
});

test("the finished picture comes back as a file, and thinking drafts are skipped", async () => {
    const fetched = mock.method(globalThis, "fetch", async () => finished([
        { thought: true, inlineData: { mimeType: "image/png", data: Buffer.from("draft").toString("base64") } }, { text: "Here it is" }, picture
    ]));
    const res = await call({ files: [photo], body: { scene: "main", set: "gold", productType: "saree" } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.contentType, "image/png");
    assert.equal(res.body.toString(), "finished");
    const [url, options] = fetched.mock.calls[0].arguments;
    assert.match(String(url), /gemini-nano-banana-3:generateContent/);
    assert.doesNotMatch(String(url), /secret-key/);
    assert.equal(options.headers["x-goog-api-key"], "secret-key");
});

test("wrong requests are refused before any money is spent", async () => {
    const fetched = mock.method(globalThis, "fetch", async () => finished([picture]));
    assert.equal((await call({ body: { scene: "studio" } })).statusCode, 400);
    for (const scene of ["beach", "constructor", undefined]) assert.equal((await call({ files: [photo], body: { scene } })).statusCode, 400);
    assert.equal((await call({ files: [photo], body: { scene: "studio", note: "x".repeat(301) } })).statusCode, 400);
    for (const set of ["beach", "constructor"]) assert.equal((await call({ files: [photo], body: { scene: "main", set } })).statusCode, 400);
    delete process.env.GEMINI_API_KEY;
    assert.equal((await call({ files: [photo], body: { scene: "studio" } })).statusCode, 503);
    assert.equal(fetched.mock.callCount(), 0);
});

test("the admin is told when Google needs billing, credit, or a retry", async () => {
    mock.method(console, "error", () => {});
    const cases = [
        [() => quota("Quota exceeded for metric: generate_content_free_tier_requests, limit: 0"), /billing/i],
        [() => quota("Your prepayment credits are depleted."), /credit/i],
        [() => quota("Too many requests per minute."), /minute/i],
        [() => finished([{ text: "I cannot do that" }]), /did not make/i],
        [() => { throw new Error("network secret-key"); }, /did not answer/i]
    ];
    for (const [answer, pattern] of cases) {
        mock.method(globalThis, "fetch", async () => answer());
        const res = await call({ files: [photo], body: { scene: "studio" } });
        assert.ok(res.statusCode >= 500);
        assert.match(res.body.message, pattern);
        assert.doesNotMatch(res.body.message, /secret-key/);
    }
});
