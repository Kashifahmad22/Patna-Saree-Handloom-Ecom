import assert from "node:assert/strict";
import test from "node:test";
import { readinessChecklist } from "../controllers/dashboardController.js";

const email = emailReady => readinessChecklist({ settings: {}, publishedProducts: 0, razorpayReady: false, emailReady }).find(item => item.key === "email");

test("the launch checklist shows whether the store can send emails", () => {
    assert.equal(email(false)?.done, false);
    assert.equal(email(true)?.done, true);
});
