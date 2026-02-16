import { Router } from 'express';
import {
    createTweet,
    deleteTweet,
    getUserTweets,
    updateTweet,
} from "../controllers/tweet.controller.js"
import {verifyJwt} from "../middlewares/auth.middleware.js"
import {validateId} from "../middlewares/validateId.middleware.js"
const router = Router();
router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router.route("/").post(createTweet);
router.route("/user/:userId").get(validateId("userId"),getUserTweets);
router.route("/:tweetId").patch(validateId("tweetId"),updateTweet).delete(validateId("tweetId"),deleteTweet);

export default router