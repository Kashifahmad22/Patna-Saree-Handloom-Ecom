import express from "express";
import { rateLimit } from "express-rate-limit";
import { clientKey } from "../middleware/rateLimiters.js";
import { subscribe, unsubscribe } from "../controllers/newsletterController.js";

const newsletterRouter = express.Router();

const subscribeLimiter = rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: clientKey,
    windowMs: 60 * 60 * 1000,
    limit: 10,
    message: { success: false, message: "Too many sign-up attempts. Please try again later." }
});

const unsubscribeLimiter = rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: clientKey,
    windowMs: 15 * 60 * 1000,
    limit: 60,
    message: { success: false, message: "Too many attempts. Please try again later." }
});

newsletterRouter.post("/unsubscribe", unsubscribeLimiter, unsubscribe);
newsletterRouter.post("/subscribe", subscribeLimiter, subscribe);

export default newsletterRouter;
