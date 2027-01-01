import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { applyAnnouncementUpdate, NEW_ANNOUNCEMENT, OLD_ANNOUNCEMENT } from "../utils/announcementUpdate.js";
import { defaultStorefrontSettings, parseStorefrontSettings } from "../utils/storefrontSettings.js";

afterEach(() => mock.restoreAll());

test("only the exact Diwali message is replaced, and only once", async () => {
    const write = mock.method(storefrontSettingsModel.collection, "updateOne", async () => ({ modifiedCount: 1 }));
    assert.equal(await applyAnnouncementUpdate(), true);
    const [filter, { $set }] = write.mock.calls[0].arguments;
    assert.deepEqual(filter, { key: "primary", "announcement.text": OLD_ANNOUNCEMENT, announcementUpdatedAt: { $exists: false } });
    assert.equal($set["announcement.text"], NEW_ANNOUNCEMENT);
    assert.ok($set.announcementUpdatedAt instanceof Date, "the owner can use the Diwali message again next year");
    assert.doesNotMatch(NEW_ANNOUNCEMENT, /diwali|sale|festive/i);
});

test("the admin panel accepts the new message", () => {
    const parsed = parseStorefrontSettings({ ...structuredClone(defaultStorefrontSettings), announcement: { enabled: true, text: NEW_ANNOUNCEMENT, url: "" } });
    assert.equal(parsed.announcement.text, NEW_ANNOUNCEMENT);
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel.collection, "updateOne", async () => { throw new Error("down"); });
    assert.equal(await applyAnnouncementUpdate(), false);
});
