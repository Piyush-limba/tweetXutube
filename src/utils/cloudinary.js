import { v2 as cloudinary } from "cloudinary";
import fs from "fs"; // File system to delete local files
import dotenv from "dotenv"

dotenv.config()

cloudinary.config({ 
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET 
});


const uploadOnCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) return null;
        
        // Upload the file to Cloudinary
        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto", // Automatically detect if it's image/video/pdf
        });

        // File has been uploaded successfully
        console.log("File is uploaded on Cloudinary", response.url);
        
        // Remove the file from our local server
        fs.unlinkSync(localFilePath);
        return response;

    } catch (error) {
        // If upload fails, still remove the local file to avoid clutter
        fs.unlinkSync(localFilePath);
        return null;
    }
}

const deleteOnCloudinary=async(publicId,resource_type="image")=>{
    try {
        if(!publicId) return null
        const result=await cloudinary.uploader.destroy(publicId,{
            resource_type: resource_type 
        })
        console.log("deleted from clouinary ",result)
    } catch (error) {
        console.log("Error while deleting ",error)
        return null
    }
}

export { uploadOnCloudinary ,deleteOnCloudinary};