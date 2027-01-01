import orderModel from "../models/orderModel.js";

// Both numbers are counted, never typed in: a made-up "483 viewing now" is false urgency, which the law forbids.
const DAY_MS = 24 * 60 * 60 * 1000;
export const BOUGHT_WINDOWS = Object.freeze({ "24h": DAY_MS, "7d": 7 * DAY_MS, "30d": 30 * DAY_MS });

// Fields an older admin form did not send keep their stored value.
export const liveBadgeFields = (payload, existing = {}) => ({
    showViewing: payload.showViewing ?? existing.showViewing === true,
    boughtWindow: payload.boughtWindow ?? existing.boughtWindow ?? ""
});

// Kept in memory: the number only matters for the next minute. The page reports itself every 45 seconds.
export const createViewerTracker = ({ clock = Date.now, ttl = 100 * 1000, perClient = 10, maxProducts = 2000 } = {}) => {
    const products = new Map();
    return {
        seen(productId, viewerId, client) {
            const now = clock();
            const viewers = products.get(productId) || new Map();
            for (const [id, viewer] of viewers) if (viewer.until <= now) viewers.delete(id);
            // One connection adds at most a few viewers, so nobody can push the number up.
            const fromClient = [...viewers.values()].filter(viewer => viewer.client === client).length;
            if (viewers.has(viewerId) || fromClient < perClient) viewers.set(viewerId, { client, until: now + ttl });
            products.delete(productId);
            products.set(productId, viewers);
            if (products.size > maxProducts) products.delete(products.keys().next().value);
            return viewers.size;
        }
    };
};

const BOUGHT_CACHE_MS = 60 * 1000;
const bought = new Map();
export const forgetBoughtCounts = () => bought.clear();

// Pieces in real, confirmed orders: not cancelled, returned, unpaid or made with Razorpay's test keys.
export const boughtCount = async (productId, window) => {
    const key = `${productId}:${window}`;
    const now = Date.now();
    const cached = bought.get(key);
    if (cached && cached.until > now) return cached.count;
    const [row] = await orderModel.aggregate([
        { $match: {
            "items.productId": productId,
            date: { $gte: now - BOUGHT_WINDOWS[window] },
            status: { $nin: ["Cancelled", "Returned"] },
            paymentStatus: { $in: ["cod_pending", "paid"] },
            testPayment: { $ne: true },
            razorpayMode: { $ne: "test" }
        } },
        { $unwind: "$items" },
        { $match: { "items.productId": productId } },
        { $group: { _id: null, count: { $sum: "$items.quantity" } } }
    ]);
    const count = row?.count || 0;
    bought.set(key, { count, until: now + BOUGHT_CACHE_MS });
    return count;
};
