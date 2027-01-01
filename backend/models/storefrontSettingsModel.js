import mongoose from "mongoose";
import { DEFAULT_COD_ADVANCE_PERCENT, DEFAULT_ONLINE_DISCOUNT_PERCENT } from "../utils/codAdvance.js";

const linkSchema = new mongoose.Schema({
    label: { type: String, required: true, trim: true, maxlength: 60 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    group: { type: String, enum: ["shop", "support", "policies"], required: true }
}, { _id: false });

const socialLinkSchema = new mongoose.Schema({
    label: { type: String, required: true, trim: true, maxlength: 40 },
    url: { type: String, required: true, trim: true, maxlength: 500 }
}, { _id: false });

const settingsSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: "primary" },
    brand: {
        publicName: { type: String, required: true, trim: true, maxlength: 100 },
        tagline: { type: String, trim: true, maxlength: 160, default: "" },
        description: { type: String, trim: true, maxlength: 500, default: "" },
        logoUrl: { type: String, trim: true, maxlength: 500, default: "" },
        footerArtwork: { type: String, enum: ["madhubani", "none"], default: "madhubani" }
    },
    support: {
        phone: { type: String, trim: true, maxlength: 30, default: "" },
        whatsapp: { type: String, trim: true, maxlength: 20, default: "" },
        email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
        businessHours: { type: String, trim: true, maxlength: 160, default: "" },
        description: { type: String, trim: true, maxlength: 240, default: "" }
    },
    legal: {
        businessName: { type: String, trim: true, maxlength: 160, default: "Patna Sari Handloom" },
        gstin: { type: String, trim: true, uppercase: true, maxlength: 15, default: "" },
        registeredAddress: { type: String, trim: true, maxlength: 500, default: "" },
        sellerInformation: { type: String, trim: true, maxlength: 500, default: "" },
        grievanceOfficer: {
            name: { type: String, trim: true, maxlength: 120, default: "" },
            designation: { type: String, trim: true, maxlength: 80, default: "" },
            phone: { type: String, trim: true, maxlength: 30, default: "" },
            email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" }
        }
    },
    policies: {
        privacy: { type: String, trim: true, maxlength: 10000, default: "" },
        terms: { type: String, trim: true, maxlength: 10000, default: "" },
        shipping: { type: String, trim: true, maxlength: 10000, default: "" },
        returns: { type: String, trim: true, maxlength: 10000, default: "" },
        selfAudit: { type: String, trim: true, maxlength: 10000, default: "" }
    },
    footerLinks: { type: [linkSchema], default: [] },
    socialLinks: { type: [socialLinkSchema], default: [] },
    codAdvancePercent: { type: Number, min: 0, max: 90, validate: Number.isSafeInteger, default: DEFAULT_COD_ADVANCE_PERCENT },
    onlineDiscountPercent: { type: Number, min: 0, max: 50, validate: Number.isSafeInteger, default: DEFAULT_ONLINE_DISCOUNT_PERCENT },
    shipping: {
        feePaise: { type: Number, min: 0, validate: Number.isSafeInteger, default: 5000 },
        freeShippingThresholdPaise: {
            type: Number,
            min: 1,
            validate: value => value == null || Number.isSafeInteger(value),
            default: null
        },
        message: { type: String, trim: true, maxlength: 240, default: "" }
    },
    announcement: {
        enabled: { type: Boolean, default: false },
        text: { type: String, trim: true, maxlength: 180, default: "" },
        url: { type: String, trim: true, maxlength: 500, default: "" }
    },
    // Homepage hero carousel. Empty means the storefront builds slides from published product photos.
    heroSlides: {
        type: [new mongoose.Schema({
            imageUrl: { type: String, required: true, trim: true, maxlength: 500 },
            eyebrow: { type: String, trim: true, maxlength: 60, default: "" },
            title: { type: String, required: true, trim: true, maxlength: 80 },
            highlight: { type: String, trim: true, maxlength: 60, default: "" },
            text: { type: String, trim: true, maxlength: 220, default: "" },
            ctaLabel: { type: String, trim: true, maxlength: 40, default: "" },
            ctaUrl: { type: String, trim: true, maxlength: 500, default: "" }
        }, { _id: false })],
        default: []
    },
    // One image on every product page. Empty means nothing is shown there.
    productPoster: {
        type: new mongoose.Schema({
            imageUrl: { type: String, required: true, maxlength: 500 },
            width: { type: Number, required: true },
            height: { type: Number, required: true }
        }, { _id: false }),
        default: null
    },
    upcomingCategories: {
        type: [{ type: String, trim: true, maxlength: 60 }],
        default: ["Lungis", "Kurtis", "Other women's ethnic wear"]
    }
}, { timestamps: true, minimize: false });

const storefrontSettingsModel = mongoose.models.storefrontSettings ||
    mongoose.model("storefrontSettings", settingsSchema);

export default storefrontSettingsModel;
