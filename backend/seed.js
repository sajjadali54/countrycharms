// Replaces all posts, comments, reactions and saved stories with the sample stories. Your accounts are kept.
require("dotenv").config();
const mongoose = require("mongoose");
const { insertDemoData, DEMO_USERS, DEMO_PASSWORD } = require("./data/demo");
const Comment = require("./models/Comment");
const Post = require("./models/Post");
const Reaction = require("./models/Reaction");
const Saved = require("./models/Saved");

async function seed() {
  if (process.env.NODE_ENV === "production") throw new Error("Seeding is disabled in production");
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/countrycharm");
  await Promise.all([Post, Comment, Reaction, Saved].map((model) => model.deleteMany({})));
  console.log(`Added ${await insertDemoData()} sample stories`);
  console.log(`Demo logins: ${DEMO_USERS.map((user) => user.email).join(", ")} (password: ${DEMO_PASSWORD})`);
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
