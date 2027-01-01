import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import productVariantModel from "../models/productVariantModel.js";
import complaintModel from "../models/complaintModel.js";
import reviewModel from "../models/reviewModel.js";
import userModel from "../models/userModel.js";
import subscriberModel from "../models/subscriberModel.js";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { readEmailConfig } from "../utils/notifications/emailProvider.js";
import { isRazorpayLive } from "../utils/razorpayConfig.js";
import { REFUND_DUE_FILTER } from "../utils/refunds.js";

const DAY = 24 * 60 * 60 * 1000;
const OPEN_FULFILMENT = ["Order Placed", "Processing", "Packing", "Packed"];
const IN_TRANSIT = ["Shipped", "Out for delivery", "Delivery Failed"];

// An order counts as a sale when it is not cancelled or returned and is either cash on delivery or a confirmed online payment.
// Prepaid orders that are still pending, failed or expired never became sales.
export const SALE_MATCH = {
    status: { $nin: ["Cancelled", "Returned"] },
    paymentStatus: { $in: ["cod_pending", "authorized", "paid", "refunded"] }
};

const IST_OFFSET = 330 * 60 * 1000;
const istDayKey = ms => new Date(ms + IST_OFFSET).toISOString().slice(0, 10);

// Fills every day in the range so the chart has no gaps, keyed by India Standard Time calendar date.
export const buildDailySeries = (rows, sinceMs, days, now = Date.now()) => {
    const byDay = new Map(rows.map(row => [row._id, row]));
    const series = [];
    const startKey = istDayKey(sinceMs);
    for (let index = 0; index <= days; index += 1) {
        const key = istDayKey(sinceMs + index * DAY);
        if (key < startKey || key > istDayKey(now) || series.some(entry => entry.date === key)) continue;
        const row = byDay.get(key);
        series.push({ date: key, revenuePaise: row?.revenuePaise || 0, orders: row?.orders || 0 });
    }
    return series;
};

const percentChange = (current, previous) =>
    previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;

export const readinessChecklist = ({ settings, publishedProducts, razorpayReady, emailReady }) => {
    const policies = settings?.policies || {};
    const support = settings?.support || {};
    const legal = settings?.legal || {};
    return [
        { key: "products", label: "Publish at least 8 products", done: publishedProducts >= 8, link: "/products" },
        { key: "shipping-policy", label: "Publish a shipping policy", done: Boolean(policies.shipping?.trim()), link: "/settings#policies" },
        { key: "returns-policy", label: "Publish a returns & refund policy", done: Boolean(policies.returns?.trim()), link: "/settings#policies" },
        { key: "privacy-terms", label: "Publish privacy policy and terms", done: Boolean(policies.privacy?.trim() && policies.terms?.trim()), link: "/settings#policies" },
        { key: "support", label: "Add a support phone or WhatsApp number", done: Boolean(support.phone || support.whatsapp), link: "/settings#support" },
        { key: "support-email", label: "Add a support email", done: Boolean(support.email), link: "/settings#support" },
        { key: "legal", label: "Add registered address and GSTIN", done: Boolean(legal.registeredAddress && legal.gstin), link: "/settings#legal" },
        { key: "grievance", label: "Name a grievance officer", done: Boolean(legal.grievanceOfficer?.name && (legal.grievanceOfficer.phone || legal.grievanceOfficer.email)), link: "/settings#legal" },
        { key: "hero", label: "Upload homepage banner slides", done: (settings?.heroSlides || []).length > 0, link: "/settings#hero" },
        { key: "payments", label: "Take real online payments (Razorpay live mode)", done: razorpayReady, link: null },
        { key: "email", label: "Send order and password emails (SMTP settings on the server)", done: emailReady, link: null }
    ];
};

