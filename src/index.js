import dotenv from "dotenv"
import { app } from "./app.js";
import connectDb from "./db/index.js";
dotenv.config({
    path:"./.env"
})

const port =process.env.PORT||8001

connectDb()
.then(()=>{
    app.listen(port,()=>{
    console.log(`server is running on ${port}`)
})
})
.catch((err)=>{
    console.log("mongodb error",err)
})
