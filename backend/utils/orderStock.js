import productVariantModel from "../models/productVariantModel.js";

// Permanently takes stock for an already-paid order whose reservation is gone. Each item is one conditional
// update that only succeeds while unreserved stock covers it, so stock can never go negative or eat into
// another customer's reservation. If any item fails, items already taken are put back inside the same
// transaction and the function reports false; the caller then records a review hold instead of fulfilling.
export const deductAvailableStock = async (items, session) => {
    const taken = [];
    for (const item of items) {
        const result = await productVariantModel.updateOne({
            _id: item.variantId,
            $expr: {
                $gte: [
                    { $subtract: ["$stockOnHand", { $ifNull: ["$reserved", 0] }] },
                    item.quantity
                ]
            }
        }, { $inc: { stockOnHand: -item.quantity } }, { session });
        if (result.modifiedCount !== 1) {
            for (const done of taken) {
                const undo = await productVariantModel.updateOne(
                    { _id: done.variantId },
                    { $inc: { stockOnHand: done.quantity } },
                    { session }
                );
                if (undo.modifiedCount !== 1) {
                    throw new Error("Unable to safely undo a partial stock acquisition.");
                }
            }
            return false;
        }
        taken.push(item);
    }
    return true;
};

// Puts the units of a finished order back on hand. Callers run it in the same transaction as the move to a
// terminal status (Cancelled or Returned), which is what makes it happen once.
export const restoreDeductedStock = async (items, session) => {
    for (const item of items) {
        const result = await productVariantModel.updateOne(
            { _id: item.variantId },
            { $inc: { stockOnHand: item.quantity } },
            { session }
        );
        if (result.modifiedCount !== 1) {
            throw Object.assign(
                new Error(`Stock could not be restored for ${item.name || "an item"} because its product option no longer exists.`),
                { status: 409, code: "STOCK_NOT_RESTORED" }
            );
        }
    }
};
