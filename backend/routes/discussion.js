const express = require("express");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Reaction = require("../models/Reaction");
const { ensureVisitor } = require("../middleware/visitor");
const { findPublicPost, getReactions } = require("../utils/publicPosts");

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

const publicComment = ({ _id, name, body, createdAt }) => ({ id: _id, name, body, createdAt });

// Sending null removes the visitor's reaction.
router.put(
  "/posts/:id/reaction",
  createLimiter(60, "Too many reactions. Please try again later."),
  ensureVisitor,
  async (req, res) => {
    const value = req.body?.value;
    if (!["like", "dislike", null].includes(value)) {
      return res.status(400).json({ error: "Invalid reaction" });
    }
    const post = await findPublicPost(req.params.id);
    const key = { post: post._id, visitorId: req.visitorId };
    if (value) await Reaction.updateOne(key, { $set: { value } }, { upsert: true, runValidators: true });
    else await Reaction.deleteOne(key);
    res.json(await getReactions(post._id, req.visitorId));
  }
);

// Newest first. "before" is the last comment already shown, so new comments never shift the pages.
router.get("/posts/:id/comments", async (req, res) => {
  const post = await findPublicPost(req.params.id);
  const visible = { post: post._id, status: "visible" };
  const query = { ...visible };
  if (req.query.before) {
    const before = String(req.query.before);
    if (!mongoose.isValidObjectId(before)) return res.status(400).json({ error: "Invalid comment id" });
    query._id = { $lt: before };
  }

  const [found, count] = await Promise.all([
    Comment.find(query).sort({ _id: -1 }).limit(COMMENTS_PER_PAGE + 1).lean(),
    Comment.countDocuments(visible),
  ]);
  res.json({
    comments: found.slice(0, COMMENTS_PER_PAGE).map(publicComment),
    hasMore: found.length > COMMENTS_PER_PAGE,
    count,
  });
});

router.post(
  "/posts/:id/comments",
  createLimiter(10, "Too many comments. Please try again later."),
  async (req, res) => {
    const text = (field) => (typeof req.body?.[field] === "string" ? req.body[field].trim() : "");
    const name = text("name");
    const body = text("body");
    const errors = {};
    if (body.length < 2) errors.body = "Please write a comment";
    else if (body.length > 1000) errors.body = "Comment must be 1000 characters or fewer";
    if (name.length > 80) errors.name = "Name must be 80 characters or fewer";
    if (Object.keys(errors).length) {
      return res.status(400).json({ error: Object.values(errors).join(". "), errors });
    }

    const post = await findPublicPost(req.params.id);
    const comment = await Comment.create({ post: post._id, name: name || "Anonymous", body });
    res.status(201).json(publicComment(comment));
  }
);

router.post(
  "/comments/:commentId/report",
  createLimiter(20, "Too many reports. Please try again later."),
  ensureVisitor,
  async (req, res) => {
    const { commentId } = req.params;
    const comment = mongoose.isValidObjectId(commentId)
      ? await Comment.findOneAndUpdate(
          { _id: commentId, status: "visible" },
          { $addToSet: { reportedBy: req.visitorId } }
        )
      : null;
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    res.status(204).end();
  }
);

module.exports = router;
