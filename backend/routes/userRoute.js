import express from 'express';
import { loginUser,registerUser,adminLogin,forgotPassword,resetPassword } from '../controllers/userController.js';
import { createAuthLimiter, createRegisterLimiter, createPasswordResetLimiter, createAdminLoginLimiter } from '../middleware/rateLimiters.js';

const userRouter = express.Router();
const authRateLimit = createAuthLimiter();
const registerRateLimit = createRegisterLimiter();
const passwordResetLimit = createPasswordResetLimiter();
const adminLoginLimit = createAdminLoginLimiter();

userRouter.post('/register',registerRateLimit,registerUser)
userRouter.post('/login',authRateLimit,loginUser)
userRouter.post('/forgot-password',passwordResetLimit,forgotPassword)
userRouter.post('/reset-password',passwordResetLimit,resetPassword)
userRouter.post('/admin',adminLoginLimit,adminLogin)

export default userRouter;