// Demo catalogue for local development and store previews.
//
//   npm run seed:demo              add the demo products (skips any that already exist) and homepage slides
//   npm run seed:demo -- --remove  delete every demo product, its SKUs, its Cloudinary photos and the demo slides
//
// Every demo product carries a hidden marker (legacyData.demoSeed, never returned by the API) and a DEMO- SKU,
// so removal touches nothing the store created itself. Photos are free-licence Unsplash images
// (https://unsplash.com/license) copied into this store's Cloudinary account under DEMO_FOLDER.
import "dotenv/config";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import productModel from "../models/productModel.js";
import productVariantModel from "../models/productVariantModel.js";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { defaultStorefrontSettings } from "../utils/storefrontSettings.js";

const DEMO_FOLDER = "patna-saree-handloom/demo";
const remove = process.argv.includes("--remove");

const unsplash = id => `https://images.unsplash.com/photo-${id}?w=1600&q=85&fm=jpg&fit=max`;

// Photographer credits (Unsplash): Rm9DL9DmGi4 shades by 43; wgEWSRQuoEE, ZIScMboV_YY Dhruv vishwakarma;
// njVir8eVq1M, Xqa_NWl4xEY, rjgFxE3eARQ Sabesh Photography LTD; xTrp1WOq2Do, tjRs987fPfg, v9nCfAKxxx4,
// Uv0BoKKdxos Bulbul Ahmed; wcgCFUi_Zws Bella Pon Fruitsia; dCuCMZ9XnHg Horitoki Ltd; ohENjR9w0bk Alok Verma;
// VPwSJhu5uhs Aayush Rawat; Po-nggQqplE gurpreet singh; 2DZmm6QKFQE Harsh Gupta.
const PHOTOS = {
    peachBanarasi: "1727430228383-aa1fb59db8bf",
    rainbowChiffon: "1769275061202-cf3ef67d7279",
    sageKanjivaram: "1679006831648-7c9ea12e5807",
    raniKatan: "1617627143750-d86bc21e42bb",
    purpleTussar: "1610030469983-98e550d6193c",
    blackGeorgette: "1769275061721-bb6439d24ebc",
    lavenderSilk: "1641699862936-be9f49b1c38d",
    navyBanarasiSeated: "1610189012906-4c0aa9b9781e",
    navyBanarasi: "1610189013429-a703f4b245cf",
    magentaSilk: "1619516388835-2b60acc4049e",
    indigoOrganza: "1692992193981-d3d92fabd9cb",
    crimsonLehenga: "1610047614301-13c63f00c032",
    bridalPink: "1610173827043-9db50e0d8ef9",
    bridalVeil: "1600685890506-593fdf55949b",
    redLehenga: "1654764746225-e63f5e90facd"
};

const sareeDetails = extra => ({
    fabric: "", composition: "", variety: "", weavingTechnique: "", texture: "", fabricFinish: "",
    weightCategory: "", opacity: "", drape: "", fabricFeel: "", seasonalSuitability: "", origin: "",
    colour: "", pattern: "", border: "", pallu: "", zariType: "", decorativeWork: "", printTechnique: "",
    designStyle: "", occasion: "", sareeLength: "5.5 m saree + 0.8 m blouse piece",
    careInstructions: "Dry clean only. Store folded in a muslin cloth.", whatsIncluded: "Saree with unstitched blouse piece",
    blousePieceIncluded: true, blousePieceType: "Unstitched", blouseFabric: "", blouseColour: "", blouseLength: "0.8 m",
    blousePattern: "", blouseStitching: "Unstitched", specifications: [],
    ...extra
});

