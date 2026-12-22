import Razorpay from "razorpay";

// The declared mode must match the key, so live keys never run by accident and test keys never pass as live.
const KEY_PREFIXES = new Map([["test", "rzp_test_"], ["live", "rzp_live_"]]);

export const getRazorpayConfig = (environment = process.env) => {
    const mode = environment.RAZORPAY_MODE?.trim();
    const keyId = environment.RAZORPAY_KEY_ID?.trim();
    const keySecret = environment.RAZORPAY_KEY_SECRET?.trim();
    const webhookSecret = environment.RAZORPAY_WEBHOOK_SECRET?.trim();
    const prefix = KEY_PREFIXES.get(mode);

    if (!prefix || !keyId?.startsWith(prefix) || !keySecret || !webhookSecret) return null;
    return { mode, keyId, keySecret, webhookSecret };
};

export const isRazorpayConfigured = (environment = process.env) => getRazorpayConfig(environment) !== null;

// Test mode completes checkout without taking money, so it never counts as ready to trade.
export const isRazorpayLive = (environment = process.env) => getRazorpayConfig(environment)?.mode === "live";

export const createRazorpayClient = (environment = process.env) => {
    const config = getRazorpayConfig(environment);
    if (!config) {
        throw Object.assign(new Error("Razorpay configuration is incomplete."), { status: 503 });
    }
    return new Razorpay({ key_id: config.keyId, key_secret: config.keySecret });
};
