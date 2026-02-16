import multer from "multer";

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // This is the folder where files will be stored temporarily
    cb(null, "./public/temp");
  },
  filename: function (req, file, cb) {
    // We give the file a unique name (Original Name + random number)
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.originalname + '-' + uniqueSuffix);
  }
});

export const upload = multer({ storage });