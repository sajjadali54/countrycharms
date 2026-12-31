const express = require("express");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Reaction = require("../models/Reaction");
const { requireUser } = require("../middleware/auth");
const {
  upload,
  checkImageContent,
  removeUploadedFile,
  removeStoredImage,
} = require("../middleware/upload");
const { invalidatePostCache } = require("../utils/cache");
const { toPublicPost } = require("../utils/publicPosts");
const validatePost = require("../utils/validatePost");

const router = express.Router();
router.use(requireUser);

// The owner also sees the status and the moderator's latest note, but not who reviewed it.
const ownPost = (post) => ({
  ...toPublicPost(post),
  status: post.status || "approved",
  note: post.moderationHistory?.at(-1)?.note || "",
});

// Someone else's post gives the same 404 as a post that does not exist.
async function findOwnPost(req) {
  const id = Number(req.params.id);
  const post = Number.isInteger(id) ? await Post.findOne({ id, owner: req.user._id }) : null;
  if (!post) {
    const error = new Error("Post not found");
    error.status = 404;
    throw error;
  }
  return post;
}

router.get("/posts", async (req, res) => {
  const posts = await Post.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ posts: posts.map(ownPost) });
});

// Every edit goes back to review; otherwise an approved post could be changed to anything.
router.put("/posts/:id", upload.single("image"), checkImageContent, async (req, res) => {
  try {
    const post = await findOwnPost(req);
    const { values, errors } = validatePost(req.body);
    if (Object.keys(errors).length) {
      await removeUploadedFile(req);
      return res.status(400).json({ error: "Validation failed", errors });
    }

    const oldImage = post.image;
    const { title, body, category, country, city } = values;
    post.set({ title, body, category, country, city, status: "pending" });
    post.name = req.body.name?.trim() ? values.name : req.user.alias;
    if (req.file) post.image = `/uploads/${req.file.filename}`;
    else if (req.body.removeImage === "true") post.image = "";
    await post.save();

    if (oldImage !== post.image) await removeStoredImage(oldImage);
    await invalidatePostCache(req.app.locals.redis);
    res.json({ post: ownPost(post.toObject()) });
  } catch (error) {
    await removeUploadedFile(req);
    throw error;
  }
});

router.delete("/posts/:id", async (req, res) => {
  const post = await findOwnPost(req);
  await post.deleteOne();
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    Reaction.deleteMany({ post: post._id }),
    removeStoredImage(post.image),
    invalidatePostCache(req.app.locals.redis),
  ]);
  res.status(204).end();
});

module.exports = router;
