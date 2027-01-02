import { readFile } from "node:fs/promises";
import { callGemini, failure, imagePart } from "./gemini.js";

// Turns plain photos of a product into finished shop pictures in one fixed house style.
// The same style picture and the same words go with every request, so all products look like one shop.
const style = name => new URL(`../assets/studio/${name}.jpg`, import.meta.url);

// Backgrounds of the shop. Each is fixed in words, so every product photographed in one looks like the same place.
export const SETS = Object.freeze({
    haveli: {
        style: style("courtyard"),
        prompt: "BACKGROUND: the haveli courtyard of the STYLE picture. Carved sandstone arches and pillars, marigold garlands, a brass urli with flower petals and small lit diyas, stone floor, warm late-afternoon light."
    },
    gold: {
        prompt: "BACKGROUND: an indoor set. A wall of heavy antique-gold silk curtains in deep soft folds, thin strings of white jasmine and marigold hanging at the far left and right, one tall brass oil lamp with small flames on each side, a low carved dark-wood table at the edge, a worn maroon and ivory Indian carpet with a few rose petals."
    },
    maroon: {
        prompt: "BACKGROUND: an indoor set. A plain deep-maroon wall with a soft pool of light behind her, one carved dark-wood pillar at the side, maroon velvet bolsters with antique-gold piping low at the edge, a brass urli with rose petals and two small lit diyas, a dark polished floor with a maroon and gold Indian carpet."
    },
    jasmine: {
        prompt: "BACKGROUND: an indoor set. A hand-painted backdrop in misty deep sage green, fading darker to the corners, long separate strings of white jasmine buds with a small red rose at the end hanging at the left and right, a low brass lamp at the edge, a plain dark stone floor."
    }
});

export const SCENES = Object.freeze({
    main: {
        inSet: true,
        prompt: "PICTURE: the main picture of the product. She stands turned slightly to one side, hands resting together at the waist, calm warm smile to the camera. The pallu comes over her shoulder and falls open in front of her to the floor at one side, flat enough that its whole design and both borders can be read, its end resting lightly on the floor. Full figure; she fills about nine tenths of the height, with a little space above the hair and below the hem."
    },
    seated: {
        inSet: true,
        prompt: "PICTURE: she sits at ease on a low carved wooden seat, body turned a little to the side, one hand resting on her knee, a gentle look slightly past the camera. The pallu is spread across her lap and down towards the camera, so that its design fills the lower half of the picture. From above the hair to just below the knees, closer than a full-figure picture."
    },
    studio: {
        style: style("studio"),
        prompt: "PICTURE: the plain studio of the STYLE picture. Seamless warm ivory background, even soft light, a faint shadow on the floor and nothing else. She stands straight facing the camera, one hand at the waist, so that the body, pleats, border and the falling pallu can all be seen. Full figure, from above the hair to below the hem."
    },
    border: {
        style: style("closeup"),
        prompt: "PICTURE: a close-up like the STYLE picture. Only the fabric from waist to knee and her hand with gold bangles resting on it; no face. The border runs through the middle of the picture and the body design and pleats are beside it. Sharp enough to see the surface of the cloth, soft light from one side that shows the texture."
    },
    pallu: {
        inSet: true,
        prompt: "PICTURE: seen from behind. She stands with her back to the camera and her face turned slightly to one side, hair in a low bun with white gajra. The pallu hangs open and flat from her shoulder, so that its whole design is seen from top to bottom. Full figure."
    }
});

const RULES = [
    "Make one finished product photograph for a traditional Indian clothing shop, as good as a printed festive catalogue.",
    "The PRODUCT photos show the real piece that a customer will receive. The STYLE picture shows only how our shop photographs.",
    "Most important: the product must be exactly the one in the PRODUCT photos. Keep the same colour and shade, the same motifs in the same size and spacing, the same border design and width, the same pallu design and the same shine. Do not add, remove, simplify or improve any design. Correct only what poor lighting, folds and creases did to the photo.",
    "From the STYLE picture take the same kind of model and the natural way the cloth falls: an adult Indian woman about thirty, graceful, soft natural make-up, small bindi, black hair in a low bun with white gajra. Jewellery in antique gold: a broad necklace close to the neck, jhumkas, a stack of bangles on both wrists, one ring. It stays clear of the product. Ignore the saree in the STYLE picture completely: none of its colour, motifs or border may appear.",
    "LIGHT: one large soft light from the front left, warm and directional, so that metallic threads catch the light and the folds have depth, and a fainter light from behind that separates her from the background. The product is the brightest and sharpest thing in the picture; any background is darker and slightly out of focus. The true colour of the product must not take a tint from the background.",
    "Any objects stay low and at the edges, never in front of the product and never more than named. Camera at chest height, a short telephoto view, straight upright lines.",
    "It must look like a real photograph: natural skin, correct hands, cloth that falls with its real weight.",
    "No text, logo, watermark, frame, collage or second person."
];

export const buildStudioRequest = async ({ photos, scene, set = "haveli", productType, note }) => {
    const background = SCENES[scene].inSet ? SETS[set] : null;
    // Without a picture of its own, a background is set by its words; the plain studio picture then shows only the model.
    const styleFile = { mimetype: "image/jpeg", buffer: await readFile(SCENES[scene].style || background.style || SCENES.studio.style) };
    const garment = productType === "saree"
        ? "PRODUCT: a saree. Drape it in the classic nivi way with neat pleats. If the photos show a blouse piece, make the blouse from it; otherwise use a plain half-sleeve blouse in the main colour of the saree."
        : "PRODUCT: Indian ethnic wear. Show it worn the way this kind of garment is worn, complete and correctly fitted.";
    return {
        contents: [{
            role: "user",
            parts: [
                { text: RULES.join("\n") },
                { text: "PRODUCT photos:" }, ...photos.map(imagePart),
                { text: "STYLE picture:" }, imagePart(styleFile),
                { text: [garment, note ? `The shop says about the product: "${note}"` : "", background?.prompt, background && !background.style ? "The STYLE picture has a plain background; do not use that background." : "", SCENES[scene].prompt].filter(Boolean).join("\n") }
            ]
        }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:4", imageSize: "2K" } }
    };
};

export const drawStudioPhoto = async request => {
    // One attempt only: a picture that was made but arrived late is still charged.
    const parts = await callGemini({ models: [process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3"], request, timeout: 150_000 });
    const picture = parts.find(part => /^image\/(?:png|jpeg|webp)$/.test(part.inlineData?.mimeType))?.inlineData;
    if (!picture) throw failure(502, "Google did not make this picture. Try again, or use clearer photos.");
    return { mimetype: picture.mimeType, buffer: Buffer.from(picture.data, "base64") };
};
