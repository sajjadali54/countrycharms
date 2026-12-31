const express = require("express");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Reaction = require("../models/Reaction");
const Saved = require("../models/Saved");
const { requireUser } = require("../middleware/auth");
const {
  MAX_IMAGES,
  uploadImages,
  checkImageContent,
  getUploadedPaths,
  removeUploadedFiles,
  removeStoredImage,
} = require("../middleware/upload");
const { invalidatePostCache } = require("../utils/cache");
const { getImages, toPublicPost } = require("../utils/publicPosts");
const validatePost = require("../utils/validatePost");

const router = express.Router();
router.use(requireUser);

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
  res.json({ posts: posts.map(toPublicPost) });
});

// "keepImages" is a JSON list of the photos to keep. Without it, all of them stay.
function getKeptImages(post, keepImages) {
  const current = getImages(post);
  if (typeof keepImages !== "string") return current;
  try {
    const wanted = JSON.parse(keepImages);
    return current.filter((image) => wanted.includes(image));
  } catch {
    return current;
  }
}

router.get("/saved", async (req, res) => {
  const saved = await Saved.find({ user: req.user._id }).sort({ _id: -1 }).limit(100).populate("post").lean();
  res.json({ posts: saved.filter(({ post }) => post).map(({ post }) => toPublicPost(post)) });
});

router.put("/posts/:id", uploadImages, checkImageContent, async (req, res) => {
  try {
    const post = await findOwnPost(req);
    const { values, errors } = validatePost(req.body);
    if (Object.keys(errors).length) {
      await removeUploadedFiles(req);
      return res.status(400).json({ error: "Validation failed", errors });
    }

    const oldImages = getImages(post);
    const images = [...getKeptImages(post, req.body.keepImages), ...getUploadedPaths(req)];
    if (images.length > MAX_IMAGES) {
      await removeUploadedFiles(req);
      return res.status(400).json({ error: `You can add up to ${MAX_IMAGES} photos` });
    }

    const { tags, name, ...changes } = values; // The form has no tags, so keep the stored ones
    post.set({ ...changes, images, image: images[0] || "", editedAt: new Date() });
    post.name = req.body.name?.trim() ? name : req.user.alias;
    await post.save();

    await Promise.all(oldImages.filter((image) => !images.includes(image)).map(removeStoredImage));
    await invalidatePostCache(req.app.locals.redis);
    res.json({ post: toPublicPost(post.toObject()) });
  } catch (error) {
    await removeUploadedFiles(req);
    throw error;
  }
});

router.delete("/posts/:id", async (req, res) => {
  const post = await findOwnPost(req);
  await post.deleteOne();
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    Reaction.deleteMany({ post: post._id }),
    Saved.deleteMany({ post: post._id }),
    ...getImages(post).map(removeStoredImage),
    invalidatePostCache(req.app.locals.redis),
  ]);
  res.status(204).end();
});

module.exports = router;
