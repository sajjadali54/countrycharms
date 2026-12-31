const express = require("express");
const { rateLimit } = require("express-rate-limit");
const Post = require("../models/Post");

const router = express.Router();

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

function buildQuery(query) {
  const filter = {};
  if (query.category && query.category !== "All") filter.category = query.category;
  if (query.country) filter.country = query.country;
  if (query.city) filter.city = query.city;
  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search, $options: "i" } },
      { body: { $regex: query.search, $options: "i" } },
      { tags: { $regex: query.search, $options: "i" } },
    ];
  }
  return filter;
}

async function invalidatePostCache(redis) {
  if (!redis?.isReady) return;
  for await (const key of redis.scanIterator({ MATCH: "posts:*", COUNT: 100 })) {
    await redis.del(key);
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

router.post("/", createLimiter, async (req, res, next) => {
  try {
    const { title, body, category, country, city, name, email, image, tags } = req.body;
    const errors = {};
    if (!title || title.trim().length < 5) errors.title = "Title must be at least 5 characters";
    if (!body || body.trim().length < 50) errors.body = "Description must be at least 50 characters";
    if (!["Place", "Hotel", "Food"].includes(category)) errors.category = "Invalid category";
    if (!country?.trim()) errors.country = "Country is required";
    if (!city?.trim()) errors.city = "City is required";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Invalid email";
    if (Object.keys(errors).length) return res.status(400).json({ error: "Validation failed", errors });

    const latest = await Post.findOne().sort({ id: -1 }).select("id").lean();
    const post = await Post.create({
      id: (latest?.id || 0) + 1,
      title: title.trim(),
      body: body.trim(),
      category,
      country: country.trim(),
      city: city.trim(),
      name: name?.trim() || "Anonymous",
      email: email?.trim() || "",
      image: typeof image === "string" ? image : "",
      tags: Array.isArray(tags) ? tags.slice(0, 10) : [],
      views: 0,
    });

    await invalidatePostCache(getRedis(req));
    res.status(201).json(post);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
