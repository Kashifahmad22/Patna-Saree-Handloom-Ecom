import storefrontSettingsModel from "../models/storefrontSettingsModel.js";

// One-time replacement of the three demo homepage banners. Afterwards, edit them in the admin panel.
// The pictures are the store's own artwork, in frontend/public/art.
export const OLD_SLIDES = [
    {
        imageUrl: "https://res.cloudinary.com/ilkvzjv6/image/upload/v1796755866/patna-saree-handloom/demo/unsplash-1600685890506-593fdf55949b.webp",
        text: "Banarasi, Kanjivaram and bridal lehengas chosen for the biggest day of the year."
    },
    {
        imageUrl: "https://res.cloudinary.com/ilkvzjv6/image/upload/v1796755848/patna-saree-handloom/demo/unsplash-1617627143750-d86bc21e42bb.webp",
        text: "Rani pink, royal purple and gold: silk sarees for Diwali, Dhanteras and Chhath."
    },
    {
        imageUrl: "https://res.cloudinary.com/ilkvzjv6/image/upload/v1796755849/patna-saree-handloom/demo/unsplash-1610030469983-98e550d6193c.webp",
        text: "Bhagalpuri tussar and handwoven silks with the texture only a loom can give."
    }
];

export const NEW_SLIDES = [
    {
        imageUrl: "https://frontend-omega-red-85.vercel.app/art/hero-drape.webp",
        eyebrow: "The saree edit",
        title: "Drapes for",
        highlight: "every occasion",
        text: "Sarees and ethnic wear for weddings, festivals and the days in between.",
        ctaLabel: "Shop the collection",
        ctaUrl: "/collection"
    },
    {
        imageUrl: "https://frontend-omega-red-85.vercel.app/art/hero-stack.webp",
        eyebrow: "Pay online",
        title: "5% off,",
        highlight: "straight away",
        text: "Pay in full online and the discount comes off at checkout. Prefer cash? Pay 30% now and the rest on delivery.",
        ctaLabel: "Start shopping",
        ctaUrl: "/collection"
    },
    {
        imageUrl: "https://frontend-omega-red-85.vercel.app/art/hero-silks.webp",
        eyebrow: "Delivery across India",
        title: "Need help",
        highlight: "choosing?",
        text: "Ask us about fabric, colour or draping before you order.",
        ctaLabel: "Talk to us",
        ctaUrl: "/contact"
    }
];

export const applyHeroBannerUpdate = async () => {
    try {
        // Matches only if all three are still the demo banners, so the owner's own edits are never replaced.
        const filter = { key: "primary", heroSlides: { $size: OLD_SLIDES.length }, heroBannerUpdate: { $exists: false } };
        OLD_SLIDES.forEach(({ imageUrl, text }, index) => {
            filter[`heroSlides.${index}.imageUrl`] = imageUrl;
            filter[`heroSlides.${index}.text`] = text;
        });
        const result = await storefrontSettingsModel.collection.updateOne(filter, [
            { $set: { heroBannerUpdate: { at: "$$NOW", previous: "$heroSlides" } } },
            { $set: { heroSlides: { $literal: NEW_SLIDES } } }
        ]);
        return result.modifiedCount === 1;
    } catch (error) {
        console.error("Homepage banner update failed:", { name: error.name || "Error" });
        return false;
    }
};
