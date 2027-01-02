// The one place that talks to Google Gemini. Every error carries a message the admin can act on.
export const failure = (status, message) => Object.assign(new Error(message), { status });

export const isGeminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

const refusal = async response => {
    const reason = await response.text().catch(() => "");
    console.error("Gemini refused a request:", { status: response.status });
    if (response.status === 429 && /free_tier/i.test(reason)) {
        return failure(503, "Google needs billing for this, or today's free limit is used up. Turn on billing at aistudio.google.com, then try again.");
    }
    if ([402, 429].includes(response.status) && /credits?\b|prepay/i.test(reason)) {
        return failure(503, "The Google AI credit is used up. Add credit at aistudio.google.com, then try again.");
    }
    if (response.status === 429) return failure(503, "The Google AI limit has been reached. Try again in a minute.");
    if ([400, 401, 403].includes(response.status)) return failure(502, "Google did not accept the request. Check GEMINI_API_KEY in the server settings.");
    return failure(502, "Google's AI is busy. Try again in a minute.");
};

// Tries each model in turn, but moves on only when one is overloaded: a busy model has not charged anything.
// Returns the parts of the answer without the model's own drafts.
export const callGemini = async ({ models, request, timeout }) => {
    let response;
    for (const model of models) {
        try {
            response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
                body: JSON.stringify(request),
                signal: AbortSignal.timeout(timeout)
            });
        } catch {
            throw failure(502, "Google's AI did not answer. Try again in a minute.");
        }
        if (response.status !== 503) break;
    }
    if (!response.ok) throw await refusal(response);
    const answer = await response.json().catch(() => ({}));
    return (answer.candidates?.[0]?.content?.parts || []).filter(part => !part.thought);
};

export const imagePart = file => ({ inlineData: { mimeType: file.mimetype, data: file.buffer.toString("base64") } });
