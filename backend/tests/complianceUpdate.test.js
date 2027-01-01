import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { afterEach, mock } from "node:test";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { applyComplianceUpdate, OLD_ADDRESS, OLD_POLICY_HASHES } from "../utils/complianceUpdate.js";
import { MAX_POLICY_LENGTH } from "../utils/storefrontSettings.js";

const KEYS = ["privacy", "terms", "shipping", "returns"];
const text = Object.fromEntries([...KEYS, "self-audit"].map(key => [key, readFileSync(new URL(`../policy-content/${key}.md`, import.meta.url), "utf8")]));
const hash = value => createHash("sha256").update(value).digest("hex");
const old = { privacy: "p", terms: "t", shipping: "s", returns: "r" };
const hashes = Object.fromEntries(KEYS.map(key => [key, hash(old[key])]));
let write;
const stub = settings => {
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => settings }));
    write = mock.method(storefrontSettingsModel.collection, "updateOne", async () => ({ modifiedCount: 1 }));
};
afterEach(() => mock.restoreAll());

test("the four policies and the address are replaced once, only from the exact text that was reviewed, and the old text is kept", async () => {
    stub({ policies: old, legal: { registeredAddress: OLD_ADDRESS } });
    assert.equal(await applyComplianceUpdate(hashes), "updated");
    const [filter, { $set }] = write.mock.calls[0].arguments;
    for (const key of KEYS) {
        assert.equal(filter[`policies.${key}`], old[key], "a change made meanwhile is not overwritten");
        assert.equal($set[`policies.${key}`], text[key].trim());
    }
    assert.match($set["legal.registeredAddress"], /Hira Babu Market.*851101/);
    assert.deepEqual($set.complianceUpdate.previous, { policies: old, registeredAddress: OLD_ADDRESS });
});

test("the owner's own edits are left alone", async () => {
    stub({ policies: { ...old, terms: "edited" }, legal: { registeredAddress: "My own address" } });
    assert.equal(await applyComplianceUpdate(hashes), "skipped");
    stub({ policies: old, legal: { registeredAddress: "My own address" } });
    await applyComplianceUpdate(hashes);
    assert.equal("legal.registeredAddress" in write.mock.calls[0].arguments[1].$set, false);
    stub({ policies: old, complianceUpdate: { at: new Date() } });
    assert.equal(await applyComplianceUpdate(hashes), "skipped", "never twice");
    stub(null);
    assert.equal(await applyComplianceUpdate(hashes), "skipped");
});

test("the registered spelling and the support hours are corrected only where the old values are still in place", async () => {
    stub({ policies: old, legal: { businessName: "Patna Saree Handloom", sellerInformation: "Patna Saree Handloom", gstin: "" }, support: { businessHours: "24*7", whatsapp: "7903961202", email: "support@patnasarihandloom.com" } });
    await applyComplianceUpdate(hashes);
    const { $set } = write.mock.calls[0].arguments[1];
    assert.equal($set["legal.businessName"], "Patna Sari Handloom");
    assert.equal($set["legal.sellerInformation"], "Patna Sari Handloom");
    assert.equal($set["support.businessHours"], "9:00 AM to 9:00 PM");
    assert.equal($set.complianceUpdate.previous.businessHours, "24*7");
    assert.match($set["legal.gstin"], /^10[A-Z]{5}\d{4}[A-Z]1Z[0-9A-Z]$/);
    assert.match($set["support.whatsapp"], /^[6-9]\d{9}$/);
    assert.doesNotMatch($set["support.email"], /patnasarihandloom/, "that domain is not registered yet");
    const officer = $set["legal.grievanceOfficer"];
    assert.ok(officer.name && officer.designation && officer.phone && officer.email);
    stub({ policies: old, legal: { businessName: "Other", gstin: "X", grievanceOfficer: { name: "Someone" } }, support: { businessHours: "10 to 6", whatsapp: "1", email: "a@b.in" } });
    await applyComplianceUpdate(hashes);
    assert.deepEqual(Object.keys(write.mock.calls[0].arguments[1].$set).filter(key => /^(legal|support)/.test(key)), []);
    for (const key of Object.keys(text)) assert.doesNotMatch(text[key], /Saree Handloom|patnasarihandloom\.com/, key);
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel, "findOne", () => { throw new Error("down"); });
    assert.equal(await applyComplianceUpdate(), "failed");
    assert.deepEqual(Object.keys(OLD_POLICY_HASHES), KEYS);
});

test("the policy texts fit, agree with each other and contain no blanks", () => {
    for (const key of KEYS) {
        assert.ok(text[key].length < MAX_POLICY_LENGTH, key);
        assert.doesNotMatch(text[key], /\[[a-z]/i, `${key} has an unfilled blank`);
        assert.match(text[key], /Complaints/);
        assert.doesNotMatch(text[key], /48 hours of delivery|deduct the actual courier/);
    }
    assert.match(text.returns, /within \*\*7 days of delivery\*\*/);
    assert.ok(text["self-audit"].length < MAX_POLICY_LENGTH);
    assert.match(text["self-audit"], /\[name of the person signing\]/, "the owner signs it, so it is not published automatically");
});
