const crypto = require("crypto");
const fs = require("fs");
const multer = require("multer");
const path = require("path");

const MAX_IMAGES = 5;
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

const uploadImages = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename(_req, file, callback) {
      // A random name cannot be guessed or used to overwrite another image.
      callback(null, `${crypto.randomUUID()}${imageExtensions[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_IMAGES },
  fileFilter(_req, file, callback) {
    if (!Object.hasOwn(imageExtensions, file.mimetype)) {
      return callback(badRequest("Only JPG, PNG, GIF, and WebP images are allowed"));
    }
    callback(null, true);
  },
}).array("images", MAX_IMAGES);

// Image formats start with fixed bytes, so we can spot a file that lies about its type.
function detectImageType(bytes) {
  const ascii = bytes.toString("latin1");
  if (ascii.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (ascii.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return "image/gif";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

async function readFirstBytes(filePath) {
  const file = await fs.promises.open(filePath);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(12), 0, 12, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

async function checkImageContent(req, _res, next) {
  for (const file of req.files || []) {
    if (detectImageType(await readFirstBytes(file.path)) !== file.mimetype) {
      await removeUploadedFiles(req);
      throw badRequest("One of the files is not a valid image");
    }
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

// For requests that fail after their photos were saved.
async function removeUploadedFiles(req) {
  await Promise.all((req.files || []).map((file) => removeFile(file.path)));
}

const getUploadedPaths = (req) => (req.files || []).map((file) => `/uploads/${file.filename}`);

// Deletes the file behind a stored image path such as "/uploads/abc.png".
async function removeStoredImage(image) {
  if (image?.startsWith("/uploads/")) await removeFile(path.join(uploadDir, path.basename(image)));
}

module.exports = {
  MAX_IMAGES,
  uploadDir,
  uploadImages,
  checkImageContent,
  getUploadedPaths,
  removeUploadedFiles,
  removeStoredImage,
};
