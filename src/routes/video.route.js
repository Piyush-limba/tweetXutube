import { Router } from 'express';
import {
    deleteVideo,
    getAllVideos,
    getVideoById,
    publishAVideo,
    togglePublishStatus,
    updateVideo,
} from "../controllers/video.controller.js"
import {verifyJwt} from "../middlewares/auth.middleware.js"
import { validateId } from "../middlewares/validateId.middleware.js";
import {upload} from "../middlewares/multer.middleware.js"

const router = Router();
router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router
    .route("/")
    .get(getAllVideos)
    .post(
        upload.fields([
            {
                name: "videoFile",
                maxCount: 1,
            },
            {
                name: "thumbnail",
                maxCount: 1,
            },
            
        ]),
        publishAVideo
    );

router
    .route("/:videoId")
    .get(validateId("videoId"),getVideoById)
    .delete(validateId("videoId"),deleteVideo)
    .patch(upload.single("thumbnail"), validateId("videoId"), updateVideo);

router.route("/toggle/publish/:videoId").patch(validateId("videoId"),togglePublishStatus);

export default router