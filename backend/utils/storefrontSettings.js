import { DEFAULT_COD_ADVANCE_PERCENT, DEFAULT_ONLINE_DISCOUNT_PERCENT } from "./codAdvance.js";
import { getSiteUrl } from "./siteUrl.js";

const invalidInput = message => Object.assign(new Error(message), { status: 400 });
const groups = new Set(["shop", "support", "policies"]);
export const POLICY_KEYS = ["privacy", "terms", "shipping", "returns", "selfAudit"];
export const MAX_POLICY_LENGTH = 10000;
export const MAX_ANNOUNCEMENT_LENGTH = 180;
export const MAX_ANNOUNCEMENT_MESSAGES = 8;
export const DEFAULT_ANNOUNCEMENT_TEXT = [
    "HANDPICKED SAREES FOR EVERY OCCASION",
    "ELEGANT SAREES & ETHNIC WEAR",
    "THE ART OF INDIAN ETHNIC WEAR"
].join(" | ");

const emptyPolicies = () => Object.fromEntries(POLICY_KEYS.map(key => [key, ""]));

export const defaultStorefrontSettings = {
    brand: {
        publicName: "PSH Sarees & Ethnic Wear",
        tagline: "The Art of Indian Ethnic Wear.",
        description: "Discover sarees and ethnic wear with product information shown as supplied.",
        logoUrl: "",
        footerArtwork: "madhubani"
    },
    support: { phone: "", whatsapp: "", email: "", businessHours: "", description: "" },
    legal: {
        businessName: "Patna Sari Handloom",
        gstin: "",
        registeredAddress: "",
        sellerInformation: "",
        grievanceOfficer: { name: "", designation: "", phone: "", email: "" }
    },
    policies: { privacy: "", terms: "", shipping: "", returns: "", selfAudit: "" },
    footerLinks: [
        { label: "Shop all", url: "/collection", group: "shop" },
        { label: "Sarees", url: "/category/sarees", group: "shop" },
        { label: "About PSH", url: "/about", group: "support" },
        { label: "Contact", url: "/contact", group: "support" },
        { label: "My orders", url: "/orders", group: "support" }
    ],
    socialLinks: [],
    shipping: { feePaise: 5000, freeShippingThresholdPaise: null, message: "" },
    codAdvancePercent: DEFAULT_COD_ADVANCE_PERCENT,
    onlineDiscountPercent: DEFAULT_ONLINE_DISCOUNT_PERCENT,
    announcement: { enabled: true, text: DEFAULT_ANNOUNCEMENT_TEXT, url: "" },
    upcomingCategories: ["Lungis", "Kurtis", "Other women's ethnic wear"]
};

const emptyAnnouncement = () => ({ enabled: false, text: "", url: "" });

// Allow-list so internal or future fields on the stored object are never published.
const toPublicAnnouncement = value => ({
    ...emptyAnnouncement(),
    ...(value && typeof value === "object"
        ? { enabled: value.enabled === true, text: value.text || "", url: value.url || "" }
        : {})
});

// Messages are separated by "|"; the storefront renders them as a continuous ticker.
const parseAnnouncement = value => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw invalidInput("Announcement settings must be an object.");
    }
    if (typeof value.enabled !== "boolean") {
        throw invalidInput("Announcement enabled must be true or false.");
    }
    const text = cleanText(value.text ?? "", "Announcement text", MAX_ANNOUNCEMENT_LENGTH)
        .replace(/[\u0000-\u001f\u007f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const messages = text.split("|").map(message => message.trim()).filter(Boolean);
    if (messages.length > MAX_ANNOUNCEMENT_MESSAGES) {
        throw invalidInput(`Announcement can contain no more than ${MAX_ANNOUNCEMENT_MESSAGES} messages.`);
    }
    if (value.enabled && messages.length === 0) {
        throw invalidInput("Announcement text is required when the announcement is enabled.");
    }
    const joined = messages.join(" | ");
    if (joined.length > MAX_ANNOUNCEMENT_LENGTH) {
        throw invalidInput(`Announcement text cannot exceed ${MAX_ANNOUNCEMENT_LENGTH} characters.`);
    }
    return {
        enabled: value.enabled,
        text: joined,
        url: cleanUrl(value.url ?? "", "Announcement URL", { internal: true })
    };
};

const cleanText = (value, label, maximum, optional = true) => {
    if (typeof value !== "string") throw invalidInput(`${label} must be text.`);
    const text = value.trim();
    if (!optional && !text) throw invalidInput(`${label} is required.`);
    if (text.length > maximum) throw invalidInput(`${label} cannot exceed ${maximum} characters.`);
    return text;
};

const cleanPhone = (value, label) => {
    const phone = cleanText(value, label, 30);
    if (phone && !/^(?:\+91)?[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, ""))) {
        throw invalidInput(`${label} must be a valid Indian phone number.`);
    }
    return phone;
};

