import mongoose from "mongoose";

// Newsletter sign-ups from the storefront footer. Consent time is recorded so the store can show when and
// where each address opted in; unsubscribed addresses are kept (not deleted) so they are never re-added silently.
const subscriberSchema = new mongoose.Schema({
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    status: { type: String, enum: ["subscribed", "unsubscribed"], default: "subscribed" },
    source: { type: String, trim: true, maxlength: 40, default: "footer" },
    consentAt: { type: Date, default: Date.now }
}, { timestamps: true });

subscriberSchema.index({ email: 1 }, { unique: true });
subscriberSchema.index({ status: 1, createdAt: -1 });

const subscriberModel = mongoose.models.subscriber || mongoose.model("subscriber", subscriberSchema);

export default subscriberModel;
