const express = require("express");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Reaction = require("../models/Reaction");
const Saved = require("../models/Saved");
const { requireUser } = require("../middleware/auth");
const { invalidatePostCache } = require("../utils/cache");
const { findPublicPost, getReactions, isOwner } = require("../utils/publicPosts");
const { updateScores } = require("../utils/scores");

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

const publicComment = (comment, post, user) => ({
  id: comment._id,
  name: comment.deleted ? "" : comment.name,
  body: comment.deleted ? "" : comment.body,
  createdAt: comment.createdAt,
  isAuthor: !comment.deleted && Boolean(post.owner) && String(comment.user) === String(post.owner),
  isMine: !comment.deleted && isOwner(user, comment, "user"),
  isEdited: Boolean(comment.editedAt),
  isDeleted: Boolean(comment.deleted),
});

// Returns the trimmed text, or sends an error and returns null.
function readCommentBody(req, res) {
  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (body.length >= 2 && body.length <= 1000) return body;
  const error = body.length < 2 ? "Please write a comment" : "Comment must be 1000 characters or fewer";
  res.status(400).json({ error });
  return null;
}

// Someone else's comment gives the same 404 as a comment that does not exist.
async function findOwnComment(req) {
  const { commentId } = req.params;
  const comment = mongoose.isValidObjectId(commentId)
    ? await Comment.findOne({ _id: commentId, user: req.user._id, deleted: { $ne: true } })
    : null;
  if (!comment) {
    const error = new Error("Comment not found");
    error.status = 404;
    throw error;
  }
  return comment;
}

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
    if (isOwner(req.user, post)) {
      return res.status(403).json({ error: "You cannot rate your own post" });
    }

    const key = { post: post._id, user: req.user._id };
    if (value) await Reaction.updateOne(key, { $set: { value } }, { upsert: true, runValidators: true });
    else await Reaction.deleteOne(key);

    const [reactions, { disputed }] = await Promise.all([
      getReactions(post._id, req.user._id),
      updateScores(post._id),
    ]);
    await invalidatePostCache(req.app.locals.redis);
    res.json({ ...reactions, disputed });
  }
);

// Bookmarks, listed at /api/account/saved.
router.put(
  "/posts/:id/saved",
  requireUser,
  createLimiter(60, "Too many saved stories. Please try again later."),
  async (req, res) => {
    const post = await findPublicPost(req.params.id);
    const key = { user: req.user._id, post: post._id };
    await Saved.updateOne(key, { $setOnInsert: key }, { upsert: true });
    res.json({ isSaved: true });
  }
);

router.delete("/posts/:id/saved", requireUser, async (req, res) => {
  const post = await findPublicPost(req.params.id);
  await Saved.deleteOne({ user: req.user._id, post: post._id });
  res.json({ isSaved: false });
});

// Newest first, each with its replies (oldest first).
// "before" is the last comment already shown, so new comments never shift the pages.
router.get("/posts/:id/comments", async (req, res) => {
  const post = await findPublicPost(req.params.id);
  const query = { post: post._id, parent: null };
  if (req.query.before) {
    const before = String(req.query.before);
    if (!mongoose.isValidObjectId(before)) return res.status(400).json({ error: "Invalid comment id" });
    query._id = { $lt: before };
  }

  const [found, count] = await Promise.all([
    Comment.find(query).sort({ _id: -1 }).limit(COMMENTS_PER_PAGE + 1).lean(),
    Comment.countDocuments({ post: post._id, deleted: { $ne: true } }),
  ]);
  const comments = found.slice(0, COMMENTS_PER_PAGE);
  const replies = await Comment.find({ parent: { $in: comments.map((comment) => comment._id) } })
    .sort({ _id: 1 })
    .lean();

  res.set("Cache-Control", "no-store"); // The response depends on who is reading
  res.json({
    comments: comments.map((comment) => ({
      ...publicComment(comment, post, req.user),
      replies: replies
        .filter((reply) => String(reply.parent) === String(comment._id))
        .map((reply) => publicComment(reply, post, req.user)),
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
    const body = readCommentBody(req, res);
    if (body === null) return;

    const post = await findPublicPost(req.params.id);
    let parent = null;
    if (req.body.parentId) {
      const parentId = String(req.body.parentId);
      parent = mongoose.isValidObjectId(parentId)
        ? await Comment.findOne({ _id: parentId, post: post._id, parent: null, deleted: { $ne: true } }).lean()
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
    await updateScores(post._id);
    await invalidatePostCache(req.app.locals.redis);
    res.status(201).json({ ...publicComment(comment, post, req.user), replies: [] });
  }
);

router.put(
  "/comments/:commentId",
  requireUser,
  createLimiter(60, "Too many changes. Please try again later."),
  async (req, res) => {
    const body = readCommentBody(req, res);
    if (body === null) return;
    const comment = await findOwnComment(req);
    comment.set({ body, editedAt: new Date() });
    await comment.save();
    res.json({ body: comment.body, isEdited: true });
  }
);

router.delete("/comments/:commentId", requireUser, async (req, res) => {
  const comment = await findOwnComment(req);
  const hasReplies = await Comment.exists({ parent: comment._id });
  if (hasReplies) {
    // Other people wrote the replies, so only this comment's own content is erased.
    comment.set({ body: "[deleted]", name: "[deleted]", user: undefined, deleted: true });
    await comment.save();
  } else {
    await comment.deleteOne();
    // A placeholder is no longer needed once its last reply is gone.
    if (comment.parent && !(await Comment.exists({ parent: comment.parent }))) {
      await Comment.deleteOne({ _id: comment.parent, deleted: true });
    }
  }
  await updateScores(comment.post);
  await invalidatePostCache(req.app.locals.redis);
  res.status(204).end();
});

module.exports = router;
