import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { getDashboard } from "../controllers/dashboardController.js";
import { adminListSubscribers, adminUpdateSubscriber } from "../controllers/newsletterController.js";

const adminRouter = express.Router();

adminRouter.use(adminAuth);
adminRouter.get("/dashboard", getDashboard);
adminRouter.get("/subscribers", adminListSubscribers);
adminRouter.patch("/subscribers/:id", adminUpdateSubscriber);

export default adminRouter;
