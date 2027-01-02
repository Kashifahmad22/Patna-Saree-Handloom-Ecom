import express from "express";
import {
    addProduct,
    adjustStock,
    adminSingleProduct,
    listAdminCategories,
    listCatalogueFacets,
    listAdminProducts,
    listProducts,
    singleProduct,
    updateProduct,
    updateProductStatus
} from "../controllers/productController.js";
import { autofillProduct, formSuggestions, makeStudioPhoto } from "../controllers/productAssistController.js";
import upload, { autofillUpload } from "../middleware/multer.js";
import { productLive } from "../controllers/liveBadgeController.js";
import { createAutofillLimiter, createStudioLimiter } from "../middleware/rateLimiters.js";
import adminAuth from "../middleware/adminAuth.js";

const productRouter = express.Router();

productRouter.get("/list", listProducts);
productRouter.get("/facets", listCatalogueFacets);
productRouter.get("/admin/list", adminAuth, listAdminProducts);
productRouter.get("/admin/categories", adminAuth, listAdminCategories);
productRouter.get("/admin/form-suggestions", adminAuth, formSuggestions);
productRouter.get("/admin/:productId", adminAuth, adminSingleProduct);
productRouter.get("/:productId", singleProduct);
productRouter.post("/:productId/live", productLive);
productRouter.post("/add", adminAuth, upload.array("images", 12), addProduct);
productRouter.post("/autofill", adminAuth, createAutofillLimiter(), autofillUpload.array("images", 15), autofillProduct);
productRouter.post("/studio-photo", adminAuth, createStudioLimiter(), autofillUpload.array("images", 8), makeStudioPhoto);
productRouter.put("/:productId", adminAuth, upload.array("images", 12), updateProduct);
productRouter.patch("/:productId/status", adminAuth, updateProductStatus);
productRouter.patch("/:productId/variants/:variantId/stock", adminAuth, adjustStock);

export default productRouter;
