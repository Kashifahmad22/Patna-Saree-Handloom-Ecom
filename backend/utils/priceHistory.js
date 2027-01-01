import productVariantModel from "../models/productVariantModel.js";

// E-Commerce Rules 4(13): a price reduction must show the lowest price of the 30 days before it was announced.
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 100;

// `history` lists each price on offer and when it began, oldest first. Returns null when there is no reduction to claim.
// A reduction is announced for 30 days; after that the lower price is simply the price.
export const priorPricePaise = (history, now = Date.now()) => {
    const entries = (history || []).map(entry => ({ pricePaise: entry.pricePaise, at: new Date(entry.at).getTime() }));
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
