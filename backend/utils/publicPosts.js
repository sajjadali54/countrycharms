const Post = require("../models/Post");
const Reaction = require("../models/Reaction");

// Pending and rejected posts give the same 404 as posts that do not exist.
async function findPublicPost(id) {
  const post = /^\d{1,15}$/.test(id)
    ? await Post.findOne({ id: Number(id), status: Post.statusFilter("approved") })
        .select(Post.PUBLIC_FIELDS)
        .lean()
    : null;
  if (!post) {
    const error = new Error("Post not found");
    error.status = 404;
    throw error;
  }
  return post;
}

async function getReactions(postId, visitorId) {
  const [likes, dislikes, mine] = await Promise.all([
    Reaction.countDocuments({ post: postId, value: "like" }),
    Reaction.countDocuments({ post: postId, value: "dislike" }),
    visitorId ? Reaction.findOne({ post: postId, visitorId }).lean() : null,
  ]);
  return { likes, dislikes, mine: mine?.value || null };
}

module.exports = { findPublicPost, getReactions };