const cleanEmail = (value, label) => {
    const email = cleanText(value, label, 254).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidInput(`${label} must be a valid email address.`);
    return email;
};

const parseGrievanceOfficer = (value = {}) => ({
    name: cleanText(value?.name ?? "", "Grievance officer name", 120),
    designation: cleanText(value?.designation ?? "", "Grievance officer designation", 80),
    phone: cleanPhone(value?.phone ?? "", "Grievance officer phone"),
    email: cleanEmail(value?.email ?? "", "Grievance officer email")
});

const cleanUrl = (value, label, { internal = false, optional = true } = {}) => {
    const text = cleanText(value, label, 500, optional);
    if (!text) return "";
    if (internal && text.startsWith("/") && !text.startsWith("//")) return text;
    try {
        const url = new URL(text);
        if (url.protocol === "https:") return text;
    } catch {
        throw invalidInput(`${label} must be an HTTPS URL${internal ? " or an internal path" : ""}.`);
    }
    throw invalidInput(`${label} must be an HTTPS URL${internal ? " or an internal path" : ""}.`);
};

const cleanList = (value, label, maximumItems, parseItem) => {
    if (!Array.isArray(value) || value.length > maximumItems) {
        throw invalidInput(`${label} must contain no more than ${maximumItems} entries.`);
    }
    return value.map(parseItem);
};

const parsePolicies = value => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw invalidInput("Policy settings must be an object.");
    }
    return Object.fromEntries(POLICY_KEYS.map(key => [
        key,
        cleanText(value[key] ?? "", `${key} policy`, MAX_POLICY_LENGTH)
    ]));
};

export const MAX_HERO_SLIDES = 6;

// Hero slides: image must be HTTPS (Cloudinary in practice); the call to action is an internal path or HTTPS URL.
const parseHeroSlides = value => cleanList(value, "Hero slides", MAX_HERO_SLIDES, slide => {
    if (!slide || typeof slide !== "object" || Array.isArray(slide)) {
        throw invalidInput("Each hero slide must be an object.");
    }
    return {
        imageUrl: cleanUrl(slide.imageUrl ?? "", "Hero slide image", { optional: false }),
        eyebrow: cleanText(slide.eyebrow ?? "", "Hero slide eyebrow", 60),
        title: cleanText(slide.title ?? "", "Hero slide title", 80, false),
        highlight: cleanText(slide.highlight ?? "", "Hero slide highlight", 60),
        text: cleanText(slide.text ?? "", "Hero slide text", 220),
        ctaLabel: cleanText(slide.ctaLabel ?? "", "Hero slide button label", 40),
        ctaUrl: cleanUrl(slide.ctaUrl ?? "", "Hero slide button link", { internal: true })
    };
});

const toPublicHeroSlides = value => (Array.isArray(value) ? value : []).slice(0, MAX_HERO_SLIDES)
    .filter(slide => slide && typeof slide.imageUrl === "string" && typeof slide.title === "string")
    .map(slide => ({
        imageUrl: slide.imageUrl,
        eyebrow: slide.eyebrow || "",
        title: slide.title,
        highlight: slide.highlight || "",
        text: slide.text || "",
        ctaLabel: slide.ctaLabel || "",
        ctaUrl: slide.ctaUrl || ""
    }));

const toPublicPoster = poster => (poster?.imageUrl
    ? { imageUrl: poster.imageUrl, width: poster.width, height: poster.height }
    : null);

// Zero turns the rule off.
const parsePercent = (value, label, max) => {
    if (!Number.isSafeInteger(value) || value < 0 || value > max) {
        throw invalidInput(`${label} must be a whole number from 0 to ${max}.`);
    }
    return value;
};

