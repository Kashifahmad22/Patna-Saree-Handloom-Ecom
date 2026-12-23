import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    // Raised on a password reset; sessions carrying an older value are signed out.
    tokenVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String },
    passwordResetExpiresAt: { type: Date },
    passwordResetRequestedAt: { type: Date },
    cartData: { type: Object, default: {} }
}, { minimize: false })

userSchema.index({ passwordResetTokenHash: 1 }, { sparse: true })

const userModel = mongoose.models.user || mongoose.model('user',userSchema);

export default userModel