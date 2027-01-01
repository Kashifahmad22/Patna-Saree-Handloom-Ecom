import { FULFILLMENT_STATUSES } from "./orderFulfillment.js";
import { REFUND_DUE_FILTER } from "./refunds.js";

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MAX_SEARCH = 80;
const PAYMENT_STATUSES = ["cod_pending", "pending", "authorized", "paid", "failed", "expired", "refunded"];
const TEXT_FIELDS = [
    "address.firstName", "address.lastName", "address.email", "address.phone",
    "shipping.trackingNumber", "razorpayOrderId", "razorpayPaymentId", "items.sku", "items.name"
];

const positiveInt = (value, fallback) => {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? number : fallback;
};
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const searchClause = text => {
    const contains = new RegExp(escapeRegex(text), "i");
    const clauses = TEXT_FIELDS.map(field => ({ [field]: contains }));
    // An order id, or the PSH- reference shown to customers, which is the end of that id.
    const hex = text.replace(/^#?(psh-)?/i, "").toLowerCase();
    if (/^[0-9a-f]{4,24}$/.test(hex)) {
        clauses.push({ $expr: { $regexMatch: { input: { $toString: "$_id" }, regex: `${hex}$` } } });
    }
    // Phone numbers are typed with spaces, dashes or a country code.
    const digits = text.replace(/[\s()+-]/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
    if (/^\d{5,10}$/.test(digits)) clauses.push({ "address.phone": new RegExp(digits) });
    const [first, ...rest] = text.split(/\s+/);
    if (rest.length) {
        clauses.push({
            "address.firstName": new RegExp(escapeRegex(first), "i"),
            "address.lastName": new RegExp(escapeRegex(rest.join(" ")), "i")
        });
    }
    return { $or: clauses };
};

// Turns the admin's search box, filters and page into a query. Anything that is not a known value is ignored.
export const buildOrderQuery = body => {
    const { page, limit, status, paymentStatus, attention, search } = body || {};
    const clauses = [];
    if (FULFILLMENT_STATUSES.includes(status)) clauses.push({ status });
    if (PAYMENT_STATUSES.includes(paymentStatus)) clauses.push({ paymentStatus });
    if (attention === "cancellation") clauses.push({ "cancellationRequest.status": "open" });
    if (attention === "refund") clauses.push(REFUND_DUE_FILTER);
    const text = typeof search === "string" ? search.trim().slice(0, MAX_SEARCH) : "";
    if (text) clauses.push(searchClause(text));
    return {
        filter: clauses.length ? { $and: clauses } : {},
        page: positiveInt(page, 1),
        limit: Math.min(positiveInt(limit, DEFAULT_LIMIT), MAX_LIMIT)
    };
};
