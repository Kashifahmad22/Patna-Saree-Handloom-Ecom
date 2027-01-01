import saleModel from "../models/saleModel.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// A reduction may be announced for 30 days (see priceHistory.js), so a sale never runs longer.
const MAX_SALE_MS = 30 * DAY_MS;
const MAX_PERCENT = 90;
const MAX_FLAT_RUPEES = 100000;
// "Start now" sent from a form that has been open for a moment.
const START_GRACE_MS = 5 * 60 * 1000;
const time = value => new Date(value).getTime();
const badRequest = message => Object.assign(new Error(message), { status: 400 });

// Whole rupees, rounded in the customer's favour. An item the discount would make free keeps its price.
export const salePricePaise = (pricePaise, sale) => {
    if (!sale) return pricePaise;
    const reduced = sale.discountType === "percent"
        ? Math.floor(pricePaise * (100 - sale.discountValue) / 10000) * 100
        : Math.floor((pricePaise - sale.discountValue * 100) / 100) * 100;
    return reduced >= 100 && reduced < pricePaise ? reduced : pricePaise;
};

// The same calculation inside MongoDB, for the catalogue's price sort and filter.
export const salePriceExpression = (price, sale) => {
    if (!sale) return price;
    const rupees = sale.discountType === "percent"
        ? { $divide: [{ $multiply: [price, 100 - sale.discountValue] }, 10000] }
        : { $divide: [{ $subtract: [price, sale.discountValue * 100] }, 100] };
    return {
        $let: {
            vars: { reduced: { $multiply: [{ $floor: rupees }, 100] } },
            in: { $cond: [{ $and: [{ $gte: ["$$reduced", 100] }, { $lt: ["$$reduced", price] }] }, "$$reduced", price] }
        }
    };
};

export const saleStatus = (sale, now = Date.now()) => {
    if (time(sale.endsAt) <= now) return "ended";
    return time(sale.startsAt) <= now ? "live" : "scheduled";
};

export const liveSale = (sales, now = Date.now()) => (sales || []).find(sale => saleStatus(sale, now) === "live") || null;

// The live sale and every sale that can still affect the 30-day lowest price before it.
export const loadSales = (session = null, now = Date.now()) => saleModel
    .find({ startsAt: { $lte: new Date(now) }, endsAt: { $gt: new Date(now - 2 * MAX_SALE_MS - DAY_MS) } })
    .session(session)
    .lean();

export const loadNextSale = (now = Date.now()) => saleModel.findOne({ startsAt: { $gt: new Date(now) } }).sort({ startsAt: 1 }).lean();

const discountLabel = sale => sale.discountType === "percent" ? `${sale.discountValue}%` : `₹${sale.discountValue.toLocaleString("en-IN")}`;

// serverTime lets the countdown ignore a wrong clock on the shopper's phone.
export const toPublicSale = (sales, next, now = Date.now()) => {
    const live = liveSale(sales, now);
    return {
        sale: live && { name: live.name, discount: discountLabel(live), startsAt: live.startsAt, endsAt: live.endsAt },
        saleChangesAt: live?.endsAt || next?.startsAt || null,
        serverTime: now
    };
};

const parseDate = (value, label) => {
    const date = typeof value === "string" ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) throw badRequest(`Choose when the sale ${label}.`);
    return date;
};

export const parseSale = (body, now = Date.now()) => {
    const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (name.length < 3 || name.length > 40) throw badRequest("Give the sale a name of 3 to 40 characters.");
    const { discountType, discountValue } = body;
    if (!["percent", "flat"].includes(discountType)) throw badRequest("Choose a percentage or a flat rupee discount.");
    const max = discountType === "percent" ? MAX_PERCENT : MAX_FLAT_RUPEES;
    if (!Number.isSafeInteger(discountValue) || discountValue < 1 || discountValue > max) {
        throw badRequest(discountType === "percent"
            ? `Enter a whole percentage from 1 to ${MAX_PERCENT}.`
            : `Enter a whole rupee amount from 1 to ${MAX_FLAT_RUPEES}.`);
    }
    let startsAt = body.startsAt == null || body.startsAt === "" ? new Date(now) : parseDate(body.startsAt, "starts");
    if (startsAt.getTime() < now - START_GRACE_MS) throw badRequest("The sale cannot start in the past.");
    if (startsAt.getTime() < now) startsAt = new Date(now);
    const endsAt = parseDate(body.endsAt, "ends");
    if (endsAt <= startsAt) throw badRequest("The sale must end after it starts.");
    if (endsAt - startsAt > MAX_SALE_MS) throw badRequest("A sale can run for at most 30 days.");
    return { name, discountType, discountValue, startsAt, endsAt };
};

// The checkout sends the total on screen, so a sale that starts or ends meanwhile never changes the charge silently.
export const assertExpectedTotal = (expectedPaise, totalPaise) => {
    if (expectedPaise == null || expectedPaise === totalPaise) return;
    throw Object.assign(new Error("Prices have just changed. Please check the new total and order again."), { status: 409, code: "PRICE_CHANGED" });
};