const PRODUCTS = [
    {
        name: "Peach Gold Banarasi Silk Saree", slug: "peach-gold-banarasi-silk-saree",
        description: "A luminous peach Banarasi silk saree woven with an all-over gold zari jaal and a rich brocade pallu. The soft sheen and fluid drape make it an easy choice for weddings, receptions and family celebrations.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: ["Diwali"],
        pricePaise: 745000, mrpPaise: 980000, bestseller: true,
        photos: [["peachBanarasi", "primary", "Model wearing a peach Banarasi silk saree with gold zari border"]],
        details: sareeDetails({ fabric: "Banarasi Silk", colour: "Peach", occasion: "Wedding", origin: "Varanasi, Uttar Pradesh", weavingTechnique: "Handloom", zariType: "Gold-tone zari", pattern: "Zari jaal", border: "Woven zari border", pallu: "Rich brocade pallu", blouseFabric: "Banarasi silk", blouseColour: "Peach with zari" }),
        variants: [{ sku: "DEMO-SAR-PCH-01", stockOnHand: 6 }]
    },
    {
        name: "Rainbow Shibori Chiffon Saree", slug: "rainbow-shibori-chiffon-saree",
        description: "Featherlight chiffon hand-dyed in a cheerful shibori blend of pink, yellow and violet. Made for haldi and mehendi mornings, day functions and summer festivities.",
        productType: "saree", category: "Sarees", subCategory: "", collections: [],
        pricePaise: 189000, mrpPaise: 260000, fastSelling: true,
        photos: [["rainbowChiffon", "primary", "Model in a multicolour shibori chiffon saree among yellow flowers"]],
        details: sareeDetails({ fabric: "Chiffon", colour: "Multicolour", occasion: "Haldi & Mehendi", printTechnique: "Shibori tie-dye", pattern: "Tie-dye", fabricFeel: "Lightweight and flowy", careInstructions: "Gentle hand wash in cold water, or dry clean.", blouseFabric: "Chiffon", blouseColour: "Pink" }),
        variants: [{ sku: "DEMO-SAR-SHB-01", stockOnHand: 12 }]
    },
    {
        name: "Sage Green Kanjivaram Silk Saree", slug: "sage-green-kanjivaram-silk-saree",
        description: "Pure Kanjivaram silk in a calm sage green with a gold zari border, paired beautifully with temple jewellery. A timeless heirloom piece for wedding ceremonies.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: [],
        pricePaise: 1280000, mrpPaise: 1550000,
        photos: [["sageKanjivaram", "primary", "Model in a sage green Kanjivaram silk saree with temple jewellery"]],
        details: sareeDetails({ fabric: "Kanjivaram Silk", colour: "Sage Green", occasion: "Wedding", origin: "Kanchipuram, Tamil Nadu", weavingTechnique: "Handloom", zariType: "Gold-tone zari", border: "Contrast zari border", fabricFeel: "Rich and structured", blouseFabric: "Silk", blouseColour: "Sage green" }),
        variants: [{ sku: "DEMO-SAR-KNJ-01", stockOnHand: 1 }]
    },
    {
        name: "Rani Pink Katan Silk Saree", slug: "rani-pink-katan-silk-saree",
        description: "Classic rani pink katan silk with a contrasting orange zari border and woven buttis. Bright, festive and photogenic for Diwali pujas and sangeet nights.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: ["Diwali", "Dhanteras"],
        pricePaise: 565000, mrpPaise: 720000, bestseller: true,
        photos: [["raniKatan", "primary", "Model in a rani pink katan silk saree with orange border"]],
        details: sareeDetails({ fabric: "Katan Silk", colour: "Rani Pink", occasion: "Festive", origin: "Varanasi, Uttar Pradesh", weavingTechnique: "Handloom", pattern: "Woven buttis", border: "Contrast orange zari border", zariType: "Gold-tone zari", blouseFabric: "Katan silk", blouseColour: "Pink" }),
        variants: [{ sku: "DEMO-SAR-RNK-01", stockOnHand: 8 }]
    },
    {
        name: "Royal Purple Bhagalpuri Tussar Silk Saree", slug: "royal-purple-bhagalpuri-tussar-silk-saree",
        description: "Woven in Bhagalpur, Bihar, this tussar silk saree has a natural textured sheen, a deep purple body and a broad antique-gold border. Light enough for all-day wear at pujas and festive gatherings.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: ["Chhath"],
        pricePaise: 395000, mrpPaise: 490000,
        photos: [["purpleTussar", "primary", "Model in a purple Bhagalpuri tussar silk saree with gold border"]],
        details: sareeDetails({ fabric: "Tussar Silk", colour: "Purple", occasion: "Festive", origin: "Bhagalpur, Bihar", weavingTechnique: "Handloom", texture: "Natural slub texture", border: "Antique-gold woven border", blouseFabric: "Tussar silk", blouseColour: "Purple" }),
        variants: [{ sku: "DEMO-SAR-TSR-01", stockOnHand: 7 }]
    },
    {
        name: "Midnight Black Zari Georgette Saree", slug: "midnight-black-zari-georgette-saree",
        description: "Fluid black georgette scattered with fine gold zari motifs. Drapes close to the body for an elegant evening look at cocktail parties and receptions.",
        productType: "saree", category: "Sarees", subCategory: "", collections: [],
        pricePaise: 245000, mrpPaise: 320000, fastSelling: true,
        photos: [["blackGeorgette", "primary", "Model in a black georgette saree with gold zari motifs"]],
        details: sareeDetails({ fabric: "Georgette", colour: "Black", occasion: "Party", decorativeWork: "Zari motifs", fabricFeel: "Soft and fluid", blouseFabric: "Georgette", blouseColour: "Black" }),
        variants: [{ sku: "DEMO-SAR-BLK-01", stockOnHand: 2 }]
    },
    {
        name: "Lavender Purple Soft Silk Saree", slug: "lavender-purple-soft-silk-saree",
        description: "Soft silk in shimmering lavender with a self-woven gold pattern and a gold-edged pallu. Lighter than traditional silk, so it is comfortable for long festive days.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: ["Dhanteras"],
        pricePaise: 435000, mrpPaise: 520000,
        photos: [["lavenderSilk", "primary", "Model in a lavender purple soft silk saree"]],
        details: sareeDetails({ fabric: "Soft Silk", colour: "Lavender", occasion: "Festive", pattern: "Self-woven zari pattern", fabricFeel: "Soft and light", blouseFabric: "Soft silk", blouseColour: "Lavender" }),
        variants: [{ sku: "DEMO-SAR-LAV-01", stockOnHand: 5 }]
    },
    {
        name: "Navy Blue Banarasi Silk Saree with Contrast Border", slug: "navy-blue-banarasi-silk-saree",
        description: "Deep navy Banarasi silk with gold paisley buttis and a vivid yellow-and-red border. A striking contrast that works for weddings and festive evenings alike.",
        productType: "saree", category: "Sarees", subCategory: "Silk Sarees", collections: ["Diwali"],
        pricePaise: 625000, mrpPaise: 790000,
        photos: [
            ["navyBanarasi", "primary", "Model in a navy blue Banarasi silk saree with yellow and red border"],
            ["navyBanarasiSeated", "full-saree", "Navy blue Banarasi silk saree shown seated with the full pallu"]
        ],
        details: sareeDetails({ fabric: "Banarasi Silk", colour: "Navy Blue", occasion: "Wedding", origin: "Varanasi, Uttar Pradesh", weavingTechnique: "Handloom", pattern: "Paisley buttis", border: "Yellow and red contrast border", zariType: "Gold-tone zari", blouseFabric: "Silk", blouseColour: "Navy blue" }),
        variants: [{ sku: "DEMO-SAR-NVY-01", stockOnHand: 4 }]
    },
    {
        name: "Magenta Red Art Silk Saree", slug: "magenta-red-art-silk-saree",
        description: "A cheerful magenta-red art silk saree with a woven gold border. Easy to drape and easy on the budget, perfect for pujas, Chhath and family functions.",
        productType: "saree", category: "Sarees", subCategory: "", collections: ["Chhath"],
        pricePaise: 165000, mrpPaise: 210000,
        photos: [["magentaSilk", "primary", "Model in a magenta red art silk saree with gold border"]],
        details: sareeDetails({ fabric: "Art Silk", colour: "Magenta Red", occasion: "Festive", border: "Woven gold border", careInstructions: "Dry clean recommended.", blouseFabric: "Art silk", blouseColour: "Magenta" }),
        variants: [{ sku: "DEMO-SAR-MGN-01", stockOnHand: 15 }]
    },
    {
        name: "Indigo Ikat Print Organza Saree", slug: "indigo-ikat-print-organza-saree",
        description: "Crisp organza printed with an indigo ikat-inspired pattern and soft multicolour bands. Polished enough for the office, light enough for daytime events.",
        productType: "saree", category: "Sarees", subCategory: "", collections: [],
        pricePaise: 289000, mrpPaise: 350000,
        photos: [["indigoOrganza", "primary", "Model in an indigo ikat print organza saree"]],
        details: sareeDetails({ fabric: "Organza", colour: "Indigo", occasion: "Office", printTechnique: "Digital print", pattern: "Ikat-inspired", fabricFeel: "Crisp and sheer", blouseFabric: "Organza", blouseColour: "Indigo" }),
        variants: [{ sku: "DEMO-SAR-IKT-01", stockOnHand: 9 }]
    },
    {
        name: "Crimson Bridal Lehenga with Zari Dupatta", slug: "crimson-bridal-lehenga",
        description: "A traditional crimson bridal lehenga with heavy zari and sequin embroidery, a matching blouse and a bordered net dupatta. Semi-stitched for a custom fit.",
        productType: "lehenga", category: "Lehengas", subCategory: "", collections: [],
        pricePaise: 2450000, mrpPaise: 2999900, bestseller: true,
        photos: [["crimsonLehenga", "primary", "Bride in a crimson lehenga with heavy zari embroidery"]],
        details: { fabric: "Velvet and Net", colour: "Crimson Red", occasion: "Wedding", decorativeWork: "Zari, sequin and zardozi embroidery", whatsIncluded: "Lehenga, blouse fabric and dupatta", careInstructions: "Dry clean only." },
        variants: [
            { sku: "DEMO-LHG-CRM-S", options: { Size: "S" }, stockOnHand: 2 },
            { sku: "DEMO-LHG-CRM-M", options: { Size: "M" }, stockOnHand: 3 },
            { sku: "DEMO-LHG-CRM-L", options: { Size: "L" }, stockOnHand: 1 }
        ]
    },
    {
        name: "Red Zardozi Bridal Lehenga Set", slug: "red-zardozi-bridal-lehenga-set",
        description: "Red bridal lehenga with dense zardozi work on the skirt and blouse, finished with a scalloped dupatta. A regal choice for the wedding day.",
        productType: "lehenga", category: "Lehengas", subCategory: "", collections: [],
        pricePaise: 1890000, mrpPaise: 2250000,
        photos: [["redLehenga", "primary", "Bride in a red zardozi bridal lehenga"]],
        details: { fabric: "Raw Silk", colour: "Red", occasion: "Wedding", decorativeWork: "Zardozi embroidery", whatsIncluded: "Lehenga, blouse fabric and dupatta", careInstructions: "Dry clean only." },
        variants: [
            { sku: "DEMO-LHG-RED-M", options: { Size: "M" }, stockOnHand: 2 },
            { sku: "DEMO-LHG-RED-L", options: { Size: "L" }, stockOnHand: 2 }
        ]
    }
];

