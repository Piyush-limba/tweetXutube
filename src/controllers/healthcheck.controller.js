import {asyncHandler} from "../utils/asyncHandler.js"
import {ApiResponse} from "../utils/ApiResponse.js"

const healthcheck=asyncHandler((req,res)=>{
res.status(200).json(new ApiResponse(200,"ok","health check passed"))
})

export {healthcheck}