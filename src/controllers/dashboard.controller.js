import mongoose from "mongoose";
import { Video } from "../models/video.models.js";
import { User } from "../models/user.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const getChannelStats = asyncHandler(async (req, res) => {
  // TODO: Get the channel stats like total video views, total subscribers, total videos, total likes etc.
  const { channelId } = req.params;

  if (!channelId) {
    throw new ApiError(400, "channelId required");
  }

  const stats = await User.aggregate([
    {
      // 1. Find the actual user/channel first
      $match: {
        _id: new mongoose.Types.ObjectId(channelId),
      },
    },
    {
      $facet: {
        // Branch A: Calculate Video & Like stats
        videoData: [
          {
            $lookup: {
              from: "videos",
              localField: "_id",
              foreignField: "owner",
              as: "videos",
            },
          },
          { $unwind: "$videos" }, // Break array to process each video
          {
            $lookup: {
              from: "likes",
              localField: "videos._id",
              foreignField: "video",
              as: "likes",
            },
          },
          {
            $group: {
              _id: null,
              totalVideos: { $sum: 1 },
              totalViews: { $sum: "$videos.views" },
              totalLikes: { $sum: { $size: "$likes" } },
            },
          },
        ],
        // Branch B: Calculate Subscriber stats
        subscriberData: [
          {
            $lookup: {
              from: "subscriptions",
              localField: "_id",
              foreignField: "channel",
              as: "subscribers",
            },
          },
          {
            $group: {
              _id: null,
              totalSubscribers: { $sum: { $size: "$subscribers" } },
            },
          },
        ],
      },
    },
    {
      $project: {
        totalVideos: {
          $ifNull: [{ $arrayElemAt: ["$videoData.totalVideos", 0] }, 0],
        },
        totalViews: {
          $ifNull: [{ $arrayElemAt: ["$videoData.totalViews", 0] }, 0],
        },
        totalLikes: {
          $ifNull: [{ $arrayElemAt: ["$videoData.totalLikes", 0] }, 0],
        },
        totalSubscribers: {
          $ifNull: [
            { $arrayElemAt: ["$subscriberData.totalSubscribers", 0] },
            0,
          ],
        },
      },
    },
  ]);

  return res
    .status(200)
    .json(new ApiResponse(200, stats[0], "Channel stats fetched successfully"));

  //if user doesn't have any videos or subscribers, the above aggregation will return empty arrays,
  //  so we need to handle that case as well by using $ifNull to default to 0 when there are no videos
  //  or subscribers.

  //   const stats = await Video.aggregate([
  //     {
  //       $match: {
  //         owner: new mongoose.Types.ObjectId(channelId),
  //       },
  //     },
  //     {
  //       $facet: {
  //         videoStats: [
  //           {
  //             $lookup: {
  //               from: "likes",
  //               localField: "_id",
  //               foreignField: "video",
  //               as: "videoLikes",
  //             },
  //           },
  //           {
  //             $group: {
  //               _id: null,
  //               totalViews: { $sum: "$views" },
  //               totalVideos: { $sum: 1 },
  //               totalLikes: { $sum: { $size: "$videoLikes" } },
  //             },
  //           },
  //         ],
  //         subscribers:[
  //             {
  //                 $lookup:{
  //                     from:"subscriptions",
  //                     localField: "owner",
  //                     foreignField: "channel",
  //                     as:"allSubscribers"
  //                 }
  //             },{
  //                 $group:{
  //                     _id:null,
  //                     totalSubscribers:{$first:{$size:"$allSubscribers"}}
  //                 }
  //             }
  //         ]
  //       },
  //     },{
  //         $project: {
  //                 // Flattening the arrays into simple numbers
  //                 totalViews: { $arrayElemAt: ["$videoStats.totalViews", 0] },
  //                 totalVideos: { $arrayElemAt: ["$videoStats.totalVideos", 0] },
  //                 totalLikes: { $arrayElemAt: ["$videoStats.totalLikes", 0] },
  //                 totalSubscribers: { $arrayElemAt: ["$subscribers.totalSubscribers", 0] },
  //             }
  //     }
  //   ]);

  //   const finalStats = {
  //         totalViews: stats[0]?.totalViews || 0,
  //         totalVideos: stats[0]?.totalVideos || 0,
  //         totalLikes: stats[0]?.totalLikes || 0,
  //         totalSubscribers: stats[0]?.totalSubscribers || 0,
  //     };

  //     return res
  //         .status(200)
  //         .json(new ApiResponse(200, finalStats, "Channel stats fetched successfully"))
});

const getChannelVideos = asyncHandler(async (req, res) => {
  // TODO: Get all the videos uploaded by the channel
    const { channelId } = req.params;
    const {page = 1, limit = 10} = req.query;
    if (!channelId) {
        throw new ApiError(400, "channelId required");
    }

    const allVideos=Video.aggregate([
        {
            $match:{
                owner: new mongoose.Types.ObjectId(channelId),
                isPublished:true
            }
        },{
            $sort:{createdAt:-1}
        },
        {
            $lookup:{
                from:"users",
                localField:"owner",
                foreignField:"_id",
                as:"ownerDetails",
                pipeline:[
                    {
                        $project:{
                            username:1,
                            avatar:1,
                            fullName:1
                        }
                    }
                ]
            }
        }
    ])

    const options = {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
    };

    const video=await Video.aggregatePaginate(allVideos,options)
    
    if(video.totalDocs===0){
        return res
            .status(200)
            .json(new ApiResponse(200, [], "No videos found for this channel"))
    }

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Channel videos fetched successfully"))

});

export { getChannelStats, getChannelVideos };
