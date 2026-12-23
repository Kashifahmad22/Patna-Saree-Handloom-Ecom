import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import express from "express";
import userModel from "../models/userModel.js";
import { registerUser } from "../controllers/userController.js";
import { createAuthLimiter, createGeneralApiLimiter, createRegisterLimiter } from "../middleware/rateLimiters.js";
import { DEFAULT_ANNOUNCEMENT_TEXT } from "../utils/storefrontSettings.js";

afterEach(() => mock.restoreAll());

test("registration refuses a password bcrypt would silently cut short", async () => {
    const lookup = mock.method(userModel, "findOne", async () => null);
    const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    await registerUser({ body: { name: "Asha", email: "asha@example.com", password: "é".repeat(37) } }, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /too long/i);
    assert.equal(lookup.mock.callCount(), 0);
});

const serve = async (limiter, run) => {
    const app = express();
    app.use(limiter, (req, res) => res.status(req.query.ok ? 200 : 401).json({}));
    const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
    try { await run(query => fetch(`http://127.0.0.1:${server.address().port}/${query}`)); }
    finally { await new Promise(resolve => server.close(resolve)); }
};

test("successful sign-ins never use up the shared-network allowance, failed ones do", () =>
    serve(createAuthLimiter({ limit: 2 }), async hit => {
        for (let i = 0; i < 4; i += 1) assert.equal((await hit("?ok=1")).status, 200);
        assert.equal((await hit("")).status, 401);
        assert.equal((await hit("")).status, 401);
        assert.equal((await hit("")).status, 429);
    }));

test("new accounts are limited even when every request succeeds", () =>
    serve(createRegisterLimiter({ limit: 1 }), async hit => {
        assert.equal((await hit("?ok=1")).status, 200);
        assert.equal((await hit("?ok=1")).status, 429);
    }));

test("one mobile network address can serve many shoppers at once", () =>
    serve(createGeneralApiLimiter(), async hit => {
        const policy = (await hit("?ok=1")).headers.get("ratelimit-policy");
        assert.ok(Number(policy.match(/q=(\d+)/)[1]) >= 1200, policy);
    }));

test("the built-in announcement never claims a sale is running", () => {
    assert.doesNotMatch(DEFAULT_ANNOUNCEMENT_TEXT, /sale|diwali|festive|offer|%/i);
});
