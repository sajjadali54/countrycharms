require("dotenv").config();
const mongoose = require("mongoose");
const Comment = require("./models/Comment");
const Post = require("./models/Post");
const Reaction = require("./models/Reaction");

const categories = ["Place", "Hotel", "Food"];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/countrycharm");
  const response = await fetch("https://dummyjson.com/posts?limit=100");
  if (!response.ok) throw new Error(`DummyJSON request failed: ${response.status}`);
  const data = await response.json();
  const posts = data.posts.map((post) => ({
    id: post.id,
    title: post.title,
    body: post.body,
    category: categories[post.id % 3],
    country: "India",
    city: "Delhi",
    name: "John Doe",
    email: "M2g5H@example.com",
    image: "",
    tags: post.tags || [],
    views: post.views || 0,
    status: "approved",
  }));

  // Comments and reactions belong to the posts being replaced.
  await Promise.all([Post.deleteMany({}), Comment.deleteMany({}), Reaction.deleteMany({})]);
  await Post.insertMany(posts);
  console.log(`Seeded ${posts.length} posts`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  await mongoose.disconnect();
  process.exit(1);
});
