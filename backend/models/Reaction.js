const mongoose = require("mongoose");

const reactionSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    value: { type: String, enum: ["like", "dislike"], required: true },
  },
  { timestamps: true, versionKey: false }
);

// The database itself guarantees one reaction per account on each post.
reactionSchema.index({ post: 1, user: 1 }, { unique: true });
reactionSchema.index({ post: 1, value: 1 });

// Kept in "votes", because an old "reactions" collection may still hold votes made without accounts.
module.exports = mongoose.model("Reaction", reactionSchema, "votes");
