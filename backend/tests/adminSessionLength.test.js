import assert from "node:assert/strict";
import test, { before } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import adminAuth from "../middleware/adminAuth.js";
import { adminLogin } from "../controllers/userController.js";
import { configureAdminAuth } from "../utils/adminCredentials.js";

const configure = password => configureAdminAuth({ ADMIN_EMAIL: "a@b.test", ADMIN_PASSWORD_HASH: bcrypt.hashSync(password, 10) }, { production: true });
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const signIn = async body => { const res = response(); await adminLogin({ body: { email: "a@b.test", ...body } }, res); return res.body.token; };
const check = token => { const res = response(); let passed = false; adminAuth({ headers: { token } }, res, () => { passed = true; }); return passed ? 200 : res.statusCode; };
const hours = token => { const { iat, exp } = jwt.decode(token); return (exp - iat) / 3600; };

before(() => { process.env.JWT_SECRET = "test-secret"; configure("first-password"); });

test("sign-in lasts an hour, or seven days when the owner asks to stay signed in", async () => {
    assert.equal(hours(await signIn({ password: "first-password" })), 1);
    assert.equal(hours(await signIn({ password: "first-password", remember: true })), 24 * 7);
    assert.equal(hours(await signIn({ password: "first-password", remember: "yes" })), 1);
});

test("changing the admin password signs every phone out", async () => {
    const token = await signIn({ password: "first-password", remember: true });
    assert.equal(check(token), 200);
    configure("second-password");
    assert.equal(check(token), 401);
    assert.equal(check(await signIn({ password: "second-password" })), 200);
    assert.equal(check(jwt.sign({ role: "admin" }, process.env.JWT_SECRET)), 401, "a token from before this rule must sign in again");
});
