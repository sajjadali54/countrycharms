const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Reaction = require("../models/Reaction");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");
const { isDisputed } = require("../utils/publicPosts");
const { getTrustScore } = require("../utils/scores");
const stories = require("./demoStories");

// Published in the README on purpose, so only ever use these on your own computer.
const DEMO_PASSWORD = "countrycharm-demo";
const DEMO_USERS = [
  { email: "traveler@demo.local", alias: "Traveler-1001" },
  { email: "guide@demo.local", alias: "Traveler-1002" },
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function createDemoUsers() {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  for (const { email, ...details } of DEMO_USERS) {
    await User.updateOne({ email }, { $set: { ...details, passwordHash } }, { upsert: true });
  }
  return Promise.all(DEMO_USERS.map(({ email }) => User.findOne({ email }).lean()));
}

async function insertDemoData() {
  if (process.env.NODE_ENV === "production") throw new Error("Demo data is not for production");
  const [traveler, guide] = await createDemoUsers();
  // Stand-ins for the people who voted. Votes only need an ID, not a full account.
  const voters = Array.from({ length: 20 }, () => new mongoose.Types.ObjectId());
  const posts = [];
  const comments = [];
  const votes = [];

  stories.forEach((story, index) => {
    const { votes: [likes, dislikes] = [0, 0], comments: thread = [], mine, ...fields } = story;
    const _id = new mongoose.Types.ObjectId();
    // The first story is the demo traveller's too, so "My posts" has something in it.
    const owner = mine || index === 0 ? traveler : null;
    const author = { _id: owner?._id || new mongoose.Types.ObjectId(), alias: owner?.alias || `Traveler-${3400 + index * 37}` };
    // One story every two days, starting yesterday, at different times of the day
    const createdAt = new Date(Date.now() - (index * 2 + 1) * DAY - ((index * 5) % 12) * HOUR);

    posts.push({
      ...fields,
      _id,
      id: index + 1,
      name: author.alias,
      owner: author._id,
      disputed: isDisputed({ likes, dislikes }),
      trustScore: getTrustScore({ likes, dislikes }),
      commentCount: thread.reduce((total, [, , replies = []]) => total + 1 + replies.length, 0),
      createdAt,
      updatedAt: createdAt,
    });
    voters.slice(0, likes + dislikes).forEach((user, vote) => {
      votes.push({ post: _id, user, value: vote < likes ? "like" : "dislike" });
    });

    const addComment = ([name, body, replies = []], parent, position) => {
      const isAuthor = name === "*";
      const comment = {
        _id: new mongoose.Types.ObjectId(),
        post: _id,
        parent,
        user: isAuthor ? author._id : name === guide.alias ? guide._id : new mongoose.Types.ObjectId(),
        name: isAuthor ? author.alias : name,
        body,
        createdAt: new Date(createdAt.getTime() + position * 3 * HOUR),
      };
      comments.push(comment);
      replies.forEach((reply, i) => addComment(reply, comment._id, position + i + 1));
    };
    thread.forEach((comment, i) => addComment(comment, null, i * 3 + 1));
  });

  await Post.insertMany(posts);
  await Promise.all([Comment.insertMany(comments), Reaction.insertMany(votes)]);
  return posts.length;
}

// Used by Docker: fills a brand-new database and never touches existing data.
async function insertDemoDataIfEmpty() {
  if ((await Post.exists({})) || (await User.exists({}))) return;
  console.log(`Added ${await insertDemoData()} sample stories and the demo accounts`);
}

module.exports = { insertDemoData, insertDemoDataIfEmpty, DEMO_USERS, DEMO_PASSWORD };
