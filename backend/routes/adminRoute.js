import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { getDashboard } from "../controllers/dashboardController.js";
import { adminListComplaints, adminUpdateComplaint } from "../controllers/complaintController.js";
import { createCoupon, deleteCoupon, listCoupons, setCouponActive, updateCoupon } from "../controllers/couponController.js";
import { createSale, deleteSale, endSale, listSales, updateSale } from "../controllers/saleController.js";
import { adminListSubscribers, adminUpdateSubscriber } from "../controllers/newsletterController.js";

const adminRouter = express.Router();

adminRouter.use(adminAuth);
adminRouter.get("/dashboard", getDashboard);
adminRouter.get("/complaints", adminListComplaints);
adminRouter.patch("/complaints/:id", adminUpdateComplaint);
adminRouter.get("/subscribers", adminListSubscribers);
adminRouter.patch("/subscribers/:id", adminUpdateSubscriber);
adminRouter.get("/sales", listSales);
adminRouter.post("/sales", createSale);
adminRouter.put("/sales/:id", updateSale);
adminRouter.post("/sales/:id/end", endSale);
adminRouter.delete("/sales/:id", deleteSale);
adminRouter.get("/coupons", listCoupons);
adminRouter.post("/coupons", createCoupon);
adminRouter.put("/coupons/:id", updateCoupon);
adminRouter.patch("/coupons/:id", setCouponActive);
adminRouter.delete("/coupons/:id", deleteCoupon);

export default adminRouter;