const HERO_SLIDES = [
    {
        photo: "bridalVeil", eyebrow: "The wedding edit", title: "Elegance", highlight: "redefined",
        text: "Banarasi, Kanjivaram and bridal lehengas chosen for the biggest day of the year.",
        ctaLabel: "Shop wedding wear", ctaUrl: "/collection?occasion=Wedding"
    },
    {
        photo: "raniKatan", eyebrow: "Festive season", title: "Colours of", highlight: "celebration",
        text: "Rani pink, royal purple and gold: silk sarees for Diwali, Dhanteras and Chhath.",
        ctaLabel: "Shop festive", ctaUrl: "/collection?occasion=Festive"
    },
    {
        photo: "purpleTussar", eyebrow: "Woven in Bihar", title: "Handloom", highlight: "heritage",
        text: "Bhagalpuri tussar and handwoven silks with the texture only a loom can give.",
        ctaLabel: "Shop sarees", ctaUrl: "/category/sarees"
    }
];

const uploadPhoto = async (key, cache) => {
    if (cache.has(key)) return cache.get(key);
    const id = PHOTOS[key];
    const result = await cloudinary.uploader.upload(unsplash(id), {
        folder: DEMO_FOLDER,
        public_id: `unsplash-${id}`,
        overwrite: false,
        resource_type: "image",
        format: "webp"
    });
    cache.set(key, result.secure_url);
    return result.secure_url;
};

