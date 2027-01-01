import productModel from "../models/productModel.js";
import { clientKey } from "../middleware/rateLimiters.js";
import { isValidObjectId } from "../utils/catalogueValidation.js";
import { BOUGHT_WINDOWS, boughtCount, createViewerTracker } from "../utils/liveBadges.js";

const viewers = createViewerTracker();

// An open product page reports itself here and gets back the numbers the admin switched on.
export const productLive = async (req, res) => {
    const { viewerId } = req.body || {};
    if (!isValidObjectId(req.params.productId) || typeof viewerId !== "string" || !/^[\w-]{8,40}$/.test(viewerId)) {
        return res.status(400).json({ success: false, message: "Invalid request." });
    }
    try {
        const product = await productModel.findOne({ _id: req.params.productId, status: "published" }).select("showViewing boughtWindow").lean();
        if (!product) return res.status(404).json({ success: false, message: "Product not found." });
        const id = String(product._id);
        const window = Object.hasOwn(BOUGHT_WINDOWS, product.boughtWindow || "") ? product.boughtWindow : "";
        return res.json({
            success: true,
            viewing: product.showViewing ? viewers.seen(id, viewerId, clientKey(req)) : null,
            bought: window ? { count: await boughtCount(id, window), window } : null
        });
    } catch (error) {
        console.error("Live badge failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "Not available right now." });
    }
};
