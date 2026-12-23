import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test, { afterEach, beforeEach, mock } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import userModel from "../models/userModel.js";
import authUser from "../middleware/auth.js";
import userRouter from "../routes/userRoute.js";
import { forgotPassword, loginUser, resetPassword } from "../controllers/userController.js";
import { emailProvider } from "../utils/notifications/index.js";
import { buildPasswordResetEmail } from "../utils/notifications/templates.js";

// An in-memory user stands in for MongoDB; the mail provider is a recorder. Hashing, tokens and JWTs are real.
const EMAIL = "asha@example.com";
const OLD = "OldPassw0rd";
const NEW = "NewPassw0rd";
let user;
let sent;
let sendError;
let configured;
let savedSecret;

const response = () => ({
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});
const run = async (handler, body) => { const res = response(); await handler({ body }, res); return res; };
const query = value => ({ select() { return this; }, lean() { return this; }, then: (a, b) => Promise.resolve(value).then(a, b) });
const matches = filter => Object.entries(filter).every(([key, want]) => {
    if (key === "$or") return want.some(matches);
    if (want && typeof want === "object" && "$gt" in want) return user[key] > want.$gt;
    if (want && typeof want === "object" && "$lte" in want) return user[key] !== undefined && user[key] <= want.$lte;
    if (want === null) return user[key] === undefined || user[key] === null;
    return String(user[key]) === String(want);
});
const apply = update => {
    Object.assign(user, update.$set);
    for (const [key, by] of Object.entries(update.$inc || {})) user[key] = (user[key] || 0) + by;
    for (const key of Object.keys(update.$unset || {})) delete user[key];
};
const linkToken = mail => mail.text.match(/\/reset-password#token=([0-9a-f]{64})/)[1];
const requestToken = async () => { await run(forgotPassword, { email: EMAIL }); return linkToken(sent.at(-1)); };
const authenticate = async token => {
    const req = { headers: { token } };
    const res = response();
    let passed = false;
    await authUser(req, res, () => { passed = true; });
    return { passed, res };
};

beforeEach(async () => {
    savedSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";
    user = { _id: "665f1c2e8f1b2c0087654321", name: "Asha", email: EMAIL, password: await bcrypt.hash(OLD, 4) };
    sent = [];
    sendError = null;
    configured = true;
    mock.method(emailProvider, "isConfigured", () => configured);
    mock.method(emailProvider, "send", async mail => { if (sendError) throw sendError; sent.push(mail); return {}; });
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => null }));
    mock.method(userModel, "findOne", filter => query(matches(filter) ? { ...user } : null));
    mock.method(userModel, "findById", id => query(String(id) === user._id ? { ...user } : null));
    mock.method(userModel, "findOneAndUpdate", (filter, update) => {
        if (!matches(filter)) return query(null);
        apply(update);
        return query({ ...user });
    });
    mock.method(userModel, "updateOne", async (filter, update) => {
        if (!matches(filter)) return { modifiedCount: 0 };
        apply(update);
        return { modifiedCount: 1 };
    });
    mock.method(console, "error", () => {});
});
afterEach(() => {
    mock.restoreAll();
    if (savedSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = savedSecret;
});

test("a reset link sets a new password that works, and the old one stops working", async () => {
    const token = await requestToken();
    assert.equal(sent[0].to, EMAIL);
    assert.equal((await run(resetPassword, { token, password: NEW })).statusCode, 200);
    assert.equal((await run(loginUser, { email: EMAIL, password: NEW })).statusCode, 200);
    assert.equal((await run(loginUser, { email: EMAIL, password: OLD })).statusCode, 401);
});

test("the response does not reveal whether an email has an account", async () => {
    const known = await run(forgotPassword, { email: EMAIL });
    const unknown = await run(forgotPassword, { email: "nobody@example.com" });
    assert.deepEqual([unknown.statusCode, unknown.body], [known.statusCode, known.body]);
    assert.equal(sent.length, 1);
});

test("only a hash of the token is stored", async () => {
    const token = await requestToken();
    assert.equal(JSON.stringify(user).includes(token), false);
    assert.equal(user.passwordResetTokenHash, createHash("sha256").update(token).digest("hex"));
});

test("a link works once", async () => {
    const token = await requestToken();
    await run(resetPassword, { token, password: NEW });
    const again = await run(resetPassword, { token, password: "AnotherPass1" });
    assert.equal(again.statusCode, 400);
    assert.equal(again.body.code, "RESET_LINK_INVALID");
});

test("an expired link is refused", async () => {
    const token = await requestToken();
    user.passwordResetExpiresAt = new Date(Date.now() - 1000);
    assert.equal((await run(resetPassword, { token, password: NEW })).body.code, "RESET_LINK_INVALID");
    assert.equal(await bcrypt.compare(OLD, user.password), true);
});

test("malformed tokens and passwords are refused before any change", async () => {
    const token = await requestToken();
    for (const bad of [undefined, "", "abc", { $gt: "" }, [token]]) {
        assert.equal((await run(resetPassword, { token: bad, password: NEW })).statusCode, 400);
    }
    for (const bad of [undefined, "short", "x".repeat(73), { $gt: "" }]) {
        assert.equal((await run(resetPassword, { token, password: bad })).statusCode, 400);
    }
    assert.equal((await run(forgotPassword, { email: { $gt: "" } })).statusCode, 400);
    assert.equal(await bcrypt.compare(OLD, user.password), true);
});

test("a reset signs out every existing session, and new sign-ins work", async () => {
    const legacy = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
    const current = (await run(loginUser, { email: EMAIL, password: OLD })).body.token;
    assert.equal((await authenticate(legacy)).passed, true, "tokens issued before this feature keep working");
    assert.equal((await authenticate(current)).passed, true);
    await run(resetPassword, { token: await requestToken(), password: NEW });
    assert.equal((await authenticate(legacy)).res.statusCode, 401);
    assert.equal((await authenticate(current)).res.statusCode, 401);
    const fresh = (await run(loginUser, { email: EMAIL, password: NEW })).body.token;
    assert.equal((await authenticate(fresh)).passed, true);
});

test("a database failure while checking a session is not reported as a signed-out session", async () => {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
    userModel.findById.mock.mockImplementation(() => { throw new Error("down"); });
    assert.equal((await authenticate(token)).res.statusCode, 503);
});

test("repeat requests within two minutes do not send more email", async () => {
    await requestToken();
    await run(forgotPassword, { email: EMAIL });
    assert.equal(sent.length, 1);
});

test("a failed send does not block an immediate retry", async () => {
    sendError = new Error("smtp down");
    assert.equal((await run(forgotPassword, { email: EMAIL })).statusCode, 200);
    sendError = null;
    await run(forgotPassword, { email: EMAIL });
    assert.equal(sent.length, 1);
});

test("without email configured the customer is told to contact the shop", async () => {
    configured = false;
    const res = await run(forgotPassword, { email: EMAIL });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.code, "EMAIL_UNAVAILABLE");
});

test("the email escapes names and gives the link in text and HTML", () => {
    const mail = buildPasswordResetEmail({ name: "<b>A</b>", resetUrl: "https://shop.example/reset-password#token=ab", brandName: "PSH", minutes: 30 });
    assert.match(mail.subject, /PSH/);
    assert.ok(mail.text.includes("https://shop.example/reset-password#token=ab"));
    assert.ok(mail.html.includes('href="https://shop.example/reset-password#token=ab"'));
    assert.equal(mail.html.includes("<b>A</b>"), false);
});

test("both reset routes are rate limited", () => {
    for (const path of ["/forgot-password", "/reset-password"]) {
        const layer = userRouter.stack.find(item => item.route?.path === path && item.route.methods.post);
        assert.ok(layer, path);
        assert.equal(layer.route.stack.length, 2, path);
    }
});