const seed = async () => {
    const cache = new Map();
    let created = 0;
    for (const item of PRODUCTS) {
        if (await productModel.exists({ slug: item.slug })) {
            console.log(`skip   ${item.slug} (already exists)`);
            continue;
        }
        const images = [];
        for (const [index, [photo, role, altText]] of item.photos.entries()) {
            images.push({ url: await uploadPhoto(photo, cache), role, altText, order: index });
        }
        const { photos, variants, ...fields } = item;
        const product = await productModel.create({
            ...fields,
            images,
            status: "published",
            legacyData: { demoSeed: true }
        });
        await productVariantModel.insertMany(variants.map(variant => ({
            productId: product._id,
            sku: variant.sku,
            options: variant.options || {},
            stockOnHand: variant.stockOnHand,
            lowStockThreshold: 2,
            active: true
        })));
        created += 1;
        console.log(`create ${item.slug}`);
    }

    const settings = await storefrontSettingsModel.findOne({ key: "primary" });
    if (!settings || (settings.heroSlides || []).length === 0) {
        const heroSlides = [];
        for (const { photo, ...slide } of HERO_SLIDES) heroSlides.push({ ...slide, imageUrl: await uploadPhoto(photo, cache) });
        if (settings) {
            settings.heroSlides = heroSlides;
            await settings.save();
        } else {
            await storefrontSettingsModel.create({ ...defaultStorefrontSettings, key: "primary", heroSlides });
        }
        console.log(`hero   ${heroSlides.length} homepage slides added`);
    } else {
        console.log("hero   skipped (homepage slides already configured)");
    }
    console.log(`Done: ${created} demo product(s) created.`);
};

