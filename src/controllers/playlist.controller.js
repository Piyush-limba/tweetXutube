import { Video } from "../models/video.models.js";
import { Playlist } from "../models/playlist.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import mongoose from "mongoose";

const createPlaylist = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const userId = req.user?._id;
  //TODO: create playlist
  if (!name || !description) {
    throw new ApiError(400, "Name and description are required");
  }
  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const playlist = await Playlist.create({
    name,
    description,
    owner: userId,
  });

  if (!playlist) {
    throw new ApiError(500, "Failed to create playlist");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, playlist, "Playlist created successfully"));
});

const getUserPlaylists = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  //TODO: get user playlists
  if (!userId) {
    throw new ApiError(400, "userId is required ");
  }

  const userPlaylist = await Playlist.aggregate([
    {
      $match: {
        owner: new mongoose.Types.ObjectId(userId),
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "videos",
        foreignField: "_id",
        as: "videodetails",
        pipeline: [
          {
            $project: {
              title: 1,
              thumbnail: 1,
              views: 1,
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "owner",
        pipeline: [
          {
            $project: {
              username: 1,
              avatar: 1,
              fullName: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: "$owner",
    },
    {
      $project: {
        name: 1,
        description: 1,
        videos: "$videodetails",
        owner: 1,
      },
    },
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(200, userPlaylist, "User playlists fetched successfully")
    );
});

const getPlaylistById = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;
  //TODO: get playlist by id
  if (!playlistId) {
    throw new ApiError(400, "playlistId is required");
  }

  const playlist = await Playlist.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(playlistId),
      },
    },
    {
      // 1. Fetch video details for all IDs in the videos array
      $lookup: {
        from: "videos",
        localField: "videos",
        foreignField: "_id",
        as: "videos",
        pipeline: [
          {
            $match: {
              isPublished: true,
            },
          },
          {
            // 2. For each video, get its creator's info
            $lookup: {
              from: "users",
              localField: "owner",
              foreignField: "_id",
              as: "owner",
              pipeline: [
                {
                  $project: {
                    fullName: 1,
                    username: 1,
                    avatar: 1,
                  },
                },
              ],
            },
          },
          {
            $addFields: {
              owner: { $first: "$owner" },
            },
          },
        ],
      },
    },
    {
      // 3. Get the Playlist creator's info
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "owner",
        pipeline: [
          {
            $project: {
              fullName: 1,
              username: 1,
              avatar: 1,
            },
          },
        ],
      },
    },
    {
      $addFields: {
        owner: { $first: "$owner" },
      },
    },
  ]);

  if (!playlist.length) {
    throw new ApiError(404, "Playlist not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, playlist[0], "Playlist fetched successfully"));
});

const addVideoToPlaylist = asyncHandler(async (req, res) => {
  const { playlistId, videoId } = req.params;
  const userId = req.user?._id;

  if (!userId) {
    throw new ApiError(403, "you need to sign in to add video");
  }

  if (!playlistId || !videoId) {
    throw new ApiError(400, "playlistId and videoId are required");
  }

  const playlist = await Playlist.findById(playlistId);

  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  // 3. Security: Check if the logged-in user owns this playlist
  if (playlist.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "Unauthorized: You don't own this playlist");
  }

  // 4. Update the document in memory (no second findById query needed!)
  // We check if the video is already there to avoid duplicates
  if (playlist.videos.map((v) => v.toString()).includes(videoId)) {
    return res
      .status(200)
      .json(new ApiResponse(200, playlist, "Video already exists in playlist"));
  }

  playlist.videos.push(videoId);
  await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(200, playlist, "Video added to playlist successfully")
    );
});

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
  const { playlistId, videoId } = req.params;
  // TODO: remove video from playlist
  const userId = req.user?._id;

  if (!playlistId || !videoId) {
    throw new ApiError(400, "playlistId and videoId are required");
  }

  // 2. Find the playlist
  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  // 3. Security: Check Ownership
  if (playlist.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "Unauthorized: You don't own this playlist");
  }

  // 4. Remove the video ID from the array
  // We filter out the ID that matches videoId
  const originalLength = playlist.videos.length;
  playlist.videos = playlist.videos.filter(
    (v) => v.toString() !== videoId.toString()
  );

  // Optional: Check if the video was actually in the playlist to begin with
  if (playlist.videos.length === originalLength) {
    throw new ApiError(404, "Video not found in playlist");
  }

  // 5. Save the updated playlist
  await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(200, playlist, "Video removed from playlist successfully")
    );
});

const deletePlaylist = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;
  // TODO: delete playlist
  const userId = req.user?._id;

  // 1. Find the playlist
  const playlist = await Playlist.findById(playlistId);

  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  // 2. Security Check: Only the owner can delete
  if (playlist.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "Unauthorized: You don't own this playlist");
  }

  // 3. Perform the deletion
  await Playlist.findByIdAndDelete(playlistId);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Playlist deleted successfully"));
});

const updatePlaylist = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;
  const { name, description } = req.body;
  //TODO: update playlist
  const userId = req.user?._id;

  // 2. Find the playlist
  const playlist = await Playlist.findById(playlistId);

  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  // 3. Security: Check Ownership
  if (playlist.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "Unauthorized: You don't own this playlist");
  }

  // 4. Update the fields
  if (name) playlist.name = name;
  if (description) playlist.description = description;

  const updatedPlaylist = await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(200, updatedPlaylist, "Playlist updated successfully")
    );
});

export {
  createPlaylist,
  getUserPlaylists,
  getPlaylistById,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  deletePlaylist,
  updatePlaylist,
};
