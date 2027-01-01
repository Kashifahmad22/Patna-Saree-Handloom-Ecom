import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import upload from "../middleware/multer.js";
import {
    getAdminStorefrontSettings,
    getPublicStorefrontSettings,
    removeProductPoster,
    setProductPoster,
    updateStorefrontSettings
} from "../controllers/storefrontSettingsController.js";

const storefrontSettingsRouter = express.Router();

storefrontSettingsRouter.get("/public", getPublicStorefrontSettings);
storefrontSettingsRouter.get("/admin", adminAuth, getAdminStorefrontSettings);
storefrontSettingsRouter.put("/admin", adminAuth, updateStorefrontSettings);
storefrontSettingsRouter.put("/admin/poster", adminAuth, upload.single("images"), setProductPoster);
storefrontSettingsRouter.delete("/admin/poster", adminAuth, removeProductPoster);

export default storefrontSettingsRouter;
