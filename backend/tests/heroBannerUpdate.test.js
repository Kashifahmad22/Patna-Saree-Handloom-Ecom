import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test, { afterEach, mock } from "node:test";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { applyHeroBannerUpdate, NEW_SLIDES, OLD_SLIDES } from "../utils/heroBannerUpdate.js";
import { defaultStorefrontSettings, parseStorefrontSettings } from "../utils/storefrontSettings.js";

const root = new URL("../../", import.meta.url);
afterEach(() => mock.restoreAll());

test("only the three demo banners are replaced, once, and the old ones are kept", async () => {
    const write = mock.method(storefrontSettingsModel.collection, "updateOne", async () => ({ modifiedCount: 1 }));
    assert.equal(await applyHeroBannerUpdate(), true);
    const [filter, [keep, replace]] = write.mock.calls[0].arguments;
    assert.deepEqual(filter.heroSlides, { $size: 3 });
    assert.deepEqual(filter.heroBannerUpdate, { $exists: false });
    OLD_SLIDES.forEach((slide, index) => {
        assert.match(slide.imageUrl, /\/demo\//);
        assert.equal(filter[`heroSlides.${index}.imageUrl`], slide.imageUrl);
        assert.equal(filter[`heroSlides.${index}.text`], slide.text);
    });
    assert.equal(keep.$set.heroBannerUpdate.previous, "$heroSlides");
    assert.deepEqual(replace.$set.heroSlides, { $literal: NEW_SLIDES });
});

test("the admin panel accepts the new banners", () => {
    const parsed = parseStorefrontSettings({ ...structuredClone(defaultStorefrontSettings), heroSlides: NEW_SLIDES });
    assert.deepEqual(parsed.heroSlides, NEW_SLIDES);
});

test("new banners name no festival or category, and link only to pages that always exist", () => {
    for (const slide of NEW_SLIDES) {
        assert.doesNotMatch(JSON.stringify(slide), /diwali|dhanteras|chhath|lehenga|demo|unsplash/i);
        assert.ok(["/collection", "/contact"].includes(slide.ctaUrl));
    }
});

test("each banner picture is in the storefront, and both sites are allowed to show it", () => {
    for (const { imageUrl } of NEW_SLIDES) {
        const { origin, pathname } = new URL(imageUrl);
        assert.ok(existsSync(new URL(`frontend/public${pathname}`, root)), pathname);
        for (const app of ["frontend", "admin"]) {
            const csp = readFileSync(new URL(`${app}/vercel.json`, root), "utf8").match(/img-src[^;]*/)[0];
            assert.ok(csp.split(" ").includes(origin), app);
        }
    }
});

test("a database problem never stops the server from starting", async () => {
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel.collection, "updateOne", async () => { throw new Error("down"); });
    assert.equal(await applyHeroBannerUpdate(), false);
});
