import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach, mock } from "node:test";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { applyPolicyCorrection, correctPolicies } from "../utils/policyCorrection.js";

const published = () => ({
    privacy: "Shopify: To operate and maintain our online store.\n\nEmail: support@patnasareehandloom.com\nPhone: 1",
    terms: "Our website may use third-party services such as Shopify, payment gateways, courier partners, and marketing platforms.\nEmail: support@patnasareehandloom.com",
    shipping: "My own wording.\n**Email:** support@patnasareehandloom.com  ",
    returns: "**Email:** support@patnasareehandloom.com  \n**Website:** https://www.patnasarihandloom.com"
});
const store = document => {
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => document }));
    return mock.method(storefrontSettingsModel.collection, "updateOne", async () => ({ modifiedCount: 1 }));
};
afterEach(() => mock.restoreAll());

test("the email and the Shopify mentions are corrected and all other text is kept", () => {
    assert.deepEqual(correctPolicies(published()), {
        privacy: "Website and hosting providers: To operate and maintain our online store.\n\nEmail: support@patnasarihandloom.com\nPhone: 1",
        terms: "Our website may use third-party services such as website hosting, payment gateways, courier partners, and marketing platforms.\nEmail: support@patnasarihandloom.com",
        shipping: "My own wording.\n**Email:** support@patnasarihandloom.com  ",
        returns: "**Email:** support@patnasarihandloom.com  \n**Website:** https://www.patnasarihandloom.com"
    });
});

test("the drafts do not contain the old details", () => {
    for (const name of Object.keys(published())) {
        const draft = readFileSync(new URL(`../../docs/policy-content/${name}.md`, import.meta.url), "utf8");
        assert.doesNotMatch(draft, /patnasareehandloom|shopify/i);
    }
});

test("the correction keeps the old text and loses to an edit made at the same time", async () => {
    const policies = published();
    const write = store({ _id: "s1", policies });
    assert.equal(await applyPolicyCorrection(), "updated");
    const [filter, { $set }] = write.mock.calls[0].arguments;
    assert.deepEqual(filter, { _id: "s1", policies });
    assert.deepEqual($set.policies, correctPolicies(policies));
    assert.deepEqual($set.policyCorrection.previous, policies);
});

test("with nothing left to correct it writes nothing", async () => {
    for (const document of [
        { policies: correctPolicies(published()) },
        { policies: published(), policyCorrection: { at: new Date() } },
        {},
        null
    ]) {
        const write = store(document);
        assert.equal(await applyPolicyCorrection(), "skipped");
        assert.equal(write.mock.callCount(), 0);
        mock.restoreAll();
    }
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => { throw new Error("down"); } }));
    assert.equal(await applyPolicyCorrection(), "failed");
});
