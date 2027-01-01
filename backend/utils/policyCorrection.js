import storefrontSettingsModel from "../models/storefrontSettingsModel.js";

// One-time correction of the published policies: the support address was misspelt, and Shopify was named although
// the store does not use it. Everything else the owner published is kept. Afterwards, edit policies in the admin panel.
const CORRECTIONS = [
    ["support@patnasareehandloom.com", "support@patnasarihandloom.com"],
    ["Shopify: To operate and maintain our online store.", "Website and hosting providers: To operate and maintain our online store."],
    ["third-party services such as Shopify,", "third-party services such as website hosting,"]
];

export const correctPolicies = policies => Object.fromEntries(Object.entries(policies).map(([name, text]) => [
    name, CORRECTIONS.reduce((value, [from, to]) => value.replaceAll(from, to), text)
]));

export const applyPolicyCorrection = async () => {
    try {
        const settings = await storefrontSettingsModel.findOne({ key: "primary" }).lean();
        if (!settings?.policies || settings.policyCorrection) return "skipped";
        const policies = correctPolicies(settings.policies);
        if (Object.keys(policies).every(name => policies[name] === settings.policies[name])) return "skipped";
        // The marker stops it running again, and the old text is kept beside it. Matching on the policies just read
        // means an edit saved meanwhile wins.
        const result = await storefrontSettingsModel.collection.updateOne(
            { _id: settings._id, policies: settings.policies },
            { $set: { policies, policyCorrection: { at: new Date(), previous: settings.policies } } }
        );
        return result.modifiedCount === 1 ? "updated" : "skipped";
    } catch (error) {
        console.error("Policy correction failed:", { name: error.name || "Error" });
        return "failed";
    }
};
