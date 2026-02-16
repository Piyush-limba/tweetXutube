import mongoose from "mongoose"
import {Video} from "../models/video.models.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import {deleteOnCloudinary, uploadOnCloudinary,} from "../utils/cloudinary.js"


const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query
    //TODO: get all videos based on query, sort, pagination
    const pipeline=[]

    //filtering the matching stage 
    if(query){
        pipeline.push({
            $match:{
                $or:[
                    {$title:{$regrex:query,$options:"i"}},
                    {$description:{$regrex:query,$options:"i"}}
                ]//options is used for case-insenstive case
            }
        })
    }

    if(userId){
        pipeline.push({
            $match:{
                owner:new mongoose.Types.ObjectId(userId)
            }
        })
    }

    //optional
    pipeline.push({$match:{isPublished:true}})

    //sorting
    if(sortBy&&sortType){
        pipeline.push({
            $sort:{
                [sortBy]:sortType==="asc"?1:-1
            }
        })
    }else {
        pipeline.push({$sort:{createdAt:-1}})
    }

    //fetching owner details

    pipeline.push({
        $lookup:{
            from:"users",
            localField:"owner",
            foreignField:"_id",
            as:"ownerDetails",
            pipeline:[
                {
                    $project:{
                        username:1,
                        "avatar.url":1
                    }
                }
            ]
        }
    },{
        $unwind:"$ownerDetails"
    })

    const videoAggregate=Video.aggregate(pipeline)

    const options={
        page:parseInt(page,10),
        limit:parseInt(limit,10)
    }

    const videos = await Video.aggregatePaginate(videoAggregate, options);

    return res
        .status(200)
        .json(new ApiResponse(200, videos, "Videos fetched successfully"));
        
})

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description} = req.body
    // TODO: get video, upload to cloudinary, create video
    if(!title || !description){
        throw new ApiError(400,"Title or description is required")
    }

    const videoFileLocalPath=req.files?.videoFile?.[0]?.path
    const thumbnailLocalPath=req.files?.thumbnail?.[0]?.path

    if(!videoFileLocalPath || !thumbnailLocalPath){
        throw new ApiError(400,"videoFile and thumbnail path are required")
    }
    let videoFile
    try {
        videoFile=await uploadOnCloudinary(videoFileLocalPath)
        console.log("video is uploaded successfully",videoFile)
    } catch (error) {
        throw new ApiError(500,"Error while uploading video")
    }

    let thumbnail
    try {
        thumbnail=await uploadOnCloudinary(thumbnailLocalPath)
        console.log("thumbnail is uploaded successfully",thumbnail)
    } catch (error) {
        throw new ApiError(500,"Error while uploading thumbnail")
    }

    try {
        const video=await Video.create({
            videoFile:videoFile.url,
            thumbnail:thumbnail.url,
            title,
            description,
            duration:videoFile.duration,
            owner:req.user?._id
        })
        res.status(201).json(new ApiResponse(201,video,"Video and thumbnail created successfully"))
    } catch (error) {
        if(videoFile){
            await deleteOnCloudinary(videoFile.public_id)
        }
        if(thumbnail){
            await deleteOnCloudinary(thumbnail.public_id)
        }
        throw new ApiError(500,error?.message||"something went wrong while creating video")
    }

})

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: get video by id
    const getVideo=await Video.findById(videoId).select("-videoFile -thumbnail")

    if(!getVideo){
        throw new ApiError(404,"Invalid id")
    }
    
    res.status(200).json(new ApiResponse(200,getVideo,"successfully fetch video"))
})

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    const {title,description}=req.body
    //TODO: update video details like title, description, thumbnail

    //checking if we have thumbnail url
    const localThumbnailPath=req.file?.path

    //what if there is no field
    if(!title && !description && !localThumbnailPath){
        throw new ApiError(400,"atleast one feild is required to update")
    }

    const video=await Video.findById(videoId)
    if(!video){
        throw new ApiError(404,"video not found")
    }

    if (video.owner.toString() !== req.user?._id.toString())
    {
    throw new ApiError(403, "You don't have permission to update this video");
    }
    
    const updateData={}

    if(title)updateData.title=title
    if(description)updateData.description=description

    let thumbnail
    //if user provide thumbnail then it only works
    if(localThumbnailPath){
        try {
        // 1. Upload new file first
        const uploadedThumbnail = await uploadOnCloudinary(localThumbnailPath);
        
        if (!uploadedThumbnail?.url) {
            throw new ApiError(400, "Failed to upload to Cloudinary");
        }

        // 2. Now that we have the new URL, delete the old one
        const publicId = video.thumbnail.split("/").pop().split(".")[0];
        await deleteOnCloudinary(publicId);

        // 3. Save the new URL to our update object
        updateData.thumbnail = uploadedThumbnail.url;

    } catch (error) {
        throw new ApiError(500, error.message || "Error while updating thumbnail");
    }
    }

    const updatedVideo=await Video.findByIdAndUpdate(videoId,
        {
            $set:updateData
        },
        {new:true}
    )

    res.status(200).json(new ApiResponse(200,updatedVideo,"video updated successfully"))
})

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: delete video
    const video=await Video.findById(videoId)
    //checking if video exist 
    if(!video){
        throw new ApiError(404,"Video not found")
    }

    //now checking if user is authorized or not 
    if(video.owner.toString()!==req.user?._id.toString()){
        throw new ApiError(403,"You are not authorized to delete this video")
    }

    const videoPublicId = video.videoFile.split("/").pop().split(".")[0];

    if(videoPublicId){
        try {
            await deleteOnCloudinary(videoPublicId,"video")

            const thumbnailPublicId = video.thumbnail.split("/").pop().split(".")[0];
            if(thumbnailPublicId){
                await deleteOnCloudinary(thumbnailPublicId)
            }
        } catch (error) {
            console.error("Cloudinary delete failed",error.message)
        }
    }

    const deletedVideo=await Video.findByIdAndDelete(videoId)

    if(!deletedVideo){
        throw new ApiError(500,"error while deleting video from database")
    }

    res.status(200).json(new ApiResponse(200,deletedVideo,"video deleted succussfully"))

})

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params

    const updatedVideo = await Video.findOneAndUpdate(
        { 
            _id: videoId, 
            owner: req.user?._id // Security: Ensure only the owner can update
        },
        [
        {
                $set: {
                    isPublished: { $not: "$isPublished" } // This flips the boolean
                }
        }
    ],
        { new: true ,updatePipeline: true} // Returns the updated document instead of the old one
    );

    if (!updatedVideo) {
        // If not found, it's either a wrong ID or the user isn't the owner
        throw new ApiError(404, "Video not found or you are not authorized");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, updatedVideo, "Status toggled successfully"))
})

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
}