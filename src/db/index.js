import mongoose from "mongoose";

const connectDb=async()=>{
    try {
        await mongoose.connect(process.env.MONGODB_URL)

        console.log("mongodb successfully connected ")
    } catch (error) {
        console.log("error while connecting mongodb",error)
        process.exit(1)
    }
}

export default connectDb