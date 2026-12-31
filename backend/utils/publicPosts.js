const Post = require("../models/Post");
const Reaction = require("../models/Reaction");

const DISPUTED_MIN_VOTES = 5;
const DISPUTED_SHARE = 0.6;

const toPublicPost = (post) =>
  Object.fromEntries(Post.PUBLIC_FIELDS.filter((field) => field in post).map((field) => [field, post[field]]));

// Pending and rejected posts give the same 404 as posts that do not exist.
// The result includes private fields: use toPublicPost before sending it.
async function findPublicPost(id) {
  const post = /^\d{1,15}$/.test(id)
    ? await Post.findOne({ id: Number(id), status: Post.statusFilter("approved") }).lean()
    : null;
  if (!post) {
    const error = new Error("Post not found");
    error.status = 404;
    throw error;
  }
  return post;
}

async function getReactions(postId, userId) {
  const [likes, dislikes, mine] = await Promise.all([
    Reaction.countDocuments({ post: postId, value: "like" }),
    Reaction.countDocuments({ post: postId, value: "dislike" }),
    userId ? Reaction.findOne({ post: postId, user: userId }).lean() : null,
  ]);
  return { likes, dislikes, mine: mine?.value || null };
}

// A disputed post gets a label, never an automatic removal: only moderators hide posts.
function isDisputed({ likes, dislikes }) {
  const votes = likes + dislikes;
  return votes >= DISPUTED_MIN_VOTES && dislikes / votes >= DISPUTED_SHARE;
}

module.exports = { toPublicPost, findPublicPost, getReactions, isDisputed };
