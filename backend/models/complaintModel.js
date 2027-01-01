import mongoose from "mongoose";
import { COMPLAINT_STATUSES, COMPLAINT_TOPICS } from "../utils/complaints.js";

const complaintSchema = new mongoose.Schema({
    ticket: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 254 },
    phone: { type: String, default: "", maxlength: 15 },
    orderReference: { type: String, default: "", maxlength: 40 },
    topic: { type: String, enum: Object.keys(COMPLAINT_TOPICS), required: true },
    message: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: COMPLAINT_STATUSES, default: "received" },
    // Whether the customer's emailed copy was handed to the mail server.
    copyEmailed: { type: Boolean, default: false },
    history: {
        type: [new mongoose.Schema({
            status: { type: String, enum: COMPLAINT_STATUSES, required: true },
            reply: { type: String, default: "", maxlength: 2000 },
            at: { type: Date, default: Date.now }
        }, { _id: false })],
        default: []
    }
}, { timestamps: true });

complaintSchema.index({ status: 1, createdAt: 1 });

export default mongoose.models.complaint || mongoose.model("complaint", complaintSchema);
