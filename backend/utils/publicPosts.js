const Post = require("../models/Post");
const Reaction = require("../models/Reaction");

const DISPUTED_MIN_VOTES = 5;
const DISPUTED_SHARE = 0.6;

const toPublicPost = (post) =>
  Object.fromEntries(Post.PUBLIC_FIELDS.filter((field) => field in post).map((field) => [field, post[field]]));

const getImages = ({ image, images }) => (images?.length ? images : [image].filter(Boolean));

// The result includes private fields: use toPublicPost before sending it.
async function findPublicPost(id) {
  const post = /^\d{1,15}$/.test(id)
    ? await Post.findOne({ id: Number(id) }).lean()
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

// A disputed post gets a label and stays public. Only its author can take it down.
function isDisputed({ likes, dislikes }) {
  const votes = likes + dislikes;
  return votes >= DISPUTED_MIN_VOTES && dislikes / votes >= DISPUTED_SHARE;
}

const isOwner = (user, item, field = "owner") =>
  Boolean(user && item[field] && String(user._id) === String(item[field]));

module.exports = { toPublicPost, getImages, findPublicPost, getReactions, isDisputed, isOwner };
