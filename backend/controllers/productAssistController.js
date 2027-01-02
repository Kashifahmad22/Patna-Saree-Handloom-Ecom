import productModel from "../models/productModel.js";
import { PRODUCT_TYPES } from "../config/catalogueTaxonomy.js";
import { isGeminiConfigured } from "../utils/gemini.js";
import { askGemini, buildAutofillRequest, cleanAutofill, cleanFacts } from "../utils/productAutofill.js";
import { collectSuggestions, collectSuppliers } from "../utils/productSuggestions.js";
import { SCENES, SETS, buildStudioRequest, drawStudioPhoto } from "../utils/studioPhotos.js";

// Enough recent products to learn from without reading a large catalogue on every visit.
const earlierProducts = () => productModel.find({ status: { $ne: "archived" } })
    .select("category subCategory collections details declarations")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

const NOT_SET_UP = "Google AI is not set up yet. Add GEMINI_API_KEY in the server settings.";
const typeOf = body => (PRODUCT_TYPES.includes(body.productType) ? body.productType : "other");

const respondError = (res, error) => {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error("Product assistance failed:", { name: error.name });
    return res.status(500).json({ success: false, message: "Something went wrong. Fill in the form by hand, or try again." });
};

export const formSuggestions = async (req, res) => {
    try {
        const products = await earlierProducts();
        return res.json({
            success: true,
            suggestions: collectSuggestions(products),
            suppliers: collectSuppliers(products),
            aiAvailable: isGeminiConfigured()
        });
    } catch (error) {
        return respondError(res, error);
    }
};

// Files arrive as product photos first, then `labelCount` label photos. Nothing is stored.
export const autofillProduct = async (req, res) => {
    try {
        const files = req.files || [];
        const labelCount = Number(req.body.labelCount || 0);
        if (!Number.isInteger(labelCount) || labelCount < 0 || files.length - labelCount < 1) {
            return res.status(400).json({ success: false, message: "Add at least one product photo first." });
        }
        if (!isGeminiConfigured()) {
            return res.status(503).json({ success: false, message: NOT_SET_UP });
        }
        const facts = cleanFacts(req.body.facts);
        const photos = files.slice(0, files.length - labelCount);
        const labels = files.slice(files.length - labelCount);
        const [answer, products] = await Promise.all([
            askGemini(buildAutofillRequest({ photos, labels, productType: typeOf(req.body), facts })),
            earlierProducts()
        ]);
        // Used only to match spellings: shown to the model, past colours made it pick one that was not in the photo.
        const known = collectSuggestions(products);
        return res.json({ success: true, draft: cleanAutofill(answer, { hasLabel: labels.length > 0, known, facts }) });
    } catch (error) {
        return respondError(res, error);
    }
};

// One finished picture per request, so that one failure never costs the others. The admin panel keeps the result
// with the product's other new photos; nothing is stored here.
export const makeStudioPhoto = async (req, res) => {
    try {
        const photos = req.files || [];
        const { scene, set = "haveli", note = "" } = req.body;
        if (photos.length === 0) return res.status(400).json({ success: false, message: "Add at least one photo of the product first." });
        if (!Object.hasOwn(SCENES, String(scene))) return res.status(400).json({ success: false, message: "Choose which picture to make." });
        if (!Object.hasOwn(SETS, String(set))) return res.status(400).json({ success: false, message: "Choose a background from the list." });
        if (typeof note !== "string" || note.length > 300) return res.status(400).json({ success: false, message: "Keep the correction under 300 letters." });
        if (!isGeminiConfigured()) return res.status(503).json({ success: false, message: NOT_SET_UP });
        const picture = await drawStudioPhoto(await buildStudioRequest({ photos, scene, set, productType: typeOf(req.body), note: note.replace(/\s+/g, " ").trim() }));
        return res.set("Cache-Control", "no-store").type(picture.mimetype).send(picture.buffer);
    } catch (error) {
        return respondError(res, error);
    }
};
