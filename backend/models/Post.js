const mongoose = require("mongoose");

const CATEGORIES = ["Place", "Hotel", "Food"];

// The only fields other people may see. New fields stay private until listed here.
const PUBLIC_FIELDS = [
  "id",
  "title",
  "body",
  "category",
  "country",
  "city",
  "address",
  "name",
  "image",
  "tags",
  "disputed",
  "createdAt",
  "editedAt",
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
    // A street, landmark or business name. Readers get a map link made from it.
    address: { type: String, trim: true, default: "", maxlength: 160 },
    name: { type: String, trim: true, default: "Anonymous", maxlength: 80 },
    image: { type: String, default: "" },
    tags: [{ type: String, trim: true }],

    // The account that wrote the post, and the only one that can change it. Empty for guests.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Readers mostly say this review is not accurate (see utils/publicPosts.js).
    disputed: { type: Boolean, default: false },
    // Shown to readers, so nobody can quietly change a review after people voted on it.
    editedAt: Date,
  },
  { timestamps: true, versionKey: false }
);

// These match the public list: filter by category or place, newest first.
postSchema.index({ createdAt: -1 });
postSchema.index({ category: 1, createdAt: -1 });
postSchema.index({ country: 1, city: 1, createdAt: -1 });
postSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model("Post", postSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.PUBLIC_FIELDS = PUBLIC_FIELDS;
