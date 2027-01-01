import storefrontSettingsModel from "../models/storefrontSettingsModel.js";

// One-time replacement of the finished Diwali sale message in the top bar. Afterwards, edit it in the admin panel.
export const OLD_ANNOUNCEMENT = "DIWALI SALE IS LIVE | DISCOVER THE FESTIVE COLLECTION | ELEGANT SAREES & ETHNIC WEAR | THE ART OF INDIAN ETHNIC WEAR";
export const NEW_ANNOUNCEMENT = "5% OFF WHEN YOU PAY ONLINE | DELIVERY ACROSS INDIA | ELEGANT SAREES & ETHNIC WEAR | THE ART OF INDIAN ETHNIC WEAR";

export const applyAnnouncementUpdate = async () => {
    try {
        const result = await storefrontSettingsModel.collection.updateOne(
            { key: "primary", "announcement.text": OLD_ANNOUNCEMENT, announcementUpdatedAt: { $exists: false } },
            { $set: { "announcement.text": NEW_ANNOUNCEMENT, announcementUpdatedAt: new Date() } }
        );
        return result.modifiedCount === 1;
    } catch (error) {
        console.error("Announcement update failed:", { name: error.name || "Error" });
        return false;
    }
};
