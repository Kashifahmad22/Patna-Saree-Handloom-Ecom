import { randomInt } from "node:crypto";
import { escapeHtml } from "./seo.js";

// Consumer complaints under the E-Commerce Rules: a ticket for each one, a copy of it as recorded,
// acknowledgement within 48 hours and a solution within one month.
export const COMPLAINT_STATUSES = Object.freeze(["received", "in_progress", "resolved"]);
export const STATUS_LABELS = Object.freeze({ received: "Received", in_progress: "Being looked into", resolved: "Resolved" });
export const COMPLAINT_TOPICS = Object.freeze({
    product: "Product or quality",
    delivery: "Delivery",
    refund: "Refund or return",
    payment: "Payment",
    privacy: "Privacy or personal data",
    other: "Something else"
});

// No 0/O or 1/I, so a ticket can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const createTicket = () => `PSH-C-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export const complaintDeadlines = createdAt => {
    const start = new Date(createdAt);
    const resolveBy = new Date(start);
    resolveBy.setUTCMonth(resolveBy.getUTCMonth() + 1);
    // 31 January plus a month is the last day of February, not early March.
    if (resolveBy.getUTCDate() !== start.getUTCDate()) resolveBy.setUTCDate(0);
    return { acknowledgeBy: new Date(start.getTime() + 48 * 60 * 60 * 1000), resolveBy };
};

// "reply": nobody has answered within 48 hours. "resolve": still open after a month.
export const overdueState = (complaint, now = Date.now()) => {
    if (complaint.status === "resolved") return "";
    const { acknowledgeBy, resolveBy } = complaintDeadlines(complaint.createdAt);
    if (now > resolveBy.getTime()) return "resolve";
    return complaint.status === "received" && now > acknowledgeBy.getTime() ? "reply" : "";
};

// What the customer may see, on the page and when tracking.
export const toPublicComplaint = complaint => ({
    ticket: complaint.ticket,
    status: complaint.status,
    statusLabel: STATUS_LABELS[complaint.status],
    topic: COMPLAINT_TOPICS[complaint.topic],
    orderReference: complaint.orderReference || "",
    message: complaint.message,
    createdAt: complaint.createdAt,
    resolveBy: complaintDeadlines(complaint.createdAt).resolveBy,
    updates: (complaint.history || []).map(({ status, reply, at }) => ({ statusLabel: STATUS_LABELS[status], reply, at }))
});

const date = value => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

// One builder for the customer's copy, the store's alert (`forStore`) and a reply from the store (`update`).
export const buildComplaintEmail = (complaint, { brandName, siteUrl, update, forStore = false }) => {
    const { ticket } = complaint;
    const subject = forStore ? `New complaint ${ticket}` : update ? `Update on your complaint ${ticket}` : `We have received your complaint ${ticket}`;
    const resolveBy = date(complaintDeadlines(complaint.createdAt).resolveBy);
    const lead = forStore
        ? `A customer has made a complaint. Reply in the admin panel within 48 hours and resolve it by ${resolveBy}.`
        : update
        ? `Your complaint is now: ${STATUS_LABELS[update.status]}.`
        : `We have recorded your complaint. We will reply within 48 hours and resolve it by ${resolveBy}. Your ticket number is ${ticket}.`;
    const facts = [
        ["Ticket", ticket],
        ["Date", date(complaint.createdAt)],
        ["Name", complaint.name],
        ...(forStore ? [["Email", complaint.email], ["Phone", complaint.phone]] : []),
        ["Order", complaint.orderReference],
        ["About", COMPLAINT_TOPICS[complaint.topic]]
    ].filter(([, value]) => value);
    const blocks = [...(update?.reply ? [["Our reply", update.reply]] : []), ["The complaint as recorded", complaint.message]];
    const track = forStore ? "" : `Check the status any time: ${siteUrl}/complaints`;
    const greeting = forStore ? "" : `Hello ${complaint.name},`;
    const text = [
        greeting, lead, facts.map(([label, value]) => `${label}: ${value}`).join("\n"),
        ...blocks.map(([label, value]) => `${label}:\n${value}`), track, brandName
    ].filter(Boolean).join("\n\n");
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#2b1d17">
<h1 style="font-size:20px;color:#5b1424">${escapeHtml(subject)}</h1>
${greeting ? `<p>${escapeHtml(greeting)}</p>` : ""}<p>${escapeHtml(lead)}</p>
<p>${facts.map(([label, value]) => `<strong>${label}:</strong> ${escapeHtml(value)}`).join("<br>")}</p>
${blocks.map(([label, value]) => `<p><strong>${label}</strong><br><span style="white-space:pre-line">${escapeHtml(value)}</span></p>`).join("\n")}
${track ? `<p>${escapeHtml(track)}</p>` : ""}<p>${escapeHtml(brandName)}</p>
</body></html>`;
    return { subject, text, html };
};
