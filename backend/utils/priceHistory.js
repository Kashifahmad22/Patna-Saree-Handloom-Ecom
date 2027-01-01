import productVariantModel from "../models/productVariantModel.js";
import { liveSale, salePricePaise } from "./sales.js";

// E-Commerce Rules 4(13): a price reduction must show the lowest price of the 30 days before it was announced.
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 100;

const time = value => new Date(value).getTime();

// Every price a shopper could have paid and when it began, with store-wide sales applied to the recorded prices.
const offeredPrices = (history, now, sales) => {
    const recorded = (history || []).map(entry => ({ pricePaise: entry.pricePaise, at: time(entry.at) }));
    if (!recorded.length || !sales.length) return recorded;
    const changes = new Set(recorded.map(entry => entry.at));
    for (const at of sales.flatMap(sale => [time(sale.startsAt), time(sale.endsAt)])) {
        if (at > recorded[0].at && at <= now) changes.add(at);
    }
    return [...changes].sort((a, b) => a - b)
        .map(at => ({ at, pricePaise: salePricePaise(recorded.findLast(entry => entry.at <= at).pricePaise, liveSale(sales, at)) }))
        .filter((entry, index, all) => index === 0 || entry.pricePaise !== all[index - 1].pricePaise);
};

// `history` lists each price on offer and when it began, oldest first. Returns null when there is no reduction to claim.
// A reduction is announced for 30 days; after that the lower price is simply the price.
export const priorPricePaise = (history, now = Date.now(), sales = []) => {
    const entries = offeredPrices(history, now, sales);
    const current = entries.at(-1);
    if (entries.length < 2 || now - current.at > WINDOW_MS) return null;
    const inForce = entries.slice(0, -1).filter((entry, index) => entries[index + 1].at > current.at - WINDOW_MS);
    const lowest = Math.min(...inForce.map(entry => entry.pricePaise));
    return lowest > current.pricePaise ? lowest : null;
};

// Call after a product is saved or published. Only published products are on offer, so drafts add nothing.
export const recordOfferedPrices = async (product, session = null) => {
    if (product.status !== "published") return;
    const variants = await productVariantModel.find({ productId: product._id, active: true }).session(session);
    for (const variant of variants) {
        const pricePaise = variant.priceOverridePaise ?? product.pricePaise;
        if (variant.priceHistory?.at(-1)?.pricePaise === pricePaise) continue;
        await productVariantModel.updateOne(
            { _id: variant._id },
            { $push: { priceHistory: { $each: [{ pricePaise, at: new Date() }], $slice: -MAX_ENTRIES } } },
            { session }
        );
    }
};
