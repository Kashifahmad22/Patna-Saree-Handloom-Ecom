import mongoose from "mongoose";

// A store-wide sale. It is live only between its own dates, so prices change and return by themselves.
const saleSchema = new mongoose.Schema({
    name: { type: String, required: true, maxlength: 40 },
    discountType: { type: String, enum: ["percent", "flat"], required: true },
    // A whole percentage, or whole rupees off each item.
    discountValue: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true }
}, { timestamps: true });

saleSchema.index({ endsAt: 1, startsAt: 1 });

export default mongoose.models.sale || mongoose.model("sale", saleSchema);
