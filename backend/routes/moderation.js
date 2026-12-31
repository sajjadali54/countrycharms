const express = require("express");
const Post = require("../models/Post");
const { requireModerator } = require("../middleware/auth");
const { invalidatePostCache } = require("../utils/cache");
const getPagination = require("../utils/pagination");

const { STATUSES, statusFilter } = Post;
const DECISIONS = ["approved", "rejected", "changes_requested"];

const router = express.Router();
router.use(requireModerator);

router.get("/posts", async (req, res) => {
  const status = req.query.status || "pending";
  if (!STATUSES.includes(status)) return res.status(400).json({ error: "Invalid status" });

  const { page, limit, skip } = getPagination(req.query, 10);
  const [posts, totals] = await Promise.all([
    Post.find({ status: statusFilter(status) })
      .sort({ createdAt: status === "pending" ? 1 : -1 }) // Longest-waiting first
      .skip(skip)
      .limit(limit)
      .populate("moderationHistory.reviewedBy", "email")
      .lean(),
    Promise.all(STATUSES.map((name) => Post.countDocuments({ status: statusFilter(name) }))),
  ]);
  const counts = Object.fromEntries(STATUSES.map((name, index) => [name, totals[index]]));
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

module.exports = router;
