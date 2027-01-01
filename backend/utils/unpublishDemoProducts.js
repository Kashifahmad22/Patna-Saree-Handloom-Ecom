import mongoose from "mongoose";
import productModel from "../models/productModel.js";

// One-time clean-up before launch: the twelve demo products and one test entry ("Saree", slug dsfdsg) that were
// published on the live store. They become drafts; nothing is deleted.
export const DEMO_PRODUCT_IDS = [
    "6b185199086660181c7ee86b",
    "6b185197086660181c7ee864",
    "6b185195086660181c7ee85f",
    "6b185193086660181c7ee85a",
    "6b185191086660181c7ee855",
    "6b18518e086660181c7ee850",
    "6b18518c086660181c7ee84b",
    "6b18518a086660181c7ee846",
    "6b185188086660181c7ee841",
    "6b185186086660181c7ee83c",
    "6b185184086660181c7ee837",
    "6b185182086660181c7ee832",
    "6b140564b27c3d7750e82fd1"
];

// The date is stored on each product, so one the owner publishes again is not hidden at the next start.
export const unpublishDemoProducts = async () => {
    try {
        const now = new Date();
        const result = await productModel.collection.updateMany(
            {
                _id: { $in: DEMO_PRODUCT_IDS.map(id => new mongoose.Types.ObjectId(id)) },
                status: "published",
                demoUnpublishedAt: { $exists: false }
            },
            { $set: { status: "draft", demoUnpublishedAt: now, updatedAt: now } }
        );
        return result.modifiedCount;
    } catch (error) {
        console.error("Unpublishing demo products failed:", { name: error.name || "Error" });
        return 0;
    }
};
