import mongoose from "mongoose";

// A code the customer types for an extra discount. How often it was used is worked out from the orders themselves.
const couponSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true, match: /^[A-Z0-9]{3,20}$/, immutable: true },
    // Who it was made for; only the admin sees it.
    note: { type: String, maxlength: 80, default: "" },
    active: { type: Boolean, default: true },
    // Offered to every shopper in the cart; otherwise it works only for people who were given the code.
    listed: { type: Boolean, default: false },
    discountType: { type: String, enum: ["percent", "flat"], required: true },
    discountValue: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    maxDiscountPaise: { type: Number, min: 100, default: null },
    minOrderPaise: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    usageLimit: { type: Number, min: 1, default: null },
    perCustomerLimit: { type: Number, min: 1, default: 1 },
    firstOrderOnly: { type: Boolean, default: false },
    allowWithSale: { type: Boolean, default: true },
    // Raised by every order that uses the code, so two orders can never both take the last use.
    claims: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.models.coupon || mongoose.model("coupon", couponSchema);
