import { Router } from 'express';
import {
    getChannelStats,
    getChannelVideos,
} from "../controllers/dashboard.controller.js"
import {verifyJwt} from "../middlewares/auth.middleware.js"
import {validateId} from "../middlewares/validateId.middleware.js"
const router = Router();

router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router.route("/stats/:channelId").get(validateId("channelId"), getChannelStats);
router.route("/videos/:channelId").get(validateId("channelId"), getChannelVideos);

export default router