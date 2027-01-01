import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach, mock } from "node:test";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { ADVANCE_POLICY_EDITS, addAdvanceToPolicies, applyAdvancePolicyUpdate } from "../utils/advancePolicyUpdate.js";

// What the store had published: the sentences the update looks for, between text it must leave alone.
const published = () => ({
    privacy: "Privacy stays.",
    ...Object.fromEntries(Object.entries(ADVANCE_POLICY_EDITS).map(([name, edits]) => [
        name, ["Start", ...edits.map(([from]) => from), "Email: owner@example.com"].join("\n\n")
    ]))
});
const store = document => {
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => document }));
    return mock.method(storefrontSettingsModel.collection, "updateOne", async () => ({ modifiedCount: 1 }));
};
afterEach(() => mock.restoreAll());

test("only the advance wording is added; everything else stays as published", () => {
    const before = published();
    const after = addAdvanceToPolicies(before);
    assert.equal(after.privacy, before.privacy);
    for (const [name, edits] of Object.entries(ADVANCE_POLICY_EDITS)) {
        assert.match(after[name], /30% of the order total/);
        let restored = after[name];
        for (const [from, to] of edits) restored = restored.replace(to, () => from);
        assert.equal(restored, before[name]);
    }
});

test("the wording added is the wording in the reviewed drafts", () => {
    for (const [name, edits] of Object.entries(ADVANCE_POLICY_EDITS)) {
        const draft = readFileSync(new URL(`../../docs/policy-content/${name}.md`, import.meta.url), "utf8");
        for (const [, to] of edits.filter(([from]) => !/updated/i.test(from))) assert.ok(draft.includes(to), `${name}: ${to.slice(0, 60)}`);
    }
});

test("if any policy was rewritten, none is changed", () => {
    for (const name of Object.keys(ADVANCE_POLICY_EDITS)) {
        assert.equal(addAdvanceToPolicies({ ...published(), [name]: "My own wording." }), null);
    }
    assert.equal(addAdvanceToPolicies(undefined), null);
});

test("the update saves the old text, runs once, and loses to an edit made at the same time", async () => {
    const policies = published();
    const write = store({ _id: "s1", codAdvancePercent: 30, policies });
    assert.equal(await applyAdvancePolicyUpdate(), "updated");
    const [filter, { $set }] = write.mock.calls[0].arguments;
    assert.deepEqual(filter, { _id: "s1", advancePolicyUpdate: { $exists: false }, policies });
    assert.deepEqual($set.advancePolicyUpdate.previous, policies);
    assert.match($set["policies.returns"], /courier charges/);
    assert.equal("policies.privacy" in $set, false);
});

test("it does nothing when already done, when the percentage is not 30, or on a new store", async () => {
    for (const document of [
        { policies: published(), advancePolicyUpdate: { at: new Date() } },
        { policies: published(), codAdvancePercent: 25 },
        { policies: { ...published(), terms: "" } },
        null
    ]) {
        const write = store(document);
        assert.equal(await applyAdvancePolicyUpdate(), "skipped");
        assert.equal(write.mock.callCount(), 0);
        mock.restoreAll();
    }
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => { throw new Error("down"); } }));
    assert.equal(await applyAdvancePolicyUpdate(), "failed");
});
