import { Router } from 'express';
import {
    getSubscribedChannels,
    getUserChannelSubscribers,
    toggleSubscription,
} from "../controllers/subscription.controller.js"
import {verifyJwt} from "../middlewares/auth.middleware.js"
import {validateId} from "../middlewares/validateId.middleware.js"
const router = Router();
router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router
    .route("/c/:channelId")
    .get(validateId("channelId"),getUserChannelSubscribers)
    .post(validateId("channelId"),toggleSubscription);

router.route("/u/:subscriberId").get(validateId("subscriberId"),getSubscribedChannels);

export default router