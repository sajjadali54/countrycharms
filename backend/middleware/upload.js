const crypto = require("crypto");
const fs = require("fs");
const multer = require("multer");
const path = require("path");

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads");

// The saved extension comes from this list, never from the client's filename.
const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename(_req, file, callback) {
      // A random name stops visitors from guessing images that are awaiting review.
      callback(null, `${crypto.randomUUID()}${imageExtensions[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!Object.hasOwn(imageExtensions, file.mimetype)) {
      return callback(badRequest("Only JPG, PNG, GIF, and WebP images are allowed"));
    }
    callback(null, true);
  },
});

// Image formats start with fixed bytes, so we can spot a file that lies about its type.
function detectImageType(bytes) {
  const ascii = bytes.toString("latin1");
  if (ascii.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (ascii.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return "image/gif";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

async function checkImageContent(req, _res, next) {
  if (!req.file) return next();
  let bytes;
  const file = await fs.promises.open(req.file.path);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(12), 0, 12, 0);
    bytes = buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
  if (detectImageType(bytes) !== req.file.mimetype) {
    await removeUploadedFile(req);
    throw badRequest("The uploaded file is not a valid image");
  }
  next();
}

async function removeFile(filePath) {
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Failed to remove uploaded file:", error);
  }
}

async function removeUploadedFile(req) {
  if (!req.file) return;
  await removeFile(req.file.path);
}

// Deletes the file behind a stored image path such as "/uploads/abc.png".
async function removeStoredImage(image) {
  if (image?.startsWith("/uploads/")) await removeFile(path.join(uploadDir, path.basename(image)));
}

module.exports = { upload, uploadDir, checkImageContent, removeUploadedFile, removeStoredImage };
