import mongoose from "mongoose";
import productModel from "../models/productModel.js";
import saleModel from "../models/saleModel.js";
import { parseSale, saleStatus } from "../utils/sales.js";

const fail = (message, status) => Object.assign(new Error(message), { status });
const serialize = sale => {
    const { _id, name, discountType, discountValue, startsAt, endsAt } = sale;
    return { _id, name, discountType, discountValue, startsAt, endsAt, status: saleStatus(sale) };
};

const handle = (label, action) => async (req, res) => {
    try {
        return res.json({ success: true, ...await action(req) });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        console.error(label, { name: typeof error?.name === "string" ? error.name : "Error" });
        return res.status(500).json({ success: false, message: "Unable to save or load sales right now. Please try again." });
    }
};

const findSale = async id => {
    const sale = mongoose.Types.ObjectId.isValid(id) ? await saleModel.findById(id) : null;
    if (!sale) throw fail("Sale not found.", 404);
    return sale;
};

const assertNoOverlap = async ({ startsAt, endsAt }, ownId) => {
    const other = await saleModel.findOne({
        ...(ownId ? { _id: { $ne: ownId } } : {}),
        startsAt: { $lt: endsAt },
        endsAt: { $gt: startsAt }
    }).lean();
    if (other) throw fail(`These dates overlap with "${other.name}". Only one sale can run at a time.`, 409);
};

export const listSales = handle("Sale list failed:", async () => {
    const [sales, published, cheapest] = await Promise.all([
        saleModel.find().sort({ startsAt: -1 }).limit(50).lean(),
        productModel.countDocuments({ status: "published" }),
        productModel.findOne({ status: "published" }).sort({ pricePaise: 1 }).select("name pricePaise").lean()
    ]);
    return {
        sales: sales.map(serialize),
        published,
        cheapest: cheapest && { name: cheapest.name, pricePaise: cheapest.pricePaise }
    };
});

export const createSale = handle("Sale creation failed:", async req => {
    const values = parseSale(req.body);
    await assertNoOverlap(values);
    return { sale: serialize(await saleModel.create(values)) };
});

export const updateSale = handle("Sale update failed:", async req => {
    const sale = await findSale(req.params.id);
    // Shoppers were promised a live sale's price and end time, and a finished one is part of the price history.
    if (saleStatus(sale) !== "scheduled") throw fail("This sale has already started, so it can no longer be edited. You can end it.", 409);
    const values = parseSale(req.body);
    await assertNoOverlap(values, sale._id);
    Object.assign(sale, values);
    await sale.save();
    return { sale: serialize(sale) };
});

export const endSale = handle("Ending the sale failed:", async req => {
    const sale = await findSale(req.params.id);
    if (saleStatus(sale) !== "live") throw fail("This sale is not running.", 409);
    sale.endsAt = new Date();
    await sale.save();
    return { sale: serialize(sale) };
});

export const deleteSale = handle("Sale deletion failed:", async req => {
    const sale = await findSale(req.params.id);
    if (saleStatus(sale) !== "scheduled") throw fail("Only a sale that has not started can be deleted.", 409);
    await sale.deleteOne();
    return {};
});