const removeDemo = async () => {
    const products = await productModel.find({ "legacyData.demoSeed": true }).select("_id slug").lean();
    const ids = products.map(product => product._id);
    const variants = await productVariantModel.deleteMany({ productId: { $in: ids }, sku: /^DEMO-/ });
    await productModel.deleteMany({ _id: { $in: ids } });
    const settings = await storefrontSettingsModel.findOne({ key: "primary" });
    if (settings?.heroSlides?.length) {
        const kept = settings.heroSlides.filter(slide => !slide.imageUrl.includes(`/${DEMO_FOLDER}/`));
        if (kept.length !== settings.heroSlides.length) {
            settings.heroSlides = kept;
            await settings.save();
        }
    }
    const assets = await cloudinary.api.delete_resources_by_prefix(`${DEMO_FOLDER}/`).catch(error => ({ error }));
    console.log(`Removed ${products.length} demo product(s), ${variants.deletedCount} SKU(s)` +
        (assets.error ? "; Cloudinary photos were not deleted (check credentials)." : " and their photos."));
};

const main = async () => {
    for (const key of ["MONGODB_URI", "CLOUDINARY_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_SECRET_KEY"]) {
        if (!process.env[key]) throw new Error(`${key} must be set in backend/.env.`);
    }
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_SECRET_KEY
    });
    await mongoose.connect(process.env.MONGODB_URI, { dbName: "e-commerce" });
    try {
        await (remove ? removeDemo() : seed());
    } finally {
        await mongoose.disconnect();
    }
};

main().catch(error => {
    console.error("Demo seed failed:", error.message);
    process.exitCode = 1;
});
