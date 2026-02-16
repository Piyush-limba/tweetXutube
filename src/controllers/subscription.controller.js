import mongoose from "mongoose"
import { Subscription } from "../models/subscription.models.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"


const toggleSubscription = asyncHandler(async (req, res) => {
    const {channelId} = req.params
    const userId=req.user?._id
    // TODO: toggle subscription
    if(!channelId){
        throw new ApiError(400,"Channel id is required")
    }

    if (channelId.toString() === userId.toString()) {
    throw new ApiError(400, "You cannot subscribe to your own channel");
    }

    const credentials={subscriber:userId,channel:channelId}
    const subscribed = await Subscription.findOne(credentials);

    if(subscribed){
        //this mean user subscribed to this and we unsubscribed
        await Subscription.deleteOne(credentials)

        res.status(200).json(new ApiResponse(200,{isSubscribed:false},"User unsubscribe succussfully "))
    }else{
        const newSubscriber=await Subscription.create(credentials)
        
        res.status(201).json(new ApiResponse(201,{isSubscribed:true},"User subscribed succussfully"))
    }
})

// controller to return subscriber list of a channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const {channelId} = req.params

    const subscribers=await Subscription.aggregate([
        {
            $match:{
                channel:new mongoose.Types.ObjectId(channelId)
            }
        },{
            $lookup:{
                from:"users",
                localField:"subscriber",
                foreignField:"_id",
                as:"subscriberDetails",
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
        {$unwind:"$subscriberDetails"}
        ,{
            // 4. (Optional) Project only the subscriber details for a cleaner response
            $project: {
                _id: 0, // Hide the subscription ID
                subscriber: "$subscriberDetails"
            }
        }
    ])


   return res
        .status(200)
        .json(
            new ApiResponse(
                200, 
                subscribers || [], 
                "Subscribers fetched successfully"
            )
        );
})

// controller to return channel list to which user has subscribed
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const { subscriberId } = req.params

    const subscribedTo=await Subscription.aggregate([
        {
            $match:{
                subscriber:new mongoose.Types.ObjectId(subscriberId)
            }
        },{
            $lookup:{
                from:"users",
                localField:"channel",
                foreignField:"_id",
                as:"subscribedToChannel",
                pipeline:[{
                    $project:{
                        username:1,
                        fullName:1,
                        avatar:1
                    }
                }]
            }
        },{$unwind:"$subscribedToChannel"},
        {
            $project:{
                subscribedToChannel:1,
                createdAt:1
            }
        }
    ])

    return res
        .status(200)
        .json(new ApiResponse(200, subscribedTo, "Subscribed channels fetched successfully"));
})

export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
}