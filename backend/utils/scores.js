const Comment = require("../models/Comment");
const Post = require("../models/Post");
const { getReactions, isDisputed } = require("./publicPosts");

// Used to sort by "most trusted". A plain percentage would put 1 vote out of 1 above 19 out of 20.
// The Wilson score asks "what share is it at least, given so few votes?", so more votes count for more.
function getTrustScore({ likes, dislikes }) {
  const votes = likes + dislikes;
  if (!votes) return 0;
  const z = 1.96; // 95% confidence
  const share = likes / votes;
  const margin = z * Math.sqrt((share * (1 - share) + (z * z) / (4 * votes)) / votes);
  return (share + (z * z) / (2 * votes) - margin) / (1 + (z * z) / votes);
}

const countComments = (postId) => Comment.countDocuments({ post: postId, deleted: { $ne: true } });

// Stored on the post, so lists can be sorted without counting votes and comments every time.
async function updateScores(postId) {
  const [reactions, commentCount] = await Promise.all([getReactions(postId), countComments(postId)]);
  const scores = { disputed: isDisputed(reactions), trustScore: getTrustScore(reactions), commentCount };
  await Post.updateOne({ _id: postId }, { $set: scores }, { timestamps: false });
  return scores;
}

// Runs at startup, for posts written before scores were stored.
async function addMissingScores() {
  const posts = await Post.find({ trustScore: { $exists: false } }).select("_id").lean();
  for (const post of posts) await updateScores(post._id);
}

module.exports = { getTrustScore, updateScores, addMissingScores };
