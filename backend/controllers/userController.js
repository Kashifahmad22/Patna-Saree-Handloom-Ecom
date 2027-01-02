import { createHash, randomBytes } from "node:crypto";
import validator from "validator";
import bcrypt from "bcrypt"
import jwt from 'jsonwebtoken'
import userModel from "../models/userModel.js";
import {
    MAX_PASSWORD_BYTES,
    adminPasswordMark,
    isAdminAuthConfigured,
    passwordExceedsBcryptLimit,
    verifyAdminCredentials
} from "../utils/adminCredentials.js";
import { emailProvider, loadSettings } from "../utils/notifications/index.js";
import { buildPasswordResetEmail } from "../utils/notifications/templates.js";
import { defaultStorefrontSettings } from "../utils/storefrontSettings.js";

const RESET_LINK_MINUTES = 30;
const RESET_COOLDOWN_MS = 2 * 60 * 1000;
const hashResetToken = token => createHash("sha256").update(token).digest("hex");


const createToken = (user) => {
    return jwt.sign({ id: user._id, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: "7d" })
}

// Route for user login
const loginUser = async (req, res) => {
    try {

        const { email, password } = req.body || {};
        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ success: false, message: "Email and password are required." });
        }

        const user = await userModel.findOne({ email: email.trim().toLowerCase() });

        if (!user) {
            return res.status(401).json({ success: false, message: "Invalid credentials." })
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (isMatch) {

            const token = createToken(user)
            res.json({ success: true, token })

        }
        else {
            res.status(401).json({ success: false, message: 'Invalid credentials.' })
        }

    } catch (error) {
        console.error("User login failed:", { name: error.name || "Error" });
        res.status(500).json({ success: false, message: "Unable to sign in." })
    }
}

// Route for user register
const registerUser = async (req, res) => {
    try {

        const { name, email, password } = req.body || {};
        if (typeof name !== "string" || !name.trim() ||
            typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ success: false, message: "Name, email, and password are required." });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!validator.isEmail(normalizedEmail)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email." })
        }
        if (password.length < 8) {
            return res.status(400).json({ success: false, message: "Password must contain at least 8 characters." })
        }

        if (passwordExceedsBcryptLimit(password)) {
            return res.status(400).json({ success: false, message: "This password is too long. Please use a shorter one." })
        }

        const exists = await userModel.findOne({ email: normalizedEmail });
        if (exists) {
            return res.status(409).json({ success: false, message: "User already exists." })
        }

        // hashing user password
        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(password, salt)

        const newUser = new userModel({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        })

        const user = await newUser.save()

        const token = createToken(user)

        res.json({ success: true, token })

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: "User already exists." })
        }
        console.error("User registration failed:", { name: error.name || "Error" });
        res.status(500).json({ success: false, message: "Unable to create the account." })
    }
}

// Route for admin login
const adminLogin = async (req, res) => {
    try {
        
        const {email,password,remember} = req.body || {}

        if (!isAdminAuthConfigured()) {
            return res.status(503).json({ success: false, message: "Admin sign-in is not configured." })
        }
        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ success: false, message: "Email and password are required." })
        }
        if (passwordExceedsBcryptLimit(password)) {
            return res.status(400).json({ success: false, message: `Password must be ${MAX_PASSWORD_BYTES} bytes or fewer.` })
        }

        if (await verifyAdminCredentials(email, password)) {
            // Seven days only when the owner chose to stay signed in on their own phone.
            const token = jwt.sign({ role: "admin", mark: adminPasswordMark() }, process.env.JWT_SECRET, { expiresIn: remember === true ? "7d" : "1h" });
            res.json({success:true,token})
        } else {
            res.status(401).json({success:false,message:"Invalid credentials."})
        }

    } catch (error) {
        console.error("Admin login failed:", { name: error.name || "Error" });
        res.status(500).json({ success: false, message: "Unable to sign in." })
    }
}


// Always answers the same way, before looking the account up, so neither the reply nor its timing shows
// whether an email is registered.
const forgotPassword = async (req, res) => {
    const email = req.body?.email;
    if (typeof email !== "string" || !validator.isEmail(email.trim())) {
        return res.status(400).json({ success: false, message: "Please enter a valid email." });
    }
    if (!emailProvider.isConfigured()) {
        return res.status(503).json({
            success: false,
            code: "EMAIL_UNAVAILABLE",
            message: "Password reset by email is not available right now. Please contact us for help."
        });
    }
    res.json({
        success: true,
        message: `If an account exists for this email, a reset link is on its way. It expires in ${RESET_LINK_MINUTES} minutes.`
    });

    try {
        const now = new Date();
        const token = randomBytes(32).toString("hex");
        const tokenHash = hashResetToken(token);
        const user = await userModel.findOneAndUpdate({
            email: email.trim().toLowerCase(),
            $or: [
                { passwordResetRequestedAt: null },
                { passwordResetRequestedAt: { $lte: new Date(now.getTime() - RESET_COOLDOWN_MS) } }
            ]
        }, {
            $set: {
                passwordResetTokenHash: tokenHash,
                passwordResetExpiresAt: new Date(now.getTime() + RESET_LINK_MINUTES * 60 * 1000),
                passwordResetRequestedAt: now
            }
        }).select("name email").lean();
        if (!user) return;
        try {
            const settings = await loadSettings();
            await emailProvider.send({
                to: user.email,
                ...buildPasswordResetEmail({
                    name: user.name,
                    // The token sits in the fragment, which browsers never send to servers or in referrers.
                    resetUrl: `${settings.siteUrl}/reset-password#token=${token}`,
                    brandName: settings.brandName || defaultStorefrontSettings.brand.publicName,
                    minutes: RESET_LINK_MINUTES
                })
            });
        } catch (error) {
            await userModel.updateOne({ _id: user._id, passwordResetTokenHash: tokenHash }, {
                $unset: { passwordResetTokenHash: "", passwordResetExpiresAt: "", passwordResetRequestedAt: "" }
            });
            throw error;
        }
    } catch (error) {
        console.error("Password reset email failed:", { name: error.name || "Error", code: error.code });
    }
}

const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body || {};
        const invalidLink = () => res.status(400).json({
            success: false,
            code: "RESET_LINK_INVALID",
            message: "This reset link is invalid or has expired. Please request a new one."
        });
        if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return invalidLink();
        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({ success: false, message: "Password must contain at least 8 characters." });
        }
        if (passwordExceedsBcryptLimit(password)) {
            return res.status(400).json({ success: false, message: `Password must be ${MAX_PASSWORD_BYTES} bytes or fewer.` });
        }

        const live = { passwordResetTokenHash: hashResetToken(token), passwordResetExpiresAt: { $gt: new Date() } };
        if (!await userModel.findOne(live).select("_id").lean()) return invalidLink();
        const hashedPassword = await bcrypt.hash(password, 10);
        // Matching the token again in the update makes the link single-use even for simultaneous requests.
        const updated = await userModel.updateOne(live, {
            $set: { password: hashedPassword },
            $inc: { tokenVersion: 1 },
            $unset: { passwordResetTokenHash: "", passwordResetExpiresAt: "", passwordResetRequestedAt: "" }
        });
        if (updated.modifiedCount !== 1) return invalidLink();
        return res.json({ success: true, message: "Your password has been changed. Please sign in." });
    } catch (error) {
        console.error("Password reset failed:", { name: error.name || "Error" });
        return res.status(500).json({ success: false, message: "Unable to reset the password." });
    }
}

export { loginUser, registerUser, adminLogin, forgotPassword, resetPassword }
