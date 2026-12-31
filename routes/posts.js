const express = require("express");
const { rateLimit } = require("express-rate-limit");
const fs = require("fs");
const multer = require("multer");
const path = require("path");
const Post = require("../models/Post");

const router = express.Router();

// The saved extension comes from this list, never from the client's filename.
const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: path.join(__dirname, "..", "uploads"),
  filename(_req, file, callback) {
    const extension = imageExtensions[file.mimetype];
    callback(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, callback) {
    if (!Object.hasOwn(imageExtensions, file.mimetype)) {
      const error = new Error("Only JPG, PNG, GIF, and WebP images are allowed");
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many posts created. Please try again later." },
});

function getRedis(req) {
  return req.app.locals.redis;
}

async function removeUploadedFile(req) {
  if (!req.file) return;
  try {
    await fs.promises.unlink(req.file.path);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Failed to remove uploaded file:", error);
    }
  }
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildQuery(query) {
  const filter = {};
  if (query.category && query.category !== "All") filter.category = query.category;
  if (query.country) filter.country = query.country;
  if (query.city) filter.city = query.city;
  if (query.search) {
    const search = escapeRegex(String(query.search));
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { body: { $regex: search, $options: "i" } },
      { tags: { $regex: search, $options: "i" } },
    ];
  }
  return filter;
}

async function invalidatePostCache(redis) {
  if (!redis?.isReady) return;
  try {
    // Each iteration yields a batch of keys, which can be empty.
    for await (const keys of redis.scanIterator({ MATCH: "posts:*", COUNT: 100 })) {
      if (keys.length) await redis.del(keys);
    }
  } catch (error) {
    // The post is already saved, so a cache problem must not fail the request.
    console.error("Failed to invalidate post cache:", error.message);
  }
}

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(1000, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const filter = buildQuery(req.query);
    const cacheKey = `posts:${JSON.stringify({ ...req.query, page, limit })}`;
    const redis = getRedis(req);

    if (redis?.isReady) {
      const cached = await redis.get(cacheKey);
      if (cached) return res.json(JSON.parse(cached));
    }

    const [posts, count] = await Promise.all([
      Post.find(filter)
        .select("-email") // Emails are private
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);
    const response = { posts, count, page, limit };

    if (redis?.isReady) {
      await redis.set(cacheKey, JSON.stringify(response), {
        EX: Number(process.env.REDIS_CACHE_TTL) || 60,
      });
    }
    res.json(response);
  } catch (error) {
    next(error);
  }
});

router.post("/", createLimiter, upload.single("image"), async (req, res, next) => {
  try {
    const { title, body, category, country, city, name, email, image, tags } = req.body;
    const errors = {};
    if (!title || title.trim().length < 5) errors.title = "Title must be at least 5 characters";
    if (!body || body.trim().length < 50) errors.body = "Description must be at least 50 characters";
    if (!["Place", "Hotel", "Food"].includes(category)) errors.category = "Invalid category";
    if (!country?.trim()) errors.country = "Country is required";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Invalid email";
    if (Object.keys(errors).length) {
      await removeUploadedFile(req);
      return res.status(400).json({ error: "Validation failed", errors });
    }

    const latest = await Post.findOne().sort({ id: -1 }).select("id").lean();
    const uploadedImageUrl = req.file
      ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
      : "";
    const post = await Post.create({
      id: (latest?.id || 0) + 1,
      title: title.trim(),
      body: body.trim(),
      category,
      country: country.trim(),
      city: city?.trim() || "",
      name: name?.trim() || "Anonymous",
      email: email?.trim() || "",
      image: uploadedImageUrl || (typeof image === "string" ? image : ""),
      tags: Array.isArray(tags) ? tags.slice(0, 10) : [],
      views: 0,
    });

    await invalidatePostCache(getRedis(req));
    const { email: _email, ...publicPost } = post.toObject();
    res.status(201).json(publicPost);
  } catch (error) {
    await removeUploadedFile(req);
    next(error);
  }
});

module.exports = router;
