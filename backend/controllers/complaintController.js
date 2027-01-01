import mongoose from "mongoose";
import complaintModel from "../models/complaintModel.js";
import {
    COMPLAINT_STATUSES, COMPLAINT_TOPICS, buildComplaintEmail, complaintDeadlines, createTicket, overdueState, toPublicComplaint
} from "../utils/complaints.js";
import { emailProvider, loadSettings } from "../utils/notifications/index.js";
import { defaultStorefrontSettings } from "../utils/storefrontSettings.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const reject = (res, status, message) => res.status(status).json({ success: false, message });
const fail = (res, error) => {
    console.error("Complaint request failed:", { name: error?.name || "Error" });
    return reject(res, 500, "Something went wrong. Please try again, or contact us by phone.");
};
const line = value => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim() : "";
const paragraph = value => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim() : "";

// Returns whether the mail server took the message. A complaint is never lost because an email failed.
const sendMail = async (to, complaint, options = {}) => {
    try {
        if (!to || !emailProvider.isConfigured()) return false;
        const settings = await loadSettings();
        const brandName = settings.brandName || defaultStorefrontSettings.brand.publicName;
        await emailProvider.send({ to, ...buildComplaintEmail(complaint, { brandName, siteUrl: settings.siteUrl, ...options }) });
        return true;
    } catch (error) {
        console.error("Complaint email failed:", { name: error?.name || "Error", code: error?.code });
        return false;
    }
};

const parseComplaint = body => {
    const complaint = {
        name: line(body?.name),
        email: line(body?.email).toLowerCase(),
        phone: line(body?.phone).replace(/[\s-]/g, ""),
        orderReference: line(body?.orderReference).toUpperCase(),
        topic: typeof body?.topic === "string" ? body.topic : "",
        message: paragraph(body?.message)
    };
    if (!complaint.name || complaint.name.length > 120) return { error: "Enter your name." };
    if (!EMAIL.test(complaint.email) || complaint.email.length > 254) return { error: "Enter a valid email address." };
    if (complaint.phone && !/^(?:\+91)?[6-9]\d{9}$/.test(complaint.phone)) return { error: "Enter a valid Indian mobile number, or leave it blank." };
    if (complaint.orderReference && !/^[A-Z0-9-]{1,40}$/.test(complaint.orderReference)) return { error: "Enter the order number as shown in your order, or leave it blank." };
    if (!Object.hasOwn(COMPLAINT_TOPICS, complaint.topic)) return { error: "Choose what the complaint is about." };
    if (complaint.message.length < 10 || complaint.message.length > 2000) return { error: "Describe the problem in 10 to 2000 characters." };
    return { complaint };
};

// Public: no account needed.
export const createComplaint = async (req, res) => {
    try {
        const { complaint, error } = parseComplaint(req.body);
        if (error) return reject(res, 400, error);
        const saved = await complaintModel.create({ ...complaint, ticket: createTicket() });
        const emailed = await sendMail(saved.email, saved);
        if (emailed) await complaintModel.updateOne({ _id: saved._id }, { $set: { copyEmailed: true } }).catch(() => {});
        const settings = await loadSettings();
        // The store's alert must not hold up the customer.
        sendMail(settings.support?.email, saved, { forStore: true });
        return res.status(201).json({ success: true, emailed, complaint: toPublicComplaint(saved) });
    } catch (error) {
        return fail(res, error);
    }
};

// Public: the ticket and the email must both match, and a wrong pair says nothing about which was wrong.
export const trackComplaint = async (req, res) => {
    try {
        const ticket = line(req.body?.ticket).toUpperCase();
        const email = line(req.body?.email).toLowerCase();
        if (!ticket || ticket.length > 20 || !EMAIL.test(email)) return reject(res, 400, "Enter your ticket number and the email address you used.");
        const complaint = await complaintModel.findOne({ ticket, email }).lean();
        if (!complaint) return reject(res, 404, "We could not find a complaint with this ticket number and email address.");
        return res.json({ success: true, complaint: toPublicComplaint(complaint) });
    } catch (error) {
        return fail(res, error);
    }
};

const toAdminComplaint = complaint => ({
    ...toPublicComplaint(complaint),
    _id: String(complaint._id),
    name: complaint.name,
    email: complaint.email,
    phone: complaint.phone || "",
    copyEmailed: complaint.copyEmailed === true,
    acknowledgeBy: complaintDeadlines(complaint.createdAt).acknowledgeBy,
    overdue: overdueState(complaint)
});

// Oldest first: the oldest open complaint is the closest to its deadline.
export const adminListComplaints = async (req, res) => {
    try {
        const filter = COMPLAINT_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = 25;
        const [rows, total, counts] = await Promise.all([
            complaintModel.find(filter).sort({ createdAt: filter.status === "resolved" ? -1 : 1 }).skip((page - 1) * limit).limit(limit).lean(),
            complaintModel.countDocuments(filter),
            complaintModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        ]);
        return res.json({
            success: true,
            complaints: rows.map(row => toAdminComplaint(row)),
            counts: Object.fromEntries(counts.map(row => [row._id, row.count])),
            pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
        });
    } catch (error) {
        return fail(res, error);
    }
};

// Every change carries a reply, which is emailed to the customer and shown when they track the ticket.
export const adminUpdateComplaint = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) return reject(res, 404, "Complaint not found.");
        const { status } = req.body || {};
        const reply = paragraph(req.body?.reply);
        if (!["in_progress", "resolved"].includes(status)) return reject(res, 400, "Choose a status.");
        if (reply.length < 5 || reply.length > 2000) return reject(res, 400, "Write a reply to the customer in 5 to 2000 characters.");
        const complaint = await complaintModel.findById(req.params.id);
        if (!complaint) return reject(res, 404, "Complaint not found.");
        const update = { status, reply, at: new Date() };
        complaint.status = status;
        complaint.history.push(update);
        await complaint.save();
        const emailed = await sendMail(complaint.email, complaint, { update });
        return res.json({ success: true, emailed, complaint: toAdminComplaint(complaint) });
    } catch (error) {
        return fail(res, error);
    }
};
