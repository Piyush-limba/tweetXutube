import { Router } from "express";
import {
  addVideoToPlaylist,
  createPlaylist,
  deletePlaylist,
  getPlaylistById,
  getUserPlaylists,
  removeVideoFromPlaylist,
  updatePlaylist,
} from "../controllers/playlist.controller.js";
import { verifyJwt } from "../middlewares/auth.middleware.js";
import { validateId } from "../middlewares/validateId.middleware.js";
const router = Router();

router.use(verifyJwt); // Apply verifyJWT middleware to all routes in this file

router.route("/").post( createPlaylist);

router
  .route("/:playlistId")
  .get(validateId("playlistId"), getPlaylistById)
  .patch(validateId("playlistId"), updatePlaylist)
  .delete(validateId("playlistId"), deletePlaylist);

router
  .route("/add/:videoId/:playlistId")
  .patch(validateId("videoId"), validateId("playlistId"), addVideoToPlaylist);
router
  .route("/remove/:videoId/:playlistId")
  .patch(
    validateId("videoId"),
    validateId("playlistId"),
    removeVideoFromPlaylist
  );

router.route("/user/:userId").get(getUserPlaylists);

export default router;
