const mongoose = require("mongoose");

const reactionSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    visitorId: { type: String, required: true },
    value: { type: String, enum: ["like", "dislike"], required: true },
  },
  { timestamps: true, versionKey: false }
);

// The database itself guarantees one reaction per visitor on each post.
reactionSchema.index({ post: 1, visitorId: 1 }, { unique: true });
reactionSchema.index({ post: 1, value: 1 });

module.exports = mongoose.model("Reaction", reactionSchema);
