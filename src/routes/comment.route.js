import { Router } from "express";
import {
  addComment,
  deleteComment,
  getVideoComments,
  updateComment,
} from "../controllers/comment.controller.js";
import { verifyJwt } from "../middlewares/auth.middleware.js";
import { validateId } from "../middlewares/validateId.middleware.js";
const router = Router();

router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router
  .route("/:videoId")
  .get(validateId("videoId"), getVideoComments)
  .post(validateId("videoId"), addComment);
router
  .route("/c/:commentId")
  .delete(validateId("commentId"), deleteComment)
  .patch(validateId("commentId"), updateComment);

export default router;
