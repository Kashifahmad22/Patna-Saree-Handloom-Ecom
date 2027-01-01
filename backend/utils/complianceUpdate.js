import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";

// One-time replacement of the four published policies with backend/policy-content, and correction of the shop details.
// It runs only if all four are exactly the texts that were reviewed. Afterwards, edit them in the admin panel.
// The self-audit page is not included: the owner has to sign and publish that one.
export const OLD_POLICY_HASHES = {
    privacy: "0a4646ac4c2a24f15d313f175716623e0538eb29513804a358f8b6844ee8e1d8",
    terms: "456d467f4d184ace3f7827d9226fcae919ae3dc1cfa04a4ef06bb8700f355e68",
    shipping: "54ebee67820e67fe1d9dbbfa782f89076b1e7acc685ec84289347e4e9cf6206a",
    returns: "d96a48fa8f3cc5e06dc38d57dfb87989b65614a98a66de572ca3b19c3ad6b1a5"
};
export const OLD_ADDRESS = "Traffic Chowk,Begusarai,Bihar";
// Shop details corrected in the same step, each only where the old value is still in place.
const DETAILS = [
    ["legal", "registeredAddress", OLD_ADDRESS, "Hira Babu Market, Traffic Chowk, Begusarai, Bihar 851101"],
    ["legal", "businessName", "Patna Saree Handloom", "Patna Sari Handloom"],
    ["legal", "sellerInformation", "Patna Saree Handloom", "Patna Sari Handloom"],
    ["legal", "gstin", "", "10AHYPA9450F1ZE"],
    ["support", "businessHours", "24*7", "9:00 AM to 9:00 PM"],
    ["support", "whatsapp", "7903961202", "7858057383"],
    // The shop's own domain is not registered yet, so mail to it would be lost.
    ["support", "email", "support@patnasarihandloom.com", "mkkashif2002@gmail.com"]
];
const GRIEVANCE_OFFICER = { name: "Mohd Kashif Ahmad", designation: "MD", phone: "7858057383", email: "mkkashif2002@gmail.com" };

const sha256 = value => createHash("sha256").update(value || "").digest("hex");

export const applyComplianceUpdate = async (hashes = OLD_POLICY_HASHES) => {
    try {
        const settings = await storefrontSettingsModel.findOne({ key: "primary" }).lean();
        const keys = Object.keys(hashes);
        if (!settings || settings.complianceUpdate || keys.some(key => sha256(settings.policies?.[key]) !== hashes[key])) return "skipped";

        const filter = { key: "primary", complianceUpdate: { $exists: false } };
        const previous = { policies: Object.fromEntries(keys.map(key => [key, settings.policies[key]])) };
        const $set = { complianceUpdate: { at: new Date(), previous } };
        for (const key of keys) {
            filter[`policies.${key}`] = settings.policies[key];
            $set[`policies.${key}`] = readFileSync(new URL(`../policy-content/${key}.md`, import.meta.url), "utf8").trim();
        }
        for (const [section, field, from, to] of DETAILS) {
            if (settings[section]?.[field] !== from) continue;
            previous[field] = from;
            $set[`${section}.${field}`] = to;
        }
        if (!settings.legal?.grievanceOfficer?.name) $set["legal.grievanceOfficer"] = GRIEVANCE_OFFICER;
        const result = await storefrontSettingsModel.collection.updateOne(filter, { $set });
        return result.modifiedCount === 1 ? "updated" : "skipped";
    } catch (error) {
        console.error("Policy update failed:", { name: error.name || "Error" });
        return "failed";
    }
};
