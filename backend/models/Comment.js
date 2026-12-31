const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    // The writer, and the only one who can change the comment.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Set on replies. Replies are one level deep, so this always points to a top-level comment.
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
    name: { type: String, trim: true, default: "Anonymous", maxlength: 80 },
    body: { type: String, required: true, trim: true, minlength: 2, maxlength: 1000 },
    editedAt: Date,
    // A deleted comment with replies stays as an empty placeholder, so the replies survive.
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

commentSchema.index({ post: 1, parent: 1, _id: -1 });

module.exports = mongoose.model("Comment", commentSchema);
