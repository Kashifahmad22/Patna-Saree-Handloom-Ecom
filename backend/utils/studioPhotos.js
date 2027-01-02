import { readFile } from "node:fs/promises";
import { callGemini, failure, imagePart } from "./gemini.js";

// Turns plain photos of a product into finished shop pictures in one fixed house style.
// The same style picture and the same words go with every request, so all products look like one shop.
const style = name => new URL(`../assets/studio/${name}.jpg`, import.meta.url);

export const SCENES = Object.freeze({
    courtyard: {
        style: style("courtyard"),
        prompt: "SCENE: the haveli courtyard of the STYLE picture. Carved sandstone arches and pillars, marigold garlands, a brass urli with flower petals and small lit diyas, stone floor, warm soft late-afternoon light. She stands facing the camera at a slight angle and holds the pallu out to one side, so that its design is seen open and flat. Full figure, from above the hair to below the hem, with space around her."
    },
    studio: {
        style: style("studio"),
        prompt: "SCENE: the plain studio of the STYLE picture. Seamless warm ivory background, even soft light, a faint shadow on the floor and nothing else. She stands straight facing the camera, one hand at the waist, so that the body, pleats, border and the falling pallu can all be seen. Full figure, from above the hair to below the hem."
    },
    border: {
        style: style("closeup"),
        prompt: "SCENE: a close-up like the STYLE picture. Only the fabric from waist to knee and her hand with gold bangles resting on it; no face. The border runs through the middle of the picture and the body design and pleats are beside it. Sharp enough to see the surface of the cloth, soft side light."
    },
    pallu: {
        style: style("courtyard"),
        prompt: "SCENE: the haveli courtyard of the STYLE picture, seen from behind. She stands with her back to the camera and her face turned slightly to one side, hair in a low bun with white gajra. The pallu hangs open and flat from her shoulder, so that its whole design is seen from top to bottom. Full figure."
    }
});

const RULES = [
    "Make one finished product photograph for a traditional Indian clothing shop.",
    "The PRODUCT photos show the real piece that a customer will receive. The STYLE picture shows only how our shop photographs.",
    "Most important: the product must be exactly the one in the PRODUCT photos. Keep the same colour and shade, the same motifs in the same size and spacing, the same border design and width, the same pallu design and the same shine. Do not add, remove, simplify or improve any design. Correct only what poor lighting, folds and creases did to the photo.",
    "From the STYLE picture take the place, the light, the camera distance, the pose and the same kind of model: an adult Indian woman about thirty, graceful, soft natural make-up, small bindi, black hair in a low bun with white gajra, gold jhumkas, a fine gold necklace and gold bangles. Ignore the saree in the STYLE picture completely: none of its colour, motifs or border may appear.",
    "It must look like a real photograph: natural skin, correct hands, cloth that falls with its real weight. Colours around the product stay warm and quiet (sandstone, ivory, antique gold, marigold), so that the product stands out.",
    "No text, logo, watermark, frame, collage or second person."
];

export const buildStudioRequest = async ({ photos, scene, productType, note }) => {
    const styleFile = { mimetype: "image/jpeg", buffer: await readFile(SCENES[scene].style) };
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
                { text: [garment, note ? `The shop says about the product: "${note}"` : "", SCENES[scene].prompt].filter(Boolean).join("\n") }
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
