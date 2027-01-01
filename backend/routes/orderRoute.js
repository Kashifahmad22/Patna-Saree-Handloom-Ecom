import express from "express";
import {
    allOrders,
    collectCod,
    orderNotifications,
    paymentUnavailable,
    placeOrder,
    quoteOrder,
    retryNotification,
    resolvePaymentReview,
    updateShipping,
    updateStatus,
    userOrders
} from "../controllers/orderController.js";
import {
    createRazorpayOrder,
    razorpayWebhook,
    retryRazorpayOrder,
    verifyRazorpayPayment
} from "../controllers/razorpayController.js";
import adminAuth from "../middleware/adminAuth.js";
import { closeTestPayment, initiateRefund, syncRefunds } from "../controllers/refundController.js";
import {
    listAnomalies,
    paymentReviewDetail,
    reconciliationHistory,
    setAnomalyStatus
} from "../controllers/anomalyController.js";
import { cancelOrder, declineCancellation, requestReturn } from "../controllers/orderRequestController.js";
import { recordCodRefund } from "../controllers/codRefundController.js";
import { reconcileNow, reconcileScheduled } from "../controllers/reconciliationController.js";
import authUser from "../middleware/auth.js";
import { couponLimiter } from "../middleware/rateLimiters.js";

const orderRouter = express.Router();

orderRouter.post("/list", adminAuth, allOrders);
orderRouter.post("/status", adminAuth, updateStatus);
orderRouter.post("/shipping", adminAuth, updateShipping);
orderRouter.post("/cod-collected", adminAuth, collectCod);
orderRouter.post("/payment-review", adminAuth, resolvePaymentReview);
orderRouter.post("/refund", adminAuth, initiateRefund);
orderRouter.post("/refund/sync", adminAuth, syncRefunds);
orderRouter.post("/refund/close-test", adminAuth, closeTestPayment);
orderRouter.post("/refund/cod", adminAuth, recordCodRefund);
orderRouter.post("/cancellation/decline", adminAuth, declineCancellation);
orderRouter.post("/reconcile", adminAuth, reconcileNow);
orderRouter.post("/reconcile/history", adminAuth, reconciliationHistory);
orderRouter.post("/payment-review/detail", adminAuth, paymentReviewDetail);
orderRouter.post("/anomalies", adminAuth, listAnomalies);
orderRouter.post("/anomalies/status", adminAuth, setAnomalyStatus);
// Authenticated by the x-reconcile-token header instead of an admin session; disabled until the token env var is set.
orderRouter.post("/reconcile/scheduled", reconcileScheduled);
orderRouter.post("/notifications", adminAuth, orderNotifications);
orderRouter.post("/notifications/retry", adminAuth, retryNotification);
orderRouter.post("/place", authUser, couponLimiter, placeOrder);
orderRouter.post("/quote", authUser, couponLimiter, quoteOrder);
orderRouter.post("/userorders", authUser, userOrders);
orderRouter.post("/cancel", authUser, cancelOrder);
orderRouter.post("/return", authUser, requestReturn);

orderRouter.post("/stripe", paymentUnavailable);
orderRouter.post("/razorpay/webhook", razorpayWebhook);
orderRouter.post("/razorpay", authUser, couponLimiter, createRazorpayOrder);
orderRouter.post("/razorpay/retry", authUser, retryRazorpayOrder);
orderRouter.post("/verifyStripe", paymentUnavailable);
orderRouter.post("/verifyRazorpay", authUser, verifyRazorpayPayment);

export default orderRouter;
