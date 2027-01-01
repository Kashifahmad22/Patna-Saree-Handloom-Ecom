import express from "express";
import { applyCoupon, listOffers } from "../controllers/couponController.js";
import authUser from "../middleware/auth.js";
import { couponLimiter } from "../middleware/rateLimiters.js";

const couponRouter = express.Router();

couponRouter.get("/offers", listOffers);
couponRouter.post("/check", (req, res, next) => req.headers.token ? authUser(req, res, next) : next(), couponLimiter, applyCoupon);

export default couponRouter;
