const mongoose = require("mongoose");

const CATEGORIES = ["Place", "Hotel", "Food"];
const STATUSES = ["pending", "approved", "rejected", "changes_requested"];

// The only fields public visitors may see. New fields stay private until listed here.
const PUBLIC_FIELDS = [
  "id",
  "title",
  "body",
  "category",
  "country",
  "city",
  "name",
  "image",
  "tags",
  "views",
  "disputed",
  "createdAt",
  "updatedAt",
];

const postSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    body: { type: String, required: true, trim: true, minlength: 50, maxlength: 5000 },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    city: { type: String, trim: true, default: "", maxlength: 80 },
    name: { type: String, trim: true, default: "Anonymous", maxlength: 80 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 120,
      default: "",
    },
    image: { type: String, default: "" },
    tags: [{ type: String, trim: true }],
    views: { type: Number, default: 0, min: 0 },

    // The account that wrote the post. Empty for guests, and never sent to the public.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Readers mostly say this review is not accurate (see utils/publicPosts.js).
    disputed: { type: Boolean, default: false },

    status: { type: String, enum: STATUSES, default: "pending" },
    // Append-only log of every moderation decision.
    moderationHistory: [
      {
        _id: false,
        status: { type: String, enum: STATUSES, required: true },
        note: { type: String, default: "", maxlength: 500 },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        reviewedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, versionKey: false }
);

// These match the public list: filter by status (and category or place), newest first.
postSchema.index({ status: 1, createdAt: -1 });
postSchema.index({ status: 1, category: 1, createdAt: -1 });
postSchema.index({ owner: 1, createdAt: -1 });
postSchema.index({ status: 1, country: 1, city: 1, createdAt: -1 });

// Posts created before moderation existed have no status and were already public,
// so they count as approved. (In MongoDB, null also matches a missing field.)
function statusFilter(status) {
  return status === "approved" ? { $in: ["approved", null] } : status;
}

module.exports = mongoose.model("Post", postSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.STATUSES = STATUSES;
module.exports.PUBLIC_FIELDS = PUBLIC_FIELDS;
module.exports.statusFilter = statusFilter;
