const express = require("express");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const { requireModerator } = require("../middleware/auth");
const { invalidatePostCache } = require("../utils/cache");
const getPagination = require("../utils/pagination");

const { STATUSES, statusFilter } = Post;
const DECISIONS = ["approved", "rejected", "changes_requested"];
// The queue has one tab per status, plus published posts that readers dispute.
const POST_QUERIES = {
  ...Object.fromEntries(STATUSES.map((status) => [status, { status: statusFilter(status) }])),
  disputed: { status: statusFilter("approved"), disputed: true },
};

const router = express.Router();
router.use(requireModerator);

router.get("/posts", async (req, res) => {
  const status = req.query.status || "pending";
  if (!Object.hasOwn(POST_QUERIES, status)) return res.status(400).json({ error: "Invalid status" });

  const { page, limit, skip } = getPagination(req.query, 10);
  const names = Object.keys(POST_QUERIES);
  const [posts, totals] = await Promise.all([
    Post.find(POST_QUERIES[status])
      .sort({ createdAt: status === "pending" ? 1 : -1 }) // Longest-waiting first
      .skip(skip)
      .limit(limit)
      .populate("moderationHistory.reviewedBy", "email")
      .populate("owner", "alias email")
      .lean(),
    Promise.all(names.map((name) => Post.countDocuments(POST_QUERIES[name]))),
  ]);
  const counts = Object.fromEntries(names.map((name, index) => [name, totals[index]]));
  res.json({ posts, counts, count: counts[status], page, limit });
});

router.patch("/posts/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";

  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid post id" });
  if (!DECISIONS.includes(status)) return res.status(400).json({ error: "Invalid status" });
  if (status !== "approved" && !note) {
    return res.status(400).json({ error: "Please add a note explaining this decision" });
  }
  if (note.length > 500) {
    return res.status(400).json({ error: "Note must be 500 characters or fewer" });
  }

  const post = await Post.findOneAndUpdate(
    { id },
    {
      $set: { status },
      $push: { moderationHistory: { status, note, reviewedBy: req.user._id, reviewedAt: new Date() } },
    },
    { returnDocument: "after", runValidators: true }
  ).lean();
  if (!post) return res.status(404).json({ error: "Post not found" });

  await invalidatePostCache(req.app.locals.redis);
  res.json({ id: post.id, status: post.status });
});

const COMMENT_QUERIES = {
  reported: { status: "visible", "reportedBy.0": { $exists: true } },
  hidden: { status: "hidden" },
  visible: { status: "visible" },
};

router.get("/comments", async (req, res) => {
  const filter = req.query.filter || "reported";
  if (!Object.hasOwn(COMMENT_QUERIES, filter)) return res.status(400).json({ error: "Invalid filter" });

  const { page, limit, skip } = getPagination(req.query, 10);
  const names = Object.keys(COMMENT_QUERIES);
  const [comments, totals] = await Promise.all([
    Comment.find(COMMENT_QUERIES[filter])
      .sort({ _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("post", "id title")
      .lean(),
    Promise.all(names.map((name) => Comment.countDocuments(COMMENT_QUERIES[name]))),
  ]);
  const counts = Object.fromEntries(names.map((name, index) => [name, totals[index]]));
  res.json({
    comments: comments.map(({ _id, name, body, status, createdAt, reportedBy, post }) => ({
      id: _id,
      name,
      body,
      status,
      createdAt,
      reports: reportedBy.length,
      post: post && { id: post.id, title: post.title },
    })),
    counts,
    count: counts[filter],
    page,
    limit,
  });
});

// "visible" also clears the reports, so it means "I checked this and it is fine".
router.patch("/comments/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!["visible", "hidden"].includes(status)) return res.status(400).json({ error: "Invalid status" });

  const changes = { status, moderatedBy: req.user._id, moderatedAt: new Date() };
  if (status === "visible") changes.reportedBy = [];
  const comment = mongoose.isValidObjectId(id)
    ? await Comment.findByIdAndUpdate(id, { $set: changes })
    : null;
  if (!comment) return res.status(404).json({ error: "Comment not found" });
  res.json({ id, status });
});

module.exports = router;
