import { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";

export const validateId = (paramName) => (req, res, next) => {
    if (!isValidObjectId(req.params[paramName])) {
        throw new ApiError(400, `Invalid ${paramName} provided`);
    }
    next();
};