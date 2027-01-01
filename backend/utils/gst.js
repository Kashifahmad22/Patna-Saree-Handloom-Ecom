// Prices include GST. This splits the tax out of what the customer pays; shipping and the discounts on the order are shared
// between the items by value, so they carry the same rate as the goods. Returns null unless every item has a rate.
export const orderTax = (items, totalPaise) => {
    if (!items?.length || !Number.isSafeInteger(totalPaise) || items.some(item => !Number.isFinite(item.gstRatePercent))) return null;
    const values = items.map(item => item.unitPricePaise * item.quantity);
    const itemsPaise = values.reduce((sum, value) => sum + value, 0);
    let allocated = 0;
    const lines = items.map((item, index) => {
        const grossPaise = index === items.length - 1
            ? totalPaise - allocated
            : Math.round(itemsPaise ? totalPaise * values[index] / itemsPaise : 0);
        allocated += grossPaise;
        const taxablePaise = Math.round(grossPaise * 100 / (100 + item.gstRatePercent));
        return { ratePercent: item.gstRatePercent, hsnCode: item.hsnCode || "", grossPaise, taxablePaise, taxPaise: grossPaise - taxablePaise };
    });
    return {
        lines,
        taxablePaise: lines.reduce((sum, line) => sum + line.taxablePaise, 0),
        taxPaise: lines.reduce((sum, line) => sum + line.taxPaise, 0)
    };
};
