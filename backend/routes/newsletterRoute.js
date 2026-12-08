import express from "express";
import rateLimit from "express-rate-limit";
import { clientKey } from "../middleware/rateLimiters.js";
import { subscribe } from "../controllers/newsletterController.js";

const newsletterRouter = express.Router();

const subscribeLimiter = rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: clientKey,
    windowMs: 60 * 60 * 1000,
    limit: 10,
    message: { success: false, message: "Too many sign-up attempts. Please try again later." }
});

newsletterRouter.post("/subscribe", subscribeLimiter, subscribe);

export default newsletterRouter;
