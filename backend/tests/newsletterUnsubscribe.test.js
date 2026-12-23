import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import subscriberModel from "../models/subscriberModel.js";
import { adminListSubscribers, unsubscribe } from "../controllers/newsletterController.js";
import { createUnsubscribeToken, readUnsubscribeToken } from "../utils/unsubscribeToken.js";

const ID = "665f1c2e8f1b2c0012345678";
let saved;
beforeEach(() => { saved = process.env.JWT_SECRET; process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters"; });
afterEach(() => { mock.restoreAll(); if (saved === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = saved; });
const run = async (handler, req) => {
    const res = { statusCode: 200, headers: {}, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.body = b; return this; }, setHeader(k, v) { this.headers[k] = v; } };
    await handler(req, res);
    return res;
};

test("an unsubscribe token identifies one subscriber and cannot be altered", () => {
    const token = createUnsubscribeToken(ID);
    assert.equal(readUnsubscribeToken(token), ID);
    assert.equal(readUnsubscribeToken(token.replace("665f", "665e")), "");
    assert.equal(readUnsubscribeToken(`${ID}.${"0".repeat(64)}`), "");
    for (const bad of [undefined, "", ID, `${ID}.`, { $gt: "" }]) assert.equal(readUnsubscribeToken(bad), "");
});

test("a valid link unsubscribes the address without signing in, and is safe to repeat", async () => {
    const updates = [];
    mock.method(subscriberModel, "updateOne", async (filter, update) => { updates.push([filter, update]); return { matchedCount: 1 }; });
    for (let i = 0; i < 2; i += 1) assert.equal((await run(unsubscribe, { body: { token: createUnsubscribeToken(ID) } })).body.success, true);
    assert.deepEqual(updates[0], [{ _id: ID }, { $set: { status: "unsubscribed" } }]);
    assert.equal((await run(unsubscribe, { body: { token: "forged.token" } })).statusCode, 400);
    assert.equal(updates.length, 2);
});

test("the exported mailing list carries a personal unsubscribe link for each address", async () => {
    mock.method(subscriberModel, "find", () => ({ sort() { return this; }, limit() { return this; }, lean: async () => [{ _id: ID, email: "a@b.in", status: "subscribed", source: "footer" }] }));
    const res = await run(adminListSubscribers, { query: { format: "csv" } });
    const [head, row] = res.body.split("\n");
    assert.match(head, /unsubscribe_url/);
    assert.ok(row.includes(`/unsubscribe#token=${createUnsubscribeToken(ID)}`));
});
