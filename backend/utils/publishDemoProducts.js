import mongoose from "mongoose";
import productModel from "../models/productModel.js";

// One-time step the owner asked for: show eight of the demo sarees again, with the live numbers on, to see the
// product page with real content. The other demo products stay drafts.
export const DEMO_SAREE_IDS = [
    "6b185191086660181c7ee855",
    "6b18518e086660181c7ee850",
    "6b18518c086660181c7ee84b",
    "6b18518a086660181c7ee846",
    "6b185188086660181c7ee841",
    "6b185186086660181c7ee83c",
    "6b185184086660181c7ee837",
    "6b185182086660181c7ee832"
];

// The date is stored on each product, so one the owner unpublishes again is not published at the next start.
export const publishDemoProducts = async () => {
    try {
        const now = new Date();
        const result = await productModel.collection.updateMany(
            {
                _id: { $in: DEMO_SAREE_IDS.map(id => new mongoose.Types.ObjectId(id)) },
                status: "draft",
                demoPublishedAt: { $exists: false }
            },
            { $set: { status: "published", showViewing: true, boughtWindow: "30d", demoPublishedAt: now, updatedAt: now } }
        );
        return result.modifiedCount;
    } catch (error) {
        console.error("Publishing demo products failed:", { name: error.name || "Error" });
        return 0;
    }
};