export const getDashboard = async (req, res) => {
    try {
        const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
        const now = Date.now();
        const since = now - days * DAY;
        const previousSince = since - days * DAY;

        const [
            current, previous, daily, statusRows, topProducts, recentOrders,
            productCounts, lowStock, outOfStock, pendingReviews, paymentReviews, cancellationRequests, refundsDue, openComplaints,
            customers, subscribers, settings
        ] = await Promise.all([
            orderModel.aggregate([
                { $match: { ...SALE_MATCH, date: { $gte: since } } },
                { $group: { _id: null, revenuePaise: { $sum: { $subtract: [{ $ifNull: ["$totalPaise", 0] }, { $ifNull: ["$refundedPaise", 0] }] } }, orders: { $sum: 1 }, units: { $sum: { $sum: "$items.quantity" } }, customers: { $addToSet: "$userId" } } }
            ]),
            orderModel.aggregate([
                { $match: { ...SALE_MATCH, date: { $gte: previousSince, $lt: since } } },
                { $group: { _id: null, revenuePaise: { $sum: { $subtract: [{ $ifNull: ["$totalPaise", 0] }, { $ifNull: ["$refundedPaise", 0] }] } }, orders: { $sum: 1 } } }
            ]),
            orderModel.aggregate([
                { $match: { ...SALE_MATCH, date: { $gte: since } } },
                { $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$date" }, timezone: "Asia/Kolkata" } },
                    revenuePaise: { $sum: { $subtract: [{ $ifNull: ["$totalPaise", 0] }, { $ifNull: ["$refundedPaise", 0] }] } },
                    orders: { $sum: 1 }
                } }
            ]),
            orderModel.aggregate([
                { $match: { date: { $gte: since } } },
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            orderModel.aggregate([
                { $match: { ...SALE_MATCH, date: { $gte: since } } },
                { $unwind: "$items" },
                { $group: {
                    _id: "$items.productId",
                    name: { $first: "$items.name" },
                    image: { $first: { $arrayElemAt: ["$items.image", 0] } },
                    units: { $sum: "$items.quantity" },
                    revenuePaise: { $sum: { $multiply: [{ $ifNull: ["$items.unitPricePaise", 0] }, "$items.quantity"] } }
                } },
                { $sort: { units: -1, revenuePaise: -1 } },
                { $limit: 5 }
            ]),
            orderModel.find({}).sort({ date: -1 }).limit(6)
                .select("items.name items.quantity totalPaise amount status paymentStatus paymentMethod codAdvancePaise date address.firstName address.lastName")
                .lean(),
            productModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            productVariantModel.aggregate([
                { $match: { active: true } },
                { $addFields: { available: { $subtract: ["$stockOnHand", { $ifNull: ["$reserved", 0] }] } } },
                { $match: { $expr: { $and: [{ $gt: ["$available", 0] }, { $lte: ["$available", { $ifNull: ["$lowStockThreshold", 2] }] }] } } },
                { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "product" } },
                { $unwind: "$product" },
                { $match: { "product.status": "published" } },
                { $sort: { available: 1 } },
                { $limit: 8 },
                { $project: { sku: 1, available: 1, productId: 1, name: "$product.name", image: { $arrayElemAt: ["$product.images.url", 0] } } }
            ]),
            productVariantModel.aggregate([
                { $match: { active: true } },
                { $group: { _id: "$productId", available: { $sum: { $max: [0, { $subtract: ["$stockOnHand", { $ifNull: ["$reserved", 0] }] }] } } } },
                { $match: { available: { $lte: 0 } } },
                { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "product" } },
                { $unwind: "$product" },
                { $match: { "product.status": "published" } },
                { $count: "count" }
            ]),
            reviewModel.countDocuments({ status: { $in: ["pending", "flagged"] } }),
            orderModel.countDocuments({ paymentReviewRequired: true }),
            orderModel.countDocuments({ "cancellationRequest.status": "open" }),
            orderModel.countDocuments(REFUND_DUE_FILTER),
            complaintModel.countDocuments({ status: { $ne: "resolved" } }),
            userModel.estimatedDocumentCount(),
            subscriberModel.countDocuments({ status: "subscribed" }),
            storefrontSettingsModel.findOne({ key: "primary" }).lean()
        ]);

        const totals = current[0] || { revenuePaise: 0, orders: 0, units: 0, customers: [] };
        const prior = previous[0] || { revenuePaise: 0, orders: 0 };
        const statusCounts = Object.fromEntries(statusRows.map(row => [row._id, row.count]));
        const products = Object.fromEntries(productCounts.map(row => [row._id, row.count]));
        const averageOrderPaise = totals.orders ? Math.round(totals.revenuePaise / totals.orders) : 0;
        const priorAverage = prior.orders ? Math.round(prior.revenuePaise / prior.orders) : 0;

        return res.json({
            success: true,
            rangeDays: days,
            kpis: {
                revenuePaise: totals.revenuePaise,
                revenueChange: percentChange(totals.revenuePaise, prior.revenuePaise),
                orders: totals.orders,
                ordersChange: percentChange(totals.orders, prior.orders),
                averageOrderPaise,
                averageOrderChange: percentChange(averageOrderPaise, priorAverage),
                unitsSold: totals.units,
                buyers: totals.customers.length,
                registeredCustomers: customers,
                subscribers
            },
            series: buildDailySeries(daily, since, days, now),
            statusCounts,
            actions: {
                toFulfil: OPEN_FULFILMENT.reduce((sum, status) => sum + (statusCounts[status] || 0), 0),
                inTransit: IN_TRANSIT.reduce((sum, status) => sum + (statusCounts[status] || 0), 0),
                returnRequests: statusCounts["Return Requested"] || 0,
                cancellationRequests,
                refundsDue,
                openComplaints,
                pendingReviews,
                paymentReviews,
                lowStock: lowStock.length,
                outOfStock: outOfStock[0]?.count || 0
            },
            products: {
                published: products.published || 0,
                draft: products.draft || 0,
                archived: products.archived || 0
            },
            topProducts: topProducts.map(row => ({
                productId: row._id, name: row.name || "Product", image: row.image || "", units: row.units, revenuePaise: row.revenuePaise
            })),
            lowStock: lowStock.map(row => ({
                productId: String(row.productId), sku: row.sku, name: row.name, image: row.image || "", available: row.available
            })),
            recentOrders: recentOrders.map(order => ({
                _id: String(order._id),
                customer: [order.address?.firstName, order.address?.lastName].filter(Boolean).join(" ") || "Customer",
                items: (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0),
                firstItem: order.items?.[0]?.name || "",
                totalPaise: Number.isSafeInteger(order.totalPaise) ? order.totalPaise : Math.round((order.amount || 0) * 100),
                status: order.status,
                paymentStatus: order.paymentStatus,
                paymentMethod: order.paymentMethod,
                codAdvancePaise: order.codAdvancePaise || 0,
                date: order.date
            })),
            readiness: readinessChecklist({
                settings, publishedProducts: products.published || 0, razorpayReady: isRazorpayLive(),
                emailReady: readEmailConfig() !== null
            })
        });
    } catch (error) {
        console.error("dashboard error:", { name: error?.name || "Error", message: error?.message });
        return res.status(500).json({ success: false, message: "Unable to load the dashboard." });
    }
};
