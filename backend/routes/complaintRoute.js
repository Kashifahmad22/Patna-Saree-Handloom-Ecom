import express from "express";
import { createComplaintLimiter, createComplaintTrackLimiter } from "../middleware/rateLimiters.js";
import { createComplaint, trackComplaint } from "../controllers/complaintController.js";

const complaintRouter = express.Router();

complaintRouter.post("/", createComplaintLimiter(), createComplaint);
complaintRouter.post("/track", createComplaintTrackLimiter(), trackComplaint);

export default complaintRouter;
