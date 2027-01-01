// What the admin has already typed on earlier products, offered again on the product form.
const PLACEHOLDER = /^(?:n\/?a|na|none|null|undefined|nil|tbd|not specified|unknown|-+|\.+)$/i;
const MAX_VALUES = 30;
const MAX_LENGTH = 200;
const DECLARATION_FIELDS = ["netQuantity", "dimensions", "countryOfOrigin", "hsnCode"];
const SUPPLIER_FIELDS = [
    "makerRole", "makerName", "makerAddress", "countryOfOrigin", "importerName", "importerAddress",
    "netQuantity", "dimensions", "hsnCode", "gstRatePercent"
];

export const tidy = value => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
export const isPlaceholder = value => PLACEHOLDER.test(value);

// Values that differ only in letter case count as one, shown in the spelling used most.
export const collectSuggestions = products => {
    const fields = new Map();
    const add = (field, raw) => {
        const value = tidy(raw);
        if (!value || value.length > MAX_LENGTH || isPlaceholder(value)) return;
        if (!fields.has(field)) fields.set(field, new Map());
        const values = fields.get(field);
        const key = value.toLowerCase();
        if (!values.has(key)) values.set(key, { total: 0, spellings: new Map() });
        const entry = values.get(key);
        entry.total += 1;
        entry.spellings.set(value, (entry.spellings.get(value) || 0) + 1);
    };
    for (const product of products) {
        add("category", product.category);
        add("subCategory", product.subCategory);
        for (const tag of product.collections || []) add("collections", tag);
        for (const [field, value] of Object.entries(product.details || {})) add(field, value);
        for (const field of DECLARATION_FIELDS) add(field, product.declarations?.[field]);
    }
    return Object.fromEntries([...fields].map(([field, values]) => [field, [...values.values()]
        .sort((a, b) => b.total - a.total)
        .slice(0, MAX_VALUES)
        .map(({ spellings }) => [...spellings].sort((a, b) => b[1] - a[1])[0][0])]));
};

// Products come newest first, so each supplier carries the details of its latest product.
export const collectSuppliers = products => {
    const suppliers = new Map();
    for (const { declarations } of products) {
        const name = tidy(declarations?.makerName);
        const address = tidy(declarations?.makerAddress);
        if (!name || !address) continue;
        const key = `${name}|${address}`.toLowerCase();
        if (suppliers.has(key)) continue;
        suppliers.set(key, Object.fromEntries(SUPPLIER_FIELDS.map(field => [field, declarations[field] ?? ""])));
    }
    return [...suppliers.values()].slice(0, 50);
};
