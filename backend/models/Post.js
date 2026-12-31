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
  "location",
  "rating",
  "wouldReturn",
  "image",
  "images",
  "tags",
  "disputed",
  "commentCount",
  "createdAt",
  "editedAt",
];

const postSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    body: { type: String, required: true, trim: true, minlength: 20, maxlength: 5000 },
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
    // The exact spot on the map, when the writer picked one.
    location: {
      type: new mongoose.Schema(
        {
          lat: { type: Number, required: true, min: -90, max: 90 },
          lng: { type: Number, required: true, min: -180, max: 180 },
        },
        { _id: false }
      ),
      default: null,
    },
    // Posts from before ratings existed have none.
    rating: { type: Number, min: 1, max: 5 },
    wouldReturn: { type: Boolean, default: null },
    // The cover photo, which is also the first of "images". Older posts only have this one.
    image: { type: String, default: "" },
    images: [String],
    tags: [{ type: String, trim: true }],

    // The account that wrote the post, and the only one that can change it. Empty for guests.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Readers mostly say this review is not accurate (see utils/publicPosts.js).
    disputed: { type: Boolean, default: false },
    // Kept up to date by utils/scores.js, for sorting.
    trustScore: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    // Shown to readers, so nobody can quietly change a review after people voted on it.
    editedAt: Date,
  },
  { timestamps: true, versionKey: false }
);

// These match the public list: filter by category or place, newest first.
postSchema.index({ createdAt: -1 });
postSchema.index({ category: 1, createdAt: -1 });
postSchema.index({ country: 1, city: 1, createdAt: -1 });
postSchema.index({ trustScore: -1, createdAt: -1 });
postSchema.index({ commentCount: -1, createdAt: -1 });
postSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model("Post", postSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.PUBLIC_FIELDS = PUBLIC_FIELDS;
