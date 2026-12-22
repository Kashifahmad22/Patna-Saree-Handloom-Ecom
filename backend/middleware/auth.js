import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";

const signedOut = res =>
    res.status(401).json({ success: false, message: "Session expired or invalid. Please sign in again." });

const authUser = async (req, res, next) => {
    const token = req.headers.token;
    if (!token) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return signedOut(res);
    }
    if (!decoded.id || decoded.role === "admin") {
        return res.status(401).json({ success: false, message: "Invalid user token." });
    }

    // A password reset raises tokenVersion, which ends sessions issued before it. Tokens from before
    // versions existed count as version 0.
    let user;
    try {
        user = await userModel.findById(decoded.id).select("tokenVersion").lean();
    } catch (error) {
        console.error("Session check failed:", { name: error.name || "Error" });
        return res.status(503).json({ success: false, message: "Unable to check your session. Please try again." });
    }
    if (!user || (decoded.v || 0) !== (user.tokenVersion || 0)) return signedOut(res);

    req.auth = { userId: decoded.id, role: "customer" };
    return next();
};

export default authUser;
