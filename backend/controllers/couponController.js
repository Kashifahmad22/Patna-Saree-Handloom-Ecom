import mongoose from "mongoose";
import couponModel from "../models/couponModel.js";
import orderModel from "../models/orderModel.js";
import { checkCoupon, countedOrders, parseCoupon, publicOffers } from "../utils/coupons.js";
import { calculateSubtotalPaise } from "../utils/orderValidation.js";
import { buildOrderItems } from "./orderController.js";

const fail = (message, status) => Object.assign(new Error(message), { status });
const serialize = coupon => {
    const { claims, __v, ...data } = coupon.toObject ? coupon.toObject() : coupon;
    return data;
};

const handle = (label, action) => async (req, res) => {
    try {
        return res.json({ success: true, ...await action(req) });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message, ...(error.code ? { code: error.code } : {}) });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "This code already exists. Choose another one." });
        console.error(label, { name: typeof error?.name === "string" ? error.name : "Error" });
        return res.status(500).json({ success: false, message: "Coupons are not available right now. Please try again." });
    }
};

const findCoupon = async id => {
    const coupon = mongoose.Types.ObjectId.isValid(id) ? await couponModel.findById(id) : null;
    if (!coupon) throw fail("Coupon not found.", 404);
    return coupon;
};

export const listCoupons = handle("Coupon list failed:", async () => {
    const coupons = await couponModel.find().sort({ createdAt: -1 }).limit(200).lean();
    const totals = await orderModel.aggregate([
        { $match: { couponId: { $in: coupons.map(coupon => coupon._id) }, ...countedOrders } },
        { $group: { _id: "$couponId", uses: { $sum: 1 }, discountPaise: { $sum: "$couponDiscountPaise" }, salesPaise: { $sum: "$totalPaise" } } }
    ]);
    const byId = new Map(totals.map(({ _id, ...rest }) => [String(_id), rest]));
    return {
        coupons: coupons.map(coupon => ({ ...serialize(coupon), uses: 0, discountPaise: 0, salesPaise: 0, ...byId.get(String(coupon._id)) }))
    };
});

export const createCoupon = handle("Coupon creation failed:", async req => ({ coupon: serialize(await couponModel.create(parseCoupon(req.body))) }));

// Orders keep the discount they were given, so changing a coupon only affects later orders.
export const updateCoupon = handle("Coupon update failed:", async req => {
    const coupon = await findCoupon(req.params.id);
    const { code, ...values } = parseCoupon({ ...req.body, code: coupon.code });
    Object.assign(coupon, values);
    await coupon.save();
    return { coupon: serialize(coupon) };
});

export const setCouponActive = handle("Coupon switch failed:", async req => {
    if (typeof req.body?.active !== "boolean") throw fail("Choose on or off.", 400);
    const coupon = await findCoupon(req.params.id);
    coupon.active = req.body.active;
    await coupon.save();
    return { coupon: serialize(coupon) };
});

export const deleteCoupon = handle("Coupon deletion failed:", async req => {
    const coupon = await findCoupon(req.params.id);
    if (await orderModel.exists({ couponId: coupon._id })) throw fail("Customers have used this coupon, so it stays in your records. Turn it off instead.", 409);
    await coupon.deleteOne();
    return {};
});

export const listOffers = handle("Coupon offers failed:", async () => ({ offers: await publicOffers() }));

// For the cart, where the shopper may not be signed in. Limits for each customer are then checked at checkout.
export const applyCoupon = handle("Coupon check failed:", async req => {
    const items = await buildOrderItems(req.body?.items, null);
    return { coupon: await checkCoupon({ code: req.body?.couponCode, items, subtotalPaise: calculateSubtotalPaise(items), userId: req.auth?.userId }) };
});
