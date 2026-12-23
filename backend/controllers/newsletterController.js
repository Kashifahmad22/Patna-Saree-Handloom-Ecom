import subscriberModel from "../models/subscriberModel.js";
import { getSiteUrl } from "../utils/siteUrl.js";
import { createUnsubscribeToken, readUnsubscribeToken } from "../utils/unsubscribeToken.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fail = (res, error) => {
    console.error("newsletter error:", { name: error?.name || "Error" });
    return res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
};

// Public: one response for new and existing addresses so the endpoint cannot be used to test who subscribed.
// An address that unsubscribed is only re-subscribed by this explicit new opt-in, which refreshes consentAt.
export const subscribe = async (req, res) => {
    try {
        const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
        if (!email || email.length > 254 || !EMAIL.test(email)) {
            return res.status(400).json({ success: false, message: "Enter a valid email address." });
        }
        if (req.body?.consent !== true) {
            return res.status(400).json({ success: false, message: "Please confirm you would like to receive emails." });
        }
        await subscriberModel.updateOne(
            { email },
            { $set: { status: "subscribed", consentAt: new Date(), source: "footer" } },
            { upsert: true }
        );
        return res.json({ success: true, message: "Thank you for subscribing." });
    } catch (error) {
        return fail(res, error);
    }
};

// Public: the personal link in each marketing email. Repeating it is harmless.
export const unsubscribe = async (req, res) => {
    try {
        const id = readUnsubscribeToken(req.body?.token);
        if (!id) return res.status(400).json({ success: false, message: "This unsubscribe link is not valid. Please contact us and we will remove you." });
        await subscriberModel.updateOne({ _id: id }, { $set: { status: "unsubscribed" } });
        return res.json({ success: true, message: "You have been unsubscribed." });
    } catch (error) {
        return fail(res, error);
    }
};

const csvCell = value => {
    const text = String(value ?? "");
    // Neutralise spreadsheet formulas and quote every cell.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
};

export const adminListSubscribers = async (req, res) => {
    try {
        const status = ["subscribed", "unsubscribed"].includes(req.query.status) ? req.query.status : "subscribed";
        const filter = { status };
        if (req.query.format === "csv") {
            const rows = await subscriberModel.find(filter).sort({ createdAt: -1 }).limit(50000).lean();
            const csv = [["email", "status", "source", "consent_at", "unsubscribe_url"].join(",")]
                .concat(rows.map(row => [row.email, row.status, row.source, row.consentAt?.toISOString?.() || "",
                    `${getSiteUrl()}/unsubscribe#token=${createUnsubscribeToken(row._id)}`]
                    .map(csvCell).join(",")))
                .join("\n");
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="subscribers-${status}.csv"`);
            return res.send(csv);
        }
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
        const [subscribers, total, counts] = await Promise.all([
            subscriberModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            subscriberModel.countDocuments(filter),
            subscriberModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        ]);
        return res.json({
            success: true,
            subscribers: subscribers.map(row => ({
                _id: String(row._id), email: row.email, status: row.status, source: row.source, consentAt: row.consentAt
            })),
            counts: Object.fromEntries(counts.map(row => [row._id, row.count])),
            pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
        });
    } catch (error) {
        return fail(res, error);
    }
};

export const adminUpdateSubscriber = async (req, res) => {
    try {
        const status = req.body?.status;
        if (!["subscribed", "unsubscribed"].includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be subscribed or unsubscribed." });
        }
        const updated = await subscriberModel.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(404).json({ success: false, message: "Subscriber not found." });
        return res.json({ success: true });
    } catch (error) {
        if (error?.name === "CastError") return res.status(404).json({ success: false, message: "Subscriber not found." });
        return fail(res, error);
    }
};
