import mongoose, { isValidObjectId } from "mongoose"
import {Tweet} from "../models/tweet.models.js"
import {Like} from "../models/like.models.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"

const createTweet = asyncHandler(async (req, res) => {
    //TODO: create tweet
    const {content}=req.body

    if(!req.user?._id){
        throw new ApiError(401,"Unauthorized, Please sign in to tweet")
    }

    if(!content.trim()){
        throw new ApiError(400,"required message")
    }

    const tweet=await Tweet.create({
        content,
        owner:req.user._id
    })

    if (!tweet) {
        throw new ApiError(500, "Something went wrong while creating the tweet");
    }

    res.status(201).json(new ApiResponse(201,tweet,"tweet succussfully created"))
})

const getUserTweets = asyncHandler(async (req, res) => {
    // TODO: get user tweets
    const {userId}=req.params
    if(!req.user?._id){
        throw new ApiError(401,"Unauthorized, Please login to get all tweets")
    }

    const userTweets=await Tweet.aggregate([
        {
            $match:{
                owner:new mongoose.Types.ObjectId(userId)
            }
        },
        {
        // 2. Lookup likes for each tweet
            $lookup: {
            from: "likes",
            localField: "_id",
            foreignField: "tweet",
            as: "likes"
            }
        },
        {
        // 3. Add dynamic fields (The magic happens here)
        $addFields: {
            likesCount: { $size: "$likes" },
            // Check if the current user's ID exists in the likes array
            isLiked: {
                $cond: {
                    if: { $in: [req.user?._id, "$likes.likedBy"] },
                    then: true,
                    else: false
                }
            }
        }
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
                            fullName:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {$unwind:"$ownerDetails"},
        {
        // 5. Clean up: Remove the raw 'likes' array from the final output
        $project: {
            likes: 0
        }
        },
        {
            //newest first 
            $sort:{
                createdAt:-1
            } 
        }
    ])

    if(userTweets.length === 0){
        throw new ApiError(404,"tweet not found")
    }
    res.status(200).json(new ApiResponse(200,userTweets,"User tweet fetch succussfully"))
})

const updateTweet = asyncHandler(async (req, res) => {
    //TODO: update tweet
    const {tweetId}=req.params
    const {newContent}=req.body

    if(!newContent.trim()){
        throw new ApiError(400,"required message")
    }

    // 1. Find the tweet first to check ownership
    const tweet = await Tweet.findById(tweetId);

    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }

    // 2. Security Check: Is the logged-in user the owner?
    // We use .toString() because MongoDB IDs are Objects, not Strings
    if (tweet.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(403, "You do not have permission to edit this tweet");
    }

    const updatedTweet=await Tweet.findByIdAndUpdate(tweetId,{
        $set:{content:newContent}
    },
    {
        new:true
    }
    )

    if (!updatedTweet) {
        throw new ApiError(404, "Tweet not found");
    }

    res.status(200).json(new ApiResponse(200, updatedTweet, "Updated successfully"));
})

const deleteTweet = asyncHandler(async (req, res) => {
    //TODO: delete tweet
    const {tweetId}=req.params

    const tweet = await Tweet.findById(tweetId);

    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }

    if (tweet.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(403, "You do not have permission to delete this tweet");
    }

    const deletedTweet=await Tweet.deleteOne({_id:tweetId})

    // Add this after deleting the tweet
    const deleteLikeToThatTweet=await Like.deleteMany({ tweet: tweetId });

    if(!deletedTweet){
        throw new ApiError(500,"Error while deleting tweet")
    }

    res.status(200).json(new ApiResponse(200,deletedTweet,"tweet succussfully deleted"))
})

export {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
}