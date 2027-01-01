import fs from "node:fs/promises";
import { v2 as cloudinary } from "cloudinary";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import {
    defaultStorefrontSettings,
    parseStorefrontSettings,
    toPublicStorefrontSettings
} from "../utils/storefrontSettings.js";
import { isRazorpayConfigured } from "../utils/razorpayConfig.js";
import { loadNextSale, loadSales, toPublicSale } from "../utils/sales.js";

export const getPublicStorefrontSettings = async (req, res) => {
    try {
        const [settings, sales, next] = await Promise.all([
            storefrontSettingsModel.findOne({ key: "primary" }).lean(),
            loadSales(),
            loadNextSale()
        ]);
        return res.json({
            success: true,
            settings: {
                ...toPublicStorefrontSettings(settings || defaultStorefrontSettings, {
                    prepaidAvailable: isRazorpayConfigured()
                }),
                ...toPublicSale(sales, next)
            }
        });
    } catch (error) {
        console.error("Public storefront settings request failed:", {
            name: typeof error.name === "string" ? error.name : "Error"
        });
        return res.status(500).json({ success: false, message: "Unable to load storefront information." });
    }
};

export const getAdminStorefrontSettings = async (req, res) => {
    try {
        const settings = await storefrontSettingsModel.findOne({ key: "primary" }).lean();
        return res.json({
            success: true,
            settings: toPublicStorefrontSettings(settings || defaultStorefrontSettings, {
                prepaidAvailable: isRazorpayConfigured()
            })
        });
    } catch (error) {
        console.error("Admin storefront settings request failed:", {
            name: typeof error.name === "string" ? error.name : "Error"
        });
        return res.status(500).json({ success: false, message: "Unable to load storefront settings." });
    }
};

export const updateStorefrontSettings = async (req, res) => {
    try {
        const settings = parseStorefrontSettings(req.body);
        const saved = await storefrontSettingsModel.findOneAndUpdate(
            { key: "primary" },
            { $set: settings, $setOnInsert: { key: "primary" } },
            { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
        return res.json({
            success: true,
            settings: toPublicStorefrontSettings(saved, {
                prepaidAvailable: isRazorpayConfigured()
            })
        });
    } catch (error) {
        if (error.status === 400 || error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("Storefront settings update failed:", {
            name: typeof error.name === "string" ? error.name : "Error"
        });
        return res.status(500).json({ success: false, message: "Unable to save storefront settings." });
    }
};

// The poster is saved on its own, at once, so the long settings form can never overwrite it.
const savePoster = productPoster => storefrontSettingsModel.updateOne(
    { key: "primary" },
    { $set: { productPoster }, $setOnInsert: defaultStorefrontSettings },
    { upsert: true, setDefaultsOnInsert: true }
);

export const setProductPoster = async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: "Choose an image first." });
    try {
        const { secure_url: imageUrl, width, height } = await cloudinary.uploader.upload(req.file.path, {
            resource_type: "image",
            folder: "patna-saree-handloom/posters"
        });
        const productPoster = { imageUrl, width, height };
        await savePoster(productPoster);
        return res.json({ success: true, productPoster });
    } catch (error) {
        console.error("Product poster upload failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "The poster could not be saved. The old one is unchanged." });
    } finally {
        await fs.unlink(req.file.path).catch(() => {});
    }
};

export const removeProductPoster = async (req, res) => {
    try {
        await savePoster(null);
        return res.json({ success: true, productPoster: null });
    } catch (error) {
        console.error("Product poster removal failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "The poster could not be removed." });
    }
};