export const parseStorefrontSettings = raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw invalidInput("Storefront settings are required.");
    }
    const { brand, support, legal, footerLinks, socialLinks, shipping, upcomingCategories } = raw;
    for (const [value, label] of [
        [brand, "Brand"], [support, "Support"], [legal, "Legal information"], [shipping, "Shipping"]
    ]) {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
            throw invalidInput(`${label} settings are required.`);
        }
    }
    if (!["madhubani", "none"].includes(brand.footerArtwork)) {
        throw invalidInput("Footer artwork must be Madhubani or none.");
    }
    const phone = cleanPhone(support.phone, "Support phone");
    const whatsapp = cleanText(support.whatsapp, "WhatsApp number", 20);
    const email = cleanEmail(support.email, "Support email");
    const gstin = cleanText(legal.gstin, "GSTIN", 15).toUpperCase();
    if (whatsapp && !/^(?:\+91)?[6-9]\d{9}$/.test(whatsapp.replace(/[\s-]/g, ""))) {
        throw invalidInput("WhatsApp must be a valid Indian mobile number with an optional +91 prefix.");
    }
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
        throw invalidInput("GSTIN must be a valid 15-character GST identification number.");
    }
    if (!Number.isSafeInteger(shipping.feePaise) || shipping.feePaise < 0) {
        throw invalidInput("Shipping fee must be a non-negative whole number of paise.");
    }
    const freeShippingThresholdPaise = shipping.freeShippingThresholdPaise ?? null;
    if (freeShippingThresholdPaise !== null &&
        (!Number.isSafeInteger(freeShippingThresholdPaise) || freeShippingThresholdPaise < 1)) {
        throw invalidInput("Free-shipping threshold must be a positive whole number of paise.");
    }

    return {
        // Omitted when the client does not send them, so an older admin build cannot erase saved values.
        ...(raw.policies === undefined ? {} : { policies: parsePolicies(raw.policies) }),
        ...(raw.announcement === undefined ? {} : { announcement: parseAnnouncement(raw.announcement) }),
        ...(raw.codAdvancePercent === undefined ? {} : {
            codAdvancePercent: parsePercent(raw.codAdvancePercent, "The cash on delivery advance", 90)
        }),
        ...(raw.onlineDiscountPercent === undefined ? {} : {
            onlineDiscountPercent: parsePercent(raw.onlineDiscountPercent, "The online payment discount", 50)
        }),
        ...(raw.heroSlides === undefined ? {} : { heroSlides: parseHeroSlides(raw.heroSlides) }),
        brand: {
            publicName: cleanText(brand.publicName, "Public brand name", 100, false),
            tagline: cleanText(brand.tagline, "Brand tagline", 160),
            description: cleanText(brand.description, "Brand description", 500),
            logoUrl: cleanUrl(brand.logoUrl, "Logo URL"),
            footerArtwork: brand.footerArtwork
        },
        support: {
            phone,
            whatsapp,
            email,
            businessHours: cleanText(support.businessHours, "Business hours", 160),
            description: cleanText(support.description, "Support description", 240)
        },
        legal: {
            businessName: cleanText(legal.businessName, "Legal business name", 160),
            gstin,
            registeredAddress: cleanText(legal.registeredAddress, "Registered address", 500),
            sellerInformation: cleanText(legal.sellerInformation, "Seller information", 500),
            grievanceOfficer: parseGrievanceOfficer(legal.grievanceOfficer)
        },
        footerLinks: cleanList(footerLinks, "Footer links", 20, link => {
            if (!link || typeof link !== "object" || !groups.has(link.group)) {
                throw invalidInput("Each footer link needs a valid group.");
            }
            return {
                label: cleanText(link.label, "Footer link label", 60, false),
                url: cleanUrl(link.url, "Footer link URL", { internal: true, optional: false }),
                group: link.group
            };
        }),
        socialLinks: cleanList(socialLinks, "Social links", 8, link => {
            if (!link || typeof link !== "object") throw invalidInput("Each social link must be an object.");
            return {
                label: cleanText(link.label, "Social link label", 40, false),
                url: cleanUrl(link.url, "Social link URL", { optional: false })
            };
        }),
        shipping: {
            feePaise: shipping.feePaise,
            freeShippingThresholdPaise,
            message: cleanText(shipping.message, "Shipping message", 240)
        },
        upcomingCategories: cleanList(upcomingCategories, "Upcoming categories", 12,
            category => cleanText(category, "Upcoming category", 60, false))
    };
};


export const toPublicStorefrontSettings = (settings, { prepaidAvailable = false } = {}) => {
    const value = settings?.toObject ? settings.toObject() : settings;
    const source = value || defaultStorefrontSettings;
    const codAdvancePercent = source.codAdvancePercent ?? DEFAULT_COD_ADVANCE_PERCENT;
    const onlineDiscountPercent = source.onlineDiscountPercent ?? DEFAULT_ONLINE_DISCOUNT_PERCENT;
    return {
        brand: source.brand,
        support: source.support,
        legal: source.legal,
        policies: { ...emptyPolicies(), ...(source.policies || {}) },
        footerLinks: source.footerLinks,
        socialLinks: source.socialLinks,
        shipping: source.shipping,
        codAdvancePercent,
        onlineDiscountPercent,
        announcement: toPublicAnnouncement(source.announcement),
        heroSlides: toPublicHeroSlides(source.heroSlides),
        productPoster: toPublicPoster(source.productPoster),
        upcomingCategories: source.upcomingCategories,
        checkout: {
            codAvailable: true,
            // Neither applies unless online payment works.
            codAdvancePercent: prepaidAvailable ? codAdvancePercent : 0,
            onlineDiscountPercent: prepaidAvailable ? onlineDiscountPercent : 0,
            prepaidAvailable,
            serviceabilityCheckAvailable: false
        },
        siteUrl: getSiteUrl()
    };
};
