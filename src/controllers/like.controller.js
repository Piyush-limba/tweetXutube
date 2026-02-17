import { Like } from "../models/like.models.js";
import { Comment } from "../models/comment.models.js";
import { Video } from "../models/video.models.js";
import { Tweet } from "../models/tweet.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import mongoose from "mongoose";

const toggleVideoLike = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const userId = req.user?._id;
  //TODO: toggle like on video
  if (!userId) {
    throw new ApiError(401, "You need to sign in to like");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  //if video contain video id and liked by contain user id that mean it is already liked by user
  const existingVideo = await Like.findOne({
    video: videoId,
    likedBy: userId,
  }).select("_id");

  if (existingVideo) {
    //this mean video is liked by this video id
    await Like.findByIdAndDelete(existingVideo._id);
    res
      .status(200)
      .json(new ApiResponse(200, { isLiked: false }, "Unliked successfully"));
  } else {
    const liked = await Like.create({
      video: videoId,
      likedBy: userId,
    });

    if (!liked) {
      throw new ApiError(500, "something went wrong while liked");
    }
    res
      .status(201)
      .json(new ApiResponse(201, { isLiked: true }, "liked successfully"));
  }
});

const toggleCommentLike = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  const userId = req.user?._id;
  //TODO: toggle like on comment

  if (!userId) {
    throw new ApiError(401, "You need to sign in to like comment");
  }

  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new ApiError(404, "Comment not found");
  }

  const existingCommentLike = await Like.findOne({
    comment: commentId,
    likedBy: userId,
  }).select("_id");

  if (existingCommentLike) {
    await Like.findByIdAndDelete(existingCommentLike._id);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { isCommentLiked: false },
          "comment unliked successfully"
        )
      );
  } else {
    const commentLiked = await Like.create({
      comment: commentId,
      likedBy: userId,
    });
    if (!commentId) {
      throw new ApiError(500, "something went wrong while comment like");
    }
    res
      .status(201)
      .json(
        new ApiResponse(
          201,
          { isCommentLiked: true },
          "comment liked successfully"
        )
      );
  }
});

const toggleTweetLike = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  const userId = req.user?._id;
  //TODO: toggle like on tweet
  if (!userId) {
    throw new ApiError(401, "You need to sign in to like tweet");
  }

  const tweet = await Tweet.findById(tweetId);
  if (!tweet) {
    throw new ApiError(404, "Tweet not found");
  }

  const existingTweetLike = await Like.findOne({
    tweet: tweetId,
    likedBy: userId,
  }).select("_id");

  if (existingTweetLike) {
    await Like.findByIdAndDelete(existingTweetLike._id);
    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { isTweetLiked: false },
          "tweet unliked successfully"
        )
      );
  } else {
    const tweetLiked = await Like.create({
      tweet: tweetId,
      likedBy: userId,
    });
    if (!tweetLiked) {
      throw new ApiError(500, "something went wrong while tweet like");
    }
    res
      .status(201)
      .json(
        new ApiResponse(201, { isTweetLiked: true }, "tweet liked successfully")
      );
  }
});

const getLikedVideos = asyncHandler(async (req, res) => {
  //TODO: get all liked videos
  const userId = req.user?._id;

  if (!userId) {
    throw new ApiError(401, "you need to sign in to get all liked videos");
  }

  const likedVideos = await Like.aggregate([
    {
      //get all videos that were liked by user
      $match: {
        likedBy: new mongoose.Types.ObjectId(userId),
        video: { $exists: true },
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "video",
        foreignField: "_id",
        as: "videoDetails",
        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "owner",
              foreignField: "_id",
              as: "ownerDetails",
            },
          },
          { $unwind: "$ownerDetails" },
        ],
      },
    },
    {
      $unwind: "$videoDetails",
    },
    {
      $project: {
        _id: "$videoDetails._id",
        title: "$videoDetails.title",
        thumbnail: "$videoDetails.thumbnail",
        duration: "$videoDetails.duration",
        views: "$videoDetails.views",
        createdAt: "$videoDetails.createdAt",
        owner: {
        _id: "$videoDetails.ownerDetails._id",
        username: "$videoDetails.ownerDetails.username",
        fullName: "$videoDetails.ownerDetails.fullName",
        avatar: "$videoDetails.ownerDetails.avatar",
      }
      },
    },
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        likedVideos,
        likedVideos.length === 0
          ? "You haven't liked any videos yet"
          : "Liked videos fetched successfully"
      )
    );
});

export { toggleCommentLike, toggleTweetLike, toggleVideoLike, getLikedVideos };
