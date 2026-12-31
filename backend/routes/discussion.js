const express = require("express");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Reaction = require("../models/Reaction");
const { requireUser } = require("../middleware/auth");
const { invalidatePostCache } = require("../utils/cache");
const { findPublicPost, getReactions, isDisputed } = require("../utils/publicPosts");

const COMMENTS_PER_PAGE = 10;

const router = express.Router();

const createLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message },
  });

const isAuthor = (user, post) => Boolean(user && post.owner && String(user) === String(post.owner));

const publicComment = (comment, post) => ({
  id: comment._id,
  name: comment.name,
  body: comment.body,
  createdAt: comment.createdAt,
  isAuthor: isAuthor(comment.user, post),
});

// Sending null removes the reaction.
router.put(
  "/posts/:id/reaction",
  requireUser,
  createLimiter(60, "Too many reactions. Please try again later."),
  async (req, res) => {
    const value = req.body?.value;
    if (!["like", "dislike", null].includes(value)) {
      return res.status(400).json({ error: "Invalid reaction" });
    }
    const post = await findPublicPost(req.params.id);
    if (isAuthor(req.user._id, post)) {
      return res.status(403).json({ error: "You cannot rate your own post" });
    }

    const key = { post: post._id, user: req.user._id };
    if (value) await Reaction.updateOne(key, { $set: { value } }, { upsert: true, runValidators: true });
    else await Reaction.deleteOne(key);

    const reactions = await getReactions(post._id, req.user._id);
    const disputed = isDisputed(reactions);
    if (disputed !== Boolean(post.disputed)) {
      await Post.updateOne({ _id: post._id }, { $set: { disputed } }, { timestamps: false });
      await invalidatePostCache(req.app.locals.redis);
    }
    res.json({ ...reactions, disputed });
  }
);

// Newest first, each with its replies (oldest first).
// "before" is the last comment already shown, so new comments never shift the pages.
router.get("/posts/:id/comments", async (req, res) => {
  const post = await findPublicPost(req.params.id);
  const query = { post: post._id, parent: null, status: "visible" };
  if (req.query.before) {
    const before = String(req.query.before);
    if (!mongoose.isValidObjectId(before)) return res.status(400).json({ error: "Invalid comment id" });
    query._id = { $lt: before };
  }

  // Hiding a comment hides its replies too, so they must not be counted.
  const hiddenParents = await Comment.distinct("_id", { post: post._id, parent: null, status: "hidden" });
  const [found, count] = await Promise.all([
    Comment.find(query).sort({ _id: -1 }).limit(COMMENTS_PER_PAGE + 1).lean(),
    Comment.countDocuments({ post: post._id, status: "visible", parent: { $nin: hiddenParents } }),
  ]);
  const comments = found.slice(0, COMMENTS_PER_PAGE);
  const replies = await Comment.find({
    post: post._id,
    parent: { $in: comments.map((comment) => comment._id) },
    status: "visible",
  })
    .sort({ _id: 1 })
    .lean();

  res.json({
    comments: comments.map((comment) => ({
      ...publicComment(comment, post),
      replies: replies
        .filter((reply) => String(reply.parent) === String(comment._id))
        .map((reply) => publicComment(reply, post)),
    })),
    hasMore: found.length > COMMENTS_PER_PAGE,
    count,
  });
});

router.post(
  "/posts/:id/comments",
  requireUser,
  createLimiter(20, "Too many comments. Please try again later."),
  async (req, res) => {
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    if (body.length < 2) return res.status(400).json({ error: "Please write a comment" });
    if (body.length > 1000) {
      return res.status(400).json({ error: "Comment must be 1000 characters or fewer" });
    }

    const post = await findPublicPost(req.params.id);
    let parent = null;
    if (req.body.parentId) {
      const parentId = String(req.body.parentId);
      parent = mongoose.isValidObjectId(parentId)
        ? await Comment.findOne({ _id: parentId, post: post._id, parent: null, status: "visible" }).lean()
        : null;
      if (!parent) return res.status(404).json({ error: "That comment is no longer available" });
    }

    const comment = await Comment.create({
      post: post._id,
      user: req.user._id,
      parent: parent?._id || null,
      name: req.user.alias,
      body,
    });
    res.status(201).json({ ...publicComment(comment, post), replies: [] });
  }
);

router.post(
  "/comments/:commentId/report",
  requireUser,
  createLimiter(20, "Too many reports. Please try again later."),
  async (req, res) => {
    const { commentId } = req.params;
    const comment = mongoose.isValidObjectId(commentId)
      ? await Comment.findOneAndUpdate(
          { _id: commentId, status: "visible" },
          { $addToSet: { reportedBy: String(req.user._id) } }
        )
      : null;
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    res.status(204).end();
  }
);

module.exports = router;
