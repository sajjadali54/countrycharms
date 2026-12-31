const express = require("express");
const { rateLimit } = require("express-rate-limit");
const Post = require("../models/Post");
const Saved = require("../models/Saved");
const { uploadImages, checkImageContent, getUploadedPaths, removeUploadedFiles } = require("../middleware/upload");
const { readCache, writeCache, invalidatePostCache } = require("../utils/cache");
const getPagination = require("../utils/pagination");
const { findPublicPost, getReactions, isOwner, toPublicPost } = require("../utils/publicPosts");
const validatePost = require("../utils/validatePost");

const router = express.Router();

// Newer posts come first when the scores are equal. _id keeps the page order stable.
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  trusted: { trustScore: -1, createdAt: -1, _id: -1 },
  discussed: { commentCount: -1, createdAt: -1, _id: -1 },
};

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many posts created. Please try again later." },
});

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Keeps only the filters we support, always as short strings.
function getFilters(query) {
  const filters = {};
  for (const name of ["category", "country", "city", "search"]) {
    const value = String(query[name] || "").trim().slice(0, 100);
    if (value) filters[name] = value;
  }
  if (filters.category === "All") delete filters.category;
  return filters;
}

function buildQuery({ search, city, ...exactFilters }) {
  const query = { ...exactFilters };
  // People type the city themselves, so "lahore" must also find "Lahore"
  if (city) query.city = { $regex: `^${escapeRegex(city)}$`, $options: "i" };
  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" };
    query.$or = [{ title: pattern }, { body: pattern }, { address: pattern }, { tags: pattern }];
  }
  return query;
}

router.get("/", async (req, res) => {
  const filters = getFilters(req.query);
  const { page, limit, skip } = getPagination(req.query, 100);
  const sort = Object.hasOwn(SORTS, String(req.query.sort)) ? String(req.query.sort) : "newest";
  const redis = req.app.locals.redis;
  const cacheKey = `posts:${JSON.stringify({ ...filters, sort, page, limit })}`;

  const cached = await readCache(redis, cacheKey);
  if (cached) return res.json(cached);

  const query = buildQuery(filters);
  const [posts, count] = await Promise.all([
    Post.find(query)
      .select(Post.PUBLIC_FIELDS)
      .sort(SORTS[sort])
      .skip(skip)
      .limit(limit)
      .lean(),
    Post.countDocuments(query),
  ]);
  const response = { posts, count, page, limit };

  await writeCache(redis, cacheKey, response);
  res.json(response);
});

// Every story with a pin, without the long texts. The limit keeps a very busy map usable.
const MAP_LIMIT = 500;
const MAP_FIELDS = ["id", "title", "category", "country", "city", "address", "location", "rating", "image"];

router.get("/map", async (req, res) => {
  const filters = getFilters(req.query);
  const redis = req.app.locals.redis;
  const cacheKey = `posts:map:${JSON.stringify(filters)}`;

  const cached = await readCache(redis, cacheKey);
  if (cached) return res.json(cached);

  const posts = await Post.find({ ...buildQuery(filters), location: { $ne: null } })
    .select([...MAP_FIELDS, "-_id"])
    .sort({ createdAt: -1 })
    .limit(MAP_LIMIT)
    .lean();
  await writeCache(redis, cacheKey, { posts });
  res.json({ posts });
});

// One story, with its reactions and a few others from the same country.
router.get("/:id", async (req, res) => {
  const post = await findPublicPost(req.params.id);
  const [reactions, saved, related] = await Promise.all([
    getReactions(post._id, req.user?._id),
    req.user ? Saved.exists({ user: req.user._id, post: post._id }) : null,
    Post.find({ country: post.country, id: { $ne: post.id } })
      .select(Post.PUBLIC_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .limit(3)
      .lean(),
  ]);
  res.set("Cache-Control", "no-store"); // The response depends on who is reading
  res.json({
    post: { ...toPublicPost(post), isMine: isOwner(req.user, post), isSaved: Boolean(saved) },
    reactions,
    related,
  });
});

// Anyone can post, and it is public at once.
// Nobody owns a guest's post, so it cannot be changed later.
router.post("/", createLimiter, uploadImages, checkImageContent, async (req, res) => {
  try {
    const { values, errors } = validatePost(req.body);
    // Members always post under their own alias, and guests cannot borrow one.
    if (req.user) values.name = req.user.alias;
    else if (/^traveler-\d+$/i.test(values.name)) errors.name = "Names like this belong to members";
    if (Object.keys(errors).length) {
      await removeUploadedFiles(req);
      return res.status(400).json({ error: "Validation failed", errors });
    }

    const images = getUploadedPaths(req);
    const latest = await Post.findOne().sort({ id: -1 }).select("id").lean();
    const post = await Post.create({
      ...values,
      owner: req.user?._id,
      id: (latest?.id || 0) + 1,
      image: images[0] || "",
      images,
    });
    await invalidatePostCache(req.app.locals.redis);
    res.status(201).json({ id: post.id, title: post.title });
  } catch (error) {
    await removeUploadedFiles(req);
    throw error;
  }
});

module.exports = router;
