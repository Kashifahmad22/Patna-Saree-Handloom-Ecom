// What the law asks an online listing to state about the goods: who made or packed them, quantity, size, origin,
// MRP and, for imports, the importer. HSN code and GST rate are for the invoice.
const invalidInput = message => Object.assign(new Error(message), { status: 400 });

export const MAKER_ROLES = Object.freeze(["manufacturer", "packer", "marketer"]);
export const GST_RATES = Object.freeze([0, 5, 12, 18, 28, 40]);

const TEXT_FIELDS = {
    makerName: ["Maker, packer or marketer name", 160],
    makerAddress: ["Maker, packer or marketer address", 300],
    netQuantity: ["Net quantity", 80],
    dimensions: ["Size in cm or metres", 120],
    countryOfOrigin: ["Country of origin", 60],
    importerName: ["Importer name", 160],
    importerAddress: ["Importer address", 300]
};

export const isImported = declarations => {
    const country = declarations?.countryOfOrigin?.trim().toLowerCase();
    return Boolean(country) && country !== "india";
};

// A draft may be incomplete, but whatever is entered must be valid. undefined means "not sent".
export const parseDeclarations = raw => {
    if (raw === undefined) return undefined;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw invalidInput("Product declarations must be an object.");
    const parsed = {};
    for (const [field, [label, max]] of Object.entries(TEXT_FIELDS)) {
        const value = raw[field] ?? "";
        if (typeof value !== "string") throw invalidInput(`${label} must be text.`);
        parsed[field] = value.replace(/\s+/g, " ").trim();
        if (parsed[field].length > max) throw invalidInput(`${label} must be ${max} characters or fewer.`);
    }
    parsed.makerRole = raw.makerRole || "";
    if (parsed.makerRole && !MAKER_ROLES.includes(parsed.makerRole)) throw invalidInput("Choose whether the name is the maker, packer or marketer.");
    parsed.hsnCode = raw.hsnCode || "";
    if (parsed.hsnCode && !/^(?:\d{4}|\d{6}|\d{8})$/.test(parsed.hsnCode)) throw invalidInput("The HSN code must be 4, 6 or 8 digits.");
    parsed.gstRatePercent = raw.gstRatePercent ?? null;
    if (parsed.gstRatePercent !== null && !GST_RATES.includes(parsed.gstRatePercent)) throw invalidInput("Choose a valid GST rate.");
    return parsed;
};

export const assertPublishableDeclarations = product => {
    const declarations = product.declarations || {};
    const missing = [];
    if (!Number.isSafeInteger(product.mrpPaise)) missing.push("MRP");
    if (!declarations.makerRole) missing.push("Maker, packer or marketer");
    for (const field of ["makerName", "makerAddress", "netQuantity", "dimensions", "countryOfOrigin"]) {
        if (!declarations[field]) missing.push(TEXT_FIELDS[field][0]);
    }
    if (isImported(declarations)) {
        for (const field of ["importerName", "importerAddress"]) if (!declarations[field]) missing.push(TEXT_FIELDS[field][0]);
    }
    if (!declarations.hsnCode) missing.push("HSN code");
    if (!Number.isFinite(declarations.gstRatePercent)) missing.push("GST rate");
    if (missing.length) throw invalidInput(`Fill in these details before publishing: ${missing.join(", ")}.`);
};
