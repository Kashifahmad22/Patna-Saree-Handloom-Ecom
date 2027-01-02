import jwt from "jsonwebtoken";
import { adminPasswordMark } from "../utils/adminCredentials.js";

const adminAuth = (req, res, next) => {
    const token = req.headers.token;
    if (!token) {
        return res.status(401).json({ success: false, message: "Admin authentication required." });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.role !== "admin") {
            return res.status(403).json({ success: false, message: "Admin access required." });
        }
        if (decoded.mark !== adminPasswordMark()) {
            return res.status(401).json({ success: false, message: "Admin session expired or invalid." });
        }
        req.auth = { role: "admin" };
        return next();
    } catch {
        return res.status(401).json({ success: false, message: "Admin session expired or invalid." });
    }
};

export default adminAuth;
