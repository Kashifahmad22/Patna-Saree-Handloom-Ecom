import { createHmac, timingSafeEqual } from "node:crypto";

// Links in marketing emails must work without signing in and must not reveal or accept someone else's address,
// so each one carries the subscriber's id and a signature only this server can make.
const sign = id => createHmac("sha256", process.env.JWT_SECRET).update(`newsletter-unsubscribe:${id}`).digest("hex");

export const createUnsubscribeToken = id => `${id}.${sign(String(id))}`;

export const readUnsubscribeToken = token => {
    const match = typeof token === "string" && /^([0-9a-f]{24})\.([0-9a-f]{64})$/.exec(token);
    if (!match) return "";
    return timingSafeEqual(Buffer.from(match[2], "hex"), Buffer.from(sign(match[1]), "hex")) ? match[1] : "";
};
