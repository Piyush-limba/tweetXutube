import {asyncHandler} from "../utils/asyncHandler.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {ApiError} from "../utils/ApiError.js"
import {User} from "../models/user.models.js"
import {uploadOnCloudinary,deleteOnCloudinary} from "../utils/cloudinary.js"
import jwt from "jsonwebtoken"
import { Subscription } from "../models/subscription.models.js"
import mongoose from "mongoose"

const generateAccessAndRefreshToken=async(userId)=>{
try {
    const user=await User.findById(userId)
    if(!user){
        throw new ApiError(409,"User does not exist")
    }
    const accessToken=user.generateAccessToken()
    const refreshToken=user.generateRefreshToken()
    
    user.refreshToken=refreshToken
    await user.save({validateBeforeSave:false})
    return {accessToken,refreshToken}
} catch (error) {
    throw new ApiError(409,"something went wrong while access or refresh token generating")
}
}

const registerUser=asyncHandler(async(req,res)=>{
const {fullName,username,email,password}=req.body

if([fullName,username,email,password].some((field)=> field?.trim()===""||field===undefined )){
    throw new ApiError(400,"all field are required")
}

const existingUser=await User.findOne({
    $or:[{username},{email}]
})

if(existingUser){
    throw new ApiError(409,"User with email or username already exist")
}

let avatarLocalPath=req.files?.avatar?.[0]?.path
let coverImageLocalPath=req.files?.coverImage?.[0]?.path

let avatar
try {
    avatar=await uploadOnCloudinary(avatarLocalPath)
} catch (error) {
    console.log("Error while uploading avatar ",error)
    throw new ApiError(500,"Faild to upload avatar")
}

let coverImage
try {
    if(coverImageLocalPath){
    coverImage=await uploadOnCloudinary(coverImageLocalPath)
    
    }
} catch (error) {
    console.log("Error while uploading coverImage ",error)
    throw new ApiError(500,"Faild to upload coverImage")
}


try {
    const user=await User.create({
        fullName,
        username:username.toLowerCase(),
        email,
        password,
        avatar:avatar.url,
        coverImage:coverImage?.url||""
    })
    
    const createdUser=await User.findById(user._id).select("-password -refreshToken")
    
    if(!createdUser){
        throw new ApiError(500,"something went wrong while registering an user ")
    }
    
    res.status(200).json(new ApiResponse(200,createdUser,"User registered successfully "))

} catch (error) {
    console.log("User creation failded")
    if(avatar){
        await deleteOnCloudinary(avatar.public_id)
    }
    if(coverImage){
        await deleteOnCloudinary(coverImage.public_id)
    }

    throw new ApiError(500,"Error while registering user and image are deleted")
}

})

const loginUser=asyncHandler(async(req,res)=>{
    const {email,username,password}=req.body

    if(!email){
        throw new ApiError(400,"email is required")
    }

    const user =await User.findOne({$or:[{email},{username}]})

    if(!user){
        throw new ApiError(409,"User does not exist")
    }

    const isPasswordCorrect=await user.isPasswordCorrect(password)

    if(!isPasswordCorrect){
        throw new ApiError(409,"Password is invalid")
    }

    const {accessToken,refreshToken}=await generateAccessAndRefreshToken(user._id)

    const loggedInUser=await User.findById(user._id).select("-password -refresh")

    const options={
        httpOnly:true,
        secure:true
    }

    res.status(200).cookie("accessToken",accessToken,options).cookie("refreshToken",refreshToken,options)
    .json( new ApiResponse(200,{user:loggedInUser,accessToken,refreshToken},"User successfully loggedIn"))
})

const refreshAccessToken=asyncHandler(async(req,res)=>{
    const incomingRefreshToken=req.cookies?.refreshToken || req.body?.refreshToken

    if(!incomingRefreshToken){
        throw new ApiError(401,"refresh token is required")
    }

    try {
        const decoded=jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET)

        const user=await User.findById(decoded?._id)

        if(!user){
            throw new ApiError(401,"Invaild refresh token")
        }

        if(incomingRefreshToken!==user?.refreshToken){
            throw new ApiError(401,"Refresh token expired")
        }

        const {accessToken,refreshToken : newRefreshToken}=await generateAccessAndRefreshToken(user._id)

        const options={
        httpOnly:true,
        secure:true
        }

        res.status(200).cookie("accessToken",accessToken,options)
        .cookie("refreshToken",newRefreshToken,options)
        .json( new ApiResponse(200,{accessToken,newRefreshToken},"refresh and access token generate successfully"))

    } catch (error) {
        console.log(error?.message)
        throw new ApiError(401,"Something went wrong while generate access and refresh token")
    }
})

const logoutUser=asyncHandler(async(req,res)=>{
    await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                refreshToken:undefined
            }
        },
        {new:true}
    )

    const options={
        httpOnly:true,
        secure:true
    }
    res.status(200).clearCookie("accessToken",options)
    .clearCookie("refreshToken",options).json(new ApiResponse(200,{},"User logged out successfully"))
})

