const mongoose = require("mongoose");

// A story someone bookmarked. Only that person can see it.
const savedSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

savedSchema.index({ user: 1, post: 1 }, { unique: true });
savedSchema.index({ post: 1 });

module.exports = mongoose.model("Saved", savedSchema, "saved");
