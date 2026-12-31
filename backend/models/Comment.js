const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Set on replies. Replies are one level deep, so this always points to a top-level comment.
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
    name: { type: String, trim: true, default: "Anonymous", maxlength: 80 },
    body: { type: String, required: true, trim: true, minlength: 2, maxlength: 1000 },
    // Moderators hide comments instead of deleting them, so the record is kept.
    status: { type: String, enum: ["visible", "hidden"], default: "visible" },
    // User IDs, so one person cannot report the same comment twice.
    reportedBy: [{ type: String }],
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    moderatedAt: Date,
  },
  { timestamps: true, versionKey: false }
);

commentSchema.index({ post: 1, parent: 1, status: 1, _id: -1 });
commentSchema.index({ status: 1, _id: -1 });

module.exports = mongoose.model("Comment", commentSchema);
