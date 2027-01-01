import productModel from "../models/productModel.js";
import { PRODUCT_TYPES } from "../config/catalogueTaxonomy.js";
import { askGemini, buildAutofillRequest, cleanAutofill, isAutofillConfigured } from "../utils/productAutofill.js";
import { collectSuggestions, collectSuppliers } from "../utils/productSuggestions.js";

// Enough recent products to learn from without reading a large catalogue on every visit.
const earlierProducts = () => productModel.find({ status: { $ne: "archived" } })
    .select("category subCategory collections details declarations")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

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
            aiAvailable: isAutofillConfigured()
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
        if (!isAutofillConfigured()) {
            return res.status(503).json({ success: false, message: "AI autofill is not set up yet. Add GEMINI_API_KEY in the server settings." });
        }
        const productType = PRODUCT_TYPES.includes(req.body.productType) ? req.body.productType : "other";
        const photos = files.slice(0, files.length - labelCount);
        const labels = files.slice(files.length - labelCount);
        const [answer, products] = await Promise.all([
            askGemini(buildAutofillRequest({ photos, labels, productType })),
            earlierProducts()
        ]);
        // Used only to match spellings: shown to the model, past colours made it pick one that was not in the photo.
        const known = collectSuggestions(products);
        return res.json({ success: true, draft: cleanAutofill(answer, { hasLabel: labels.length > 0, known }) });
    } catch (error) {
        return respondError(res, error);
    }
};