const changeCurrentPassword=asyncHandler(async(req,res)=>{
    const {oldPassword,newPassword}=req.body

    const user=await User.findById(req.user?._id)

    const isPasswordValid=await user.isPasswordCorrect(oldPassword)

    if(!isPasswordValid){
        throw new ApiError(401,"Invalid password")
    }

    user.password=newPassword

    await user.save({validateBeforeSave:false})

    res.status(200).json(new ApiResponse(200,{},"Password changed successfully"))
})

const getCurrentUser=asyncHandler(async(req,res)=>{
    res.status(200).json(new ApiResponse(200,req.user,"Current User detail"))
})

const updateAccountDetails=asyncHandler(async(req,res)=>{
    const allowedUpdates = ["fullName", "email"];
    const updateData = {};

    // Only add allowed fields to our update object if they are present in req.body
    Object.keys(req.body).forEach((key) => {
        if (allowedUpdates.includes(key) && req.body[key]) {
            updateData[key] = req.body[key];
        }
    });

    if (Object.keys(updateData).length === 0) {
        throw new ApiError(400, "No valid update fields provided");
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: updateData },
        { new: true }
    ).select("-password -refreshToken");

    res.status(200).json(new ApiResponse(200,user,"Account details updated successfully"))
})

const updateUserAvatar=asyncHandler(async(req,res)=>{
    const avatarLocalPath=req.file?.path

    if(!avatarLocalPath){
        throw new ApiError(400,"avatar file is missing")
    }

    const avatar=await uploadOnCloudinary(avatarLocalPath)

    if(!avatar.url){
        throw new ApiError(500,"Error while uploading avatar")
    }

    const user=await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                avatar:avatar.url
            }
        },
        {new:true}
    ).select("-password -refreshToken")

    res.status(200).json(new ApiResponse(200,user,"avatar updated successfully"))
})

const updateUserCoverImage=asyncHandler(async(req,res)=>{
    const coverImageLocalPath=req.file?.path

    if(!coverImageLocalPath){
        throw new ApiError(400,"avatar file is missing")
    }

    const coverImage=await uploadOnCloudinary(coverImageLocalPath)

    if(!coverImage.url){
        throw new ApiError(500,"Error while uploading cover image")
    }

    const user=await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                coverImage:coverImage.url
            }
        },
        {new:true}
    ).select("-password -refreshToken")

    res.status(200).json(new ApiResponse(200,user,"cover image updated successfully"))
})

const getUserChannelProfile=asyncHandler(async(req,res)=>{
const {username}=req.params

if(!username?.trim()){
    throw new ApiError(400,"username is missing")
}

const channel=await User.aggregate(
    [
        {
            $match:{
                username:username.toLowerCase()
            }
        },
        {
            $lookup:{
                from:"subscriptions",
                localField:"_id",
                foreignField:"channel",
                as:"subscriber"
            } 
        },
        {
           $lookup:{
               from:"subscriptions",
               localField:"_id",
               foreignField:"subscriber",
               as:"subscribedTo"
           } 
        },
        {
            $addFields:{
                subscriberCount:{
                    $size:"$subscriber"
                },
                channelsSubscribedToCount:{
                    $size:"$subscribedTo"
                },
                isSubscribed:{
                    $cond:{
                        if:{$in:[new mongoose.Types.ObjectId(req.user?._id),"$subscriber.subscriber"]},
                        then:true,
                        else:false
                    }
                }
            }
        },{
            $project:{
                fullName:1,
                username:1,
                subscriberCount:1,
                channelsSubscribedToCount:1,
                isSubscribed:1,
                avatar:1,
                coverImage:1,
                email:1
            }
        }
    ]
)

if(!channel?.length){
    throw new ApiError(404,"channel does not exist")
}

res.status(200).json(new ApiResponse(200,channel[0],"User channel fetched successfully"))
}) 

const getWatchHistory=asyncHandler(async(req,res)=>{
const user=await User.aggregate([
    {
        $match:{
            _id:new mongoose.Types.ObjectId(req.user._id)
        }
    },
    {
        $lookup:{
            from:"videos",
            localField:"watchHistory",
            foreignField:"_id",
            as:"watchHistory",
            pipeline:[
                {
                    $lookup:{
                        from:"users",
                        localField:"owner",
                        foreignField:"_id",
                        as:"owner",
                        pipeline:[
                        {
                            $project:{
                                fullName:1,
                                username:1,
                                avatar:1
                            }
                        }
                    ]
                }
            },
                {
                    $addFields:{
                        owner:{
                            $first:"$owner"
                        }
                    }
                }
            
            ]
        }
    }
])

if (!user.length) {
        throw new ApiError(404, "User not found")
    }
    
res.status(200).json(new ApiResponse(200,user[0].watchHistory,"Watch history fetched successfully"))
})
export
{
    registerUser,loginUser,refreshAccessToken,logoutUser,changeCurrentPassword,getCurrentUser,
    updateAccountDetails,updateUserAvatar,updateUserCoverImage,getUserChannelProfile,getWatchHistory
}